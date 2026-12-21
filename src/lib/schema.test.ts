import { describe, expect, it } from 'vitest';
import { sanitizeSettings, DEFAULT_SETTINGS } from '@/store/settings';
import { BackupError, backupFilename, parseBackup } from './backup';
import { sanitizeByDefaults, sanitizeGroups } from './schema';
import { isSafeUrl, normalizeUrl } from './url';

describe('isSafeUrl', () => {
  it('blocks script schemes, including obfuscated ones', () => {
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl('  JavaScript:alert(1)')).toBe(false);
    expect(isSafeUrl('java\tscript:alert(1)')).toBe(false);
    expect(isSafeUrl('vbscript:x')).toBe(false);
    expect(isSafeUrl('data:text/html,<script>')).toBe(false);
    expect(isSafeUrl('')).toBe(false);
  });
  it('allows normal links', () => {
    expect(isSafeUrl('https://github.com')).toBe(true);
    expect(isSafeUrl('chrome://settings')).toBe(true);
  });
  it('normalizeUrl rejects unsafe input', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('github.com')).toBe('https://github.com/');
  });
});

describe('sanitizeGroups', () => {
  it('rejects unusable input', () => {
    expect(sanitizeGroups(null)).toBeNull();
    expect(sanitizeGroups({})).toBeNull();
    expect(sanitizeGroups([])).toBeNull();
    expect(sanitizeGroups([1, 'x'])).toBeNull();
  });

  it('drops invalid items and keeps valid ones', () => {
    const groups = sanitizeGroups([
      {
        id: 'g1',
        name: 'Home',
        icon: 'home',
        items: [
          { id: 's1', type: 'site', name: 'GH', url: 'https://github.com', icon: { mode: 'auto' } },
          { id: 's2', type: 'site', name: 'Evil', url: 'javascript:alert(1)' },
          { id: 'w1', type: 'widget', kind: 'todo', size: '2x2' },
          { id: 'w2', type: 'widget', kind: 'from-newer-version', size: '4x2' },
          { id: 'w4', type: 'widget', kind: '<b>', size: '2x2' },
          { id: 'w5', type: 'widget', size: '2x2' },
          { id: 'w3', type: 'widget', kind: 'notes', size: '9x9' },
          { id: 'f1', type: 'folder', name: 'Empty', size: '1x1', children: [] },
          { type: 'unknown' },
          null,
        ],
      },
    ])!;
    const ids = groups[0]!.items.map((i) => i.id);
    // 不认识但格式合法的组件要留下，否则同步时会删掉新版本设备上的
    expect(ids).toEqual(['s1', 'w1', 'w2', 'w3']);
    expect(groups[0]!.items[2]).toMatchObject({ kind: 'from-newer-version', size: '4x2' });
    expect(groups[0]!.items[3]).toMatchObject({ kind: 'notes', size: '2x2' });
  });

  it('repairs duplicate / missing ids and missing fields', () => {
    const groups = sanitizeGroups([
      {
        items: [
          { id: 'dup', type: 'site', url: 'https://a.com' },
          { id: 'dup', type: 'site', url: 'https://b.com' },
        ],
      },
    ])!;
    const [a, b] = groups[0]!.items;
    expect(a!.id).toBe('dup');
    expect(b!.id).not.toBe('dup');
    expect(groups[0]!.id).toBeTruthy();
    expect(groups[0]!.name).toBe('分组');
    expect(a).toMatchObject({ name: '', icon: { mode: 'auto' } });
  });

  it('strips unsafe icon images', () => {
    const groups = sanitizeGroups([
      {
        id: 'g',
        items: [
          {
            id: 's',
            type: 'site',
            url: 'https://a.com',
            icon: { mode: 'image', src: 'javascript:x' },
          },
        ],
      },
    ])!;
    expect(groups[0]!.items[0]).toMatchObject({ icon: { mode: 'auto' } });
  });

  it('keeps folder children valid', () => {
    const groups = sanitizeGroups([
      {
        id: 'g',
        items: [
          {
            id: 'f',
            type: 'folder',
            name: 'F',
            size: '2x2',
            children: [
              { id: 'a', type: 'site', url: 'https://a.com' },
              { id: 'b', type: 'widget', kind: 'todo' },
            ],
          },
        ],
      },
    ])!;
    expect(groups[0]!.items[0]).toMatchObject({ type: 'folder', size: '2x2' });
    expect((groups[0]!.items[0] as { children: unknown[] }).children).toHaveLength(1);
  });
});

describe('settings sanitize', () => {
  it('keeps only known keys of the right type', () => {
    const out = sanitizeByDefaults({ a: 1, b: 'x', c: true, zzz: 1 }, { a: 0, b: 1, c: false });
    expect(out).toEqual({ a: 1, c: true });
  });

  it('rejects NaN and clamps ranges', () => {
    const s = sanitizeSettings({ iconSize: NaN, iconGap: 9999, wallpaperDim: -5 });
    expect(s.iconSize).toBeUndefined();
    expect(s.iconGap).toBe(64);
    expect(s.wallpaperDim).toBe(0);
  });

  it('validates wallpaper and custom engines', () => {
    const s = sanitizeSettings({
      wallpaper: { type: 'url', value: 'javascript:alert(1)' },
      customEngines: [
        { id: 'x', name: 'X', url: 'https://x.com/?q=%s', color: '#000' },
        { id: 'y', name: 'Y', url: 'javascript:%s', color: '#000' },
        null,
      ],
    });
    expect(s.wallpaper).toBeUndefined();
    expect(s.customEngines!.map((e) => e.id)).toEqual(['x']);
    expect(sanitizeSettings({ wallpaper: DEFAULT_SETTINGS.wallpaper }).wallpaper).toEqual(
      DEFAULT_SETTINGS.wallpaper,
    );
  });
});

describe('backup', () => {
  it('pads filename dates', () => {
    expect(backupFilename(new Date(2026, 0, 5))).toBe('perch-backup-20260105.json');
  });

  it('rejects foreign or broken files without writing', () => {
    expect(() => parseBackup('not json')).toThrow(BackupError);
    expect(() => parseBackup('{"app":"Other"}')).toThrow(BackupError);
    expect(() => parseBackup('{"app":"Perch"}')).toThrow(BackupError);
    expect(() =>
      parseBackup(JSON.stringify({ app: 'Perch', 'lifetab:desktop': { state: { groups: 5 } } })),
    ).toThrow(/损坏/);
  });

  it('still accepts backups exported before the rename', () => {
    const entries = parseBackup(
      JSON.stringify({ app: 'LifeTab', 'lifetab:settings': { state: { iconSize: 60 } } }),
    );
    expect(entries.map(([k]) => k)).toEqual(['lifetab:settings']);
  });

  it('accepts a valid backup', () => {
    const entries = parseBackup(
      JSON.stringify({
        app: 'Perch',
        'lifetab:desktop': { state: { groups: [{ id: 'g', name: 'G', icon: 'home', items: [] }] } },
        'lifetab:settings': { state: { iconSize: 60 } },
      }),
    );
    expect(entries.map(([k]) => k)).toEqual(['lifetab:desktop', 'lifetab:settings']);
  });
});
