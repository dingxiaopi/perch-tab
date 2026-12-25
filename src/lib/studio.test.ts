import { describe, it, expect } from 'vitest';
import { mergeItems, removeItem, tidyFolders } from './layout';
import {
  arrange,
  currentAddCell,
  currentCells,
  gridColumns,
  isFree,
  moveSelection,
} from './freeGrid';
import { scheduledScene, validScene, type SceneRule } from './scenes';
import { backgroundPalette, dominantHue } from './wallColor';
import { sanitizeGroups } from './schema';
import type { DesktopItem } from '@/store/types';

describe('free layout', () => {
  const items: DesktopItem[] = [
    { id: 'w', type: 'widget', kind: 'todo', size: '2x2' },
    { id: 'a', type: 'site', name: 'A', url: 'https://a.example', icon: { mode: 'auto' } },
    { id: 'b', type: 'site', name: 'B', url: 'https://b.example', icon: { mode: 'auto' } },
  ];
  it('moves selected tiles together and rejects any partial overflow', () => {
    const moved = moveSelection(items, 3, undefined, ['a', 'b'], -1, 0);
    expect(moved).toEqual({ w: { row: 2, col: 0 }, a: { row: 0, col: 1 }, b: { row: 1, col: 1 } });
    expect(moveSelection(items, 3, undefined, ['w', 'a'], 1, 0)).toBeNull();
    expect(moveSelection(items, 3, undefined, ['a', 'b'], 0, -1)).toBeNull();
  });
  it('reserves widget spans and moves colliding tiles without overlap', () => {
    const columns = gridColumns(248, 60, 34);
    expect(columns).toBe(3);
    const base = arrange(items, columns);
    expect(base).toEqual({ w: { row: 0, col: 0 }, a: { row: 0, col: 2 }, b: { row: 1, col: 2 } });
    const moved = arrange(items, columns, base, { id: 'w', cell: { row: 0, col: 1 } });
    expect(moved).toEqual({ w: { row: 0, col: 1 }, a: { row: 0, col: 0 }, b: { row: 1, col: 0 } });
    expect(arrange(items, 1, moved)).toEqual({
      a: { row: 0, col: 0 },
      b: { row: 1, col: 0 },
      w: { row: 2, col: 0 },
    });
    expect(moved.w.col).toBe(1);
  });
  it('swaps same-size tiles and sends others to the nearest gap', () => {
    const row = ['1', '2', '3', '4'].map((id) => ({ ...items[1]!, id }));
    const base = arrange(row, 6);
    const moved = arrange(row, 6, base, { id: '1', cell: { row: 0, col: 2 } });
    expect(moved).toEqual({ ...base, 1: { row: 0, col: 2 }, 3: { row: 0, col: 0 } });
    const cells = { a: { row: 4, col: 4 }, w: { row: 0, col: 0 } };
    expect(arrange(items.slice(0, 2), 6, cells, { id: 'w', cell: { row: 4, col: 4 } }).a).toEqual({
      row: 4,
      col: 3,
    });
  });
  it('is on by default, and stays off where it was switched off before', () => {
    const positions = { a: { row: 0, col: 0 } };
    expect(isFree({})).toBe(true);
    expect(isFree({ positions })).toBe(false);
    expect(isFree({ free: false })).toBe(false);
    const [off, on] = sanitizeGroups([
      { items: [], free: false },
      {
        items,
        free: true,
        positions,
        compact: { b: { row: 1, col: 1 }, gone: { row: 0, col: 0 } },
      },
    ])!;
    expect(off!.free).toBe(false);
    expect(on).toMatchObject({ free: true, positions, compact: { b: { row: 1, col: 1 } } });
    expect(on!.compact).not.toHaveProperty('gone');
  });
  it('freezes what is on screen, and keeps narrow windows separate', () => {
    const group = { id: 'g', name: 'g', icon: 'House', items: items.slice(1) };
    // 两个网站加「添加」，12 列里居中
    expect(currentCells(group, 12, 12, true)).toEqual({
      a: { row: 0, col: 4 },
      b: { row: 0, col: 5 },
    });
    expect(currentAddCell(group, 12, 12, true)).toEqual({ row: 0, col: 6 });
    const wide = { a: { row: 2, col: 9 }, b: { row: 0, col: 0 } };
    const compact = { a: { row: 1, col: 1 }, b: { row: 0, col: 0 } };
    const both = { ...group, positions: wide, compact };
    expect(currentCells(both, 12, 12)).toEqual(wide);
    expect(currentCells(both, 8, 12)).toEqual(compact);
    const merged = mergeItems([both], 'b', 'a', 'folder').groups[0]!;
    expect(merged.compact).toEqual({ folder: compact.a });
  });
  it('keeps a merged folder and its last remaining child in the target slot', () => {
    const cell = { row: 3, col: 5 };
    const group = {
      items,
      id: 'group',
      name: 'g',
      icon: 'House',
      free: true,
      positions: { a: cell, b: { row: 2, col: 4 } },
    };
    const merged = mergeItems([group], 'b', 'a', 'folder').groups;
    expect(merged[0].positions).toEqual({ folder: cell });
    expect(tidyFolders(removeItem(merged, 'a').groups)[0].positions).toEqual({ b: cell });
    expect(group.positions.a).toEqual(cell);
  });
  it('preserves only valid existing positions and known gradients on import', () => {
    const saved = sanitizeGroups([
      {
        items,
        free: true,
        gradient: 'url(https://a.example)',
        positions: {
          w: { col: -1, row: 0 },
          a: { col: 1, row: 3 },
          b: { row: 1.2, col: 4 },
          extra: { col: 2, row: 2 },
        },
      },
    ])![0];
    expect(saved.gradient).toBeUndefined();
    expect(saved.free).toBe(true);
    expect(saved.positions).toEqual({ a: { col: 1, row: 3 } });
  });
});
describe('scene schedules', () => {
  const groups = [{ id: 'work' }, { id: 'study' }];
  const rules: SceneRule[] = [
    { time: '09:00', days: 'weekdays', groupId: 'work' },
    { time: '09:00', days: 'all', groupId: 'study' },
    { time: '18:00', days: 'all', groupId: 'study' },
    { time: '19:00', days: 'weekend', groupId: 'removed' },
  ];
  it('uses the latest valid slot today, with specific days taking precedence', () => {
    const at = (date: number, hour: number) =>
      scheduledScene(new Date(2026, 11, date, hour), rules, groups)?.groupId;
    expect(at(16, 8)).toBeUndefined();
    expect(at(16, 9)).toBe('work');
    expect(at(16, 18)).toBe('study');
    expect(at(19, 9)).toBe('study');
    expect(at(19, 20)).toBe('study');
  });
  it('filters invalid data', () => {
    expect(rules.every(validScene)).toBe(true);
    expect(validScene({ ...rules[0], time: '24:00' })).toBe(false);
    expect(validScene({ ...rules[1], time: '09:60' })).toBe(false);
  });
});
it('extracts saturated hues and ignores grey or transparent samples', () => {
  expect(dominantHue([0, 255, 0, 0, 255, 0, 0, 255])).toBe(0);
  expect(backgroundPalette('#ffffff')).toEqual({ light: true, hue: undefined });
  expect(backgroundPalette('linear-gradient(#001100,#0000ff)').hue).toBe(240);
});
