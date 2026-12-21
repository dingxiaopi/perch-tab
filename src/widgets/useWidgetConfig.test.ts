import { describe, expect, it } from 'vitest';
import { readWidgetData } from '@/lib/widgetData';
import { defineConfig } from './define';
import { parseConfig, storedConfig, writeConfig } from './useWidgetConfig';

const config = defineConfig<{ n: number }>({
  kind: 'demo',
  scope: 'instance',
  initial: () => ({ n: 0 }),
  read: (raw) => {
    const n = (raw as { n?: unknown } | null)?.n;
    return typeof n === 'number' ? { n } : null;
  },
});

describe('widget config storage', () => {
  it('keeps each card separate and leaves other widgets alone', () => {
    const other = { other: { shared: 'kept' } };
    const data = writeConfig(writeConfig(other, config, 'a', { n: 1 }), config, 'b', { n: 2 });
    expect(data).toEqual({
      other: { shared: 'kept' },
      demo: { cards: { a: { n: 1 }, b: { n: 2 } } },
    });
    expect(storedConfig(data, config, 'a')).toEqual({ n: 1 });
    expect(storedConfig(data, config, 'toString')).toBeUndefined();
  });

  it('shares one value between cards and records the sync choice', () => {
    const shared = { ...config, scope: 'shared' as const, sync: true };
    const data = writeConfig({}, shared, 'a', { n: 3 });
    expect(data).toEqual({ demo: { sync: true, shared: { n: 3 } } });
    expect(storedConfig(data, shared, 'b')).toEqual({ n: 3 });
    // 后来改成不同步，标记也要去掉
    expect(writeConfig(data, { ...shared, sync: false }, 'a', { n: 4 })).toEqual({
      demo: { shared: { n: 4 } },
    });
  });

  it('falls back to the initial value when stored data is unusable', () => {
    expect(parseConfig(config, undefined)).toEqual({ n: 0 });
    expect(parseConfig(config, 'broken')).toEqual({ n: 0 });
  });

  it('repairs the outer structure and keeps unknown widgets', () => {
    expect(readWidgetData([])).toEqual({});
    expect(
      readWidgetData({
        future: { cards: { a: { any: 1 } }, extra: true },
        'Bad Kind': { shared: 1 },
        broken: 5,
        list: { cards: [1], sync: 'yes', shared: null },
      }),
    ).toEqual({ future: { cards: { a: { any: 1 } } }, list: { shared: null } });
  });
});
