/** 组件契约：对登记表里的每个组件都适用，新组件不用另写。规则见 docs/WIDGETS.md */
import { describe, expect, it } from 'vitest';
import { isWidgetKind, SYNCED_KINDS } from '@/lib/widgetData';
import { TILE_SIZES } from '@/store/types';
import { WIDGET_CATEGORIES, type WidgetDef } from './define';
import { WIDGET_LIST, WIDGETS, widgetDef } from './registry';

const GARBAGE: unknown[] = [
  null,
  0,
  -1,
  NaN,
  '',
  'x',
  true,
  [],
  {},
  [null],
  { items: 1 },
  { items: [null, 1, {}, { id: 1 }] },
  { cells: [1, 2, 3], best: 'x' },
  { active: [1, 'x'], volumes: 3, master: NaN },
  { puzzle: '1', solution: 2, cells: [9], notes: 'x', best: [] },
  { mines: ['x'], open: [-1], flags: [1e9], best: { easy: -1 } },
];
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe.each(WIDGET_LIST.map((def): [string, WidgetDef] => [def.kind, def]))('%s', (_, def) => {
  it('has valid metadata', () => {
    expect(WIDGETS[def.kind]).toBe(def);
    expect(isWidgetKind(def.kind)).toBe(true);
    expect(WIDGET_CATEGORIES).toContain(def.category);
    expect(def.name.trim()).not.toBe('');
    expect(def.desc.trim()).not.toBe('');
    expect(def.sizes).toContain(def.defaultSize);
    expect(TILE_SIZES).toEqual(expect.arrayContaining(def.sizes));
    expect(new Set(def.sizes).size).toBe(def.sizes.length);
  });

  it('has matching Chinese and English messages', () => {
    if (!def.messages) return;
    const { zh, en } = def.messages;
    expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort());
    for (const key of Object.keys(zh)) expect(vars(en[key]!), key).toEqual(vars(zh[key]!));
    expect(Object.values(en).filter((v) => /[\u4e00-\u9fa5]/.test(v))).toEqual([]);
  });

  it('reads its own config and survives damaged data', () => {
    const { config } = def;
    if (!config) return;
    expect(config.kind).toBe(def.kind);
    const initial = config.initial();
    expect(config.read(JSON.parse(JSON.stringify(initial)))).toEqual(initial);
    for (const raw of GARBAGE) {
      const value = config.read(raw);
      // 修复过的内容必须稳定：再读一遍结果不变
      if (value !== null)
        expect(config.read(JSON.parse(JSON.stringify(value)))).toEqual(
          JSON.parse(JSON.stringify(value)),
        );
    }
  });

  it('can open without a card only when its data is shared', () => {
    if (!def.standalone) return;
    expect(def.panel).toBeDefined();
    expect(def.config?.scope ?? 'shared').toBe('shared');
  });

  it('declares its network sources', () => {
    for (const { origin, purpose, credit } of def.network ?? []) {
      expect(new URL(origin).origin).toBe(origin);
      expect(origin).toMatch(/^https:/);
      expect(purpose && credit).toBeTruthy();
    }
  });
});

describe('registry', () => {
  it('lists exactly the widgets that opt in to sync', () => {
    const synced = WIDGET_LIST.filter((def) => def.config?.sync).map((def) => def.kind);
    expect([...SYNCED_KINDS].sort()).toEqual(synced.sort());
  });

  it('registers every widget folder', () => {
    const folders = Object.keys(import.meta.glob('./*/index.ts')).map((p) => p.split('/')[1]);
    expect(folders.filter((kind) => !WIDGETS[kind!])).toEqual([]);
  });

  it('falls back to a placeholder for unknown kinds', () => {
    for (const kind of ['from-newer-version', 'constructor', 'toString'])
      expect(widgetDef(kind)).toMatchObject({ kind: 'unknown', sizes: [] });
  });
});
