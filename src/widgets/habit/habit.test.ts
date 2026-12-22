import { describe, expect, it } from 'vitest';
import { habitConfig, recentDays, streak, toggleDay } from './data';

const today = new Date(2026, 2, 2, 9);

describe('habit', () => {
  it('counts a streak, and does not break it before today is done', () => {
    expect(streak([], today)).toBe(0);
    expect(streak(['2026-03-02'], today)).toBe(1);
    expect(streak(['2026-02-27', '2026-02-28', '2026-03-01'], today)).toBe(3);
    expect(streak(['2026-02-28', '2026-03-01', '2026-03-02'], today)).toBe(3);
    expect(streak(['2026-02-27', '2026-02-28'], today)).toBe(0);
  });

  it('lists recent days across months', () => {
    expect(recentDays(today, 4)).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
  });

  it('toggles one day of one habit', () => {
    const config = {
      items: [
        { id: 'a', name: 'A', days: ['2026-03-01'] },
        { id: 'b', name: 'B', days: [] },
      ],
    };
    const on = toggleDay(config, 'a', '2026-02-20');
    expect(on.items[0]!.days).toEqual(['2026-02-20', '2026-03-01']);
    expect(on.items[1]).toBe(config.items[1]);
    expect(toggleDay(on, 'a', '2026-02-20')).toEqual(config);
  });

  it('repairs stored habits', () => {
    const read = habitConfig.read({
      items: [
        {
          id: 'a',
          name: ' Read ',
          days: ['2026-03-02', '2026-02-30', 'x', '2026-03-01', '2026-03-02'],
        },
        { id: 'a', name: 'Read again', days: null },
        { id: 'b', name: '  ' },
        null,
      ],
    });
    expect(read).toEqual({ items: [{ id: 'a', name: 'Read again', days: [] }] });
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `h${i}`, name: 'x', days: [] }));
    // 两台设备合并后可能超过添加上限，不能截断
    expect(habitConfig.read({ items: many })!.items).toHaveLength(20);
  });
});
