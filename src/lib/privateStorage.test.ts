import { describe, it, expect, vi } from 'vitest';
import { lockBackup, unlockBackup, isLocked } from './privateStorage';
import { portableBackup, parseBackup, writeBackup } from './backup';

describe('private backups', () => {
  it('excludes local-only records without modifying the full backup', () => {
    const state = {
      calendars: [{ url: 'secret' }],
      hot: { api: 'secret', sources: ['weibo'] },
      hotByWidget: { a: { api: 'secret' } },
      customWidgets: { card: { url: 'secret' } },
      history: ['secret'],
      widgetData: {
        rss: { cards: { x: { sources: ['secret'] } } },
        snippets: { cards: { x: 'secret' } },
        habit: { cards: { x: 'kept' } },
      },
    };
    const input = { app: 'Perch', 'lifetab:data': { version: 1, state } };
    const output = JSON.stringify(portableBackup(input));
    expect(output).not.toContain('secret');
    expect(output).toContain('kept');
    expect(output).toContain('weibo');
    expect(state.hot.api).toBe('secret');
    expect(parseBackup(output)).toHaveLength(1);
  });
  it('restores only with the correct password and intact ciphertext', async () => {
    const text = 'private 🌲';
    const password = 'test password only';
    const file = await lockBackup(text, password);
    expect(file).not.toContain(text);
    expect(isLocked(file)).toBe(true);
    expect(isLocked('{}')).toBe(false);
    expect(await unlockBackup(file, password)).toBe(text);
    await expect(unlockBackup(file, password + 'x')).rejects.toThrow();
    const changed = JSON.parse(file);
    changed.payload = (changed.payload[0] === 'a' ? 'b' : 'a') + changed.payload.slice(1);
    await expect(unlockBackup(JSON.stringify(changed), password)).rejects.toThrow();
  });
});

it('rolls back a partially written backup after a quota error', () => {
  const old = 'existing record';
  localStorage.setItem('lifetab:settings', old);
  const set = localStorage.setItem.bind(localStorage);
  const spy = vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
    if (k === 'lifetab:data') throw new Error('quota');
    set(k, v);
  });
  try {
    expect(() =>
      writeBackup([
        ['lifetab:settings', '{}'],
        ['lifetab:data', 'large test payload'],
      ]),
    ).toThrow('quota');
    expect(localStorage.getItem('lifetab:settings')).toBe(old);
  } finally {
    spy.mockRestore();
    localStorage.removeItem('lifetab:settings');
  }
});
