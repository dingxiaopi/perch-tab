import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultGroups } from '@/data/defaults';
import { findItem } from '@/lib/layout';
import { useDesktop } from './desktop';
import { useSettings } from './settings';
import { discardPendingWrites, dropPendingWrite, flushStorage } from './storage';
import type { Group, SiteItem } from './types';

const site = (id: string): SiteItem => ({
  id,
  type: 'site',
  name: id,
  url: `https://${id}.com`,
  icon: { mode: 'auto' },
});

const fixture = (): Group[] => [
  { id: 'g1', name: 'A', icon: 'home', items: [site('a'), site('b'), site('c')] },
  { id: 'g2', name: 'B', icon: 'code', items: [site('d')] },
];

const ids = (gi = 0) => useDesktop.getState().groups[gi]!.items.map((i) => i.id);

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  discardPendingWrites();
  useDesktop.setState({ groups: fixture(), activeGroupId: 'g1', undoStack: [] });
  discardPendingWrites();
});

/** 模拟另一个标签页写入（同步逻辑会先丢弃本页对该键的待写入） */
function writeFromOtherTab(key: string, value: unknown) {
  dropPendingWrite(key);
  localStorage.setItem(key, JSON.stringify(value));
}

afterEach(() => {
  vi.useRealTimers();
});

describe('desktop store', () => {
  it('batch delete is undone in one step', () => {
    expect(useDesktop.getState().removeItems(['a', 'c', 'missing'])).toBe(2);
    expect(ids()).toEqual(['b']);
    expect(useDesktop.getState().undo()).toBe(true);
    expect(ids()).toEqual(['a', 'b', 'c']);
    expect(useDesktop.getState().undo()).toBe(false);
  });

  it('moves a selection to another group', () => {
    expect(useDesktop.getState().moveItemsToGroup(['a', 'b'], 'g2')).toBe(2);
    expect(ids(0)).toEqual(['c']);
    expect(ids(1)).toEqual(['d', 'a', 'b']);
    useDesktop.getState().undo();
    expect(ids(1)).toEqual(['d']);
  });

  it('keeps at most 20 undo steps', () => {
    for (let i = 0; i < 30; i++) useDesktop.getState().checkpoint();
    expect(useDesktop.getState().undoStack).toHaveLength(20);
  });

  it('never removes the last group', () => {
    useDesktop.getState().removeGroup('g2');
    useDesktop.getState().removeGroup('g1');
    expect(useDesktop.getState().groups.map((g) => g.id)).toEqual(['g1']);
  });

  it('removing the active group activates its neighbour', () => {
    useDesktop.setState({ activeGroupId: 'g2' });
    useDesktop.getState().removeGroup('g2');
    expect(useDesktop.getState().activeGroupId).toBe('g1');
  });

  it('merging creates a folder that dissolves when emptied to one', () => {
    const fid = useDesktop.getState().mergeItems('a', 'b')!;
    expect(findItem(useDesktop.getState().groups, fid)).toMatchObject({ type: 'folder' });
    useDesktop.getState().removeItem('a');
    expect(findItem(useDesktop.getState().groups, fid)).toBeNull();
    expect(ids()).toEqual(['b', 'c']);
  });

  it('migrated groups are validated, activated and undone in one step', () => {
    useDesktop.getState().addGroups([
      {
        id: 'g1',
        name: 'Imported',
        icon: 'Star',
        items: [site('x'), { ...site('y'), url: 'javascript:alert(1)' }],
      },
      { id: 'n2', name: 'Second', icon: 'Star', items: [site('z')] },
    ]);
    const s = useDesktop.getState();
    expect(s.groups.map((g) => g.name)).toEqual(['A', 'B', 'Imported', 'Second']);
    // 冲突的 id 重新编号，不安全的链接被丢弃
    expect(s.groups[2]!.id).not.toBe('g1');
    expect(s.groups[2]!.items.map((i) => i.id)).toEqual(['x']);
    expect(s.activeGroupId).toBe(s.groups[2]!.id);
    expect(useDesktop.getState().undo()).toBe(true);
    expect(useDesktop.getState().groups.map((g) => g.id)).toEqual(['g1', 'g2']);
    expect(useDesktop.getState().activeGroupId).toBe('g1');
  });

  it('reset is undoable', () => {
    useDesktop.getState().reset();
    expect(useDesktop.getState().groups.length).toBe(defaultGroups().length);
    useDesktop.getState().undo();
    expect(ids()).toEqual(['a', 'b', 'c']);
  });
});

describe('persistence', () => {
  const stored = () =>
    JSON.parse(localStorage.getItem('lifetab:desktop') ?? 'null') as {
      state: { groups: Group[] };
    } | null;

  it('coalesces rapid writes into one', () => {
    const spy = vi.spyOn(localStorage, 'setItem');
    for (let i = 0; i < 10; i++) useDesktop.getState().moveItem('a', 'g1', i % 3);
    expect(stored()).toBeNull();
    vi.advanceTimersByTime(250);
    expect(spy.mock.calls.filter(([k]) => k === 'lifetab:desktop')).toHaveLength(1);
    expect(stored()!.state.groups[0]!.items.map((i) => i.id)).toEqual(ids());
    spy.mockRestore();
  });

  it('flushes immediately on demand', () => {
    useDesktop.getState().removeItem('a');
    flushStorage();
    expect(stored()!.state.groups[0]!.items).toHaveLength(2);
  });

  it('reads its own pending write before it lands', async () => {
    useDesktop.getState().removeItem('a');
    useDesktop.setState({ groups: fixture() });
    discardPendingWrites();
    useDesktop.getState().removeItem('b');
    await useDesktop.persist.rehydrate();
    expect(ids()).toEqual(['a', 'c']);
  });

  it('discarded writes never land', () => {
    useDesktop.getState().removeItem('a');
    discardPendingWrites();
    vi.advanceTimersByTime(1000);
    expect(stored()).toBeNull();
  });

  it('rehydrating corrupt data keeps the current layout', async () => {
    writeFromOtherTab('lifetab:desktop', { version: 1, state: { groups: 'x' } });
    await useDesktop.persist.rehydrate();
    expect(ids()).toEqual(['a', 'b', 'c']);
  });

  it('rehydrating repairs data and keeps a valid active group', async () => {
    useDesktop.setState({ activeGroupId: 'gone' });
    writeFromOtherTab('lifetab:desktop', {
      version: 1,
      state: { groups: [{ id: 'z', items: [site('x'), { type: 'widget', kind: '??' }] }] },
    });
    await useDesktop.persist.rehydrate();
    expect(useDesktop.getState().groups.map((g) => g.id)).toEqual(['z']);
    expect(ids()).toEqual(['x']);
    expect(useDesktop.getState().activeGroupId).toBe('z');
  });

  it('settings ignore unknown and invalid persisted keys', async () => {
    writeFromOtherTab('lifetab:settings', {
      version: 1,
      state: { iconSize: 'big', maxCols: 8, evil: 1 },
    });
    await useSettings.persist.rehydrate();
    const s = useSettings.getState() as unknown as Record<string, unknown>;
    expect(s.maxCols).toBe(8);
    expect(s.iconSize).toBe(60);
    expect(s.evil).toBeUndefined();
  });
});
