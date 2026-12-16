import { describe, expect, it } from 'vitest';
import { fmtDuration, workStatus } from './offwork';

const cfg = { start: '09:00', end: '18:00', payday: 15, workdays: [1, 2, 3, 4, 5] };
// 2026-12-14 是周一
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);

describe('off-work countdown', () => {
  it('counts down during work hours', () => {
    const s = workStatus(cfg, at(14, 15, 30));
    expect(s.phase).toBe('working');
    expect(fmtDuration(s.remaining)).toBe('2:30:00');
    expect(s.progress).toBeCloseTo(6.5 / 9);
  });
  it('knows before and after work', () => {
    expect(workStatus(cfg, at(14, 8)).phase).toBe('before');
    expect(workStatus(cfg, at(14, 19)).phase).toBe('after');
    expect(workStatus(cfg, at(19, 12)).phase).toBe('rest'); // 周六
  });
  it('days to weekend and payday', () => {
    expect(workStatus(cfg, at(14, 10)).toWeekend).toBe(5);
    expect(workStatus(cfg, at(19, 10)).toWeekend).toBe(0);
    expect(workStatus(cfg, at(14, 10)).toPayday).toBe(1);
    expect(workStatus(cfg, at(15, 10)).toPayday).toBe(0);
    expect(workStatus(cfg, at(16, 10)).toPayday).toBe(30); // 次年 1 月 15 日
  });
  it('clamps payday to month end', () => {
    const s = workStatus({ ...cfg, payday: 31 }, new Date(2027, 1, 20, 10));
    expect(s.toPayday).toBe(8); // 2 月 28 日
  });
  it('supports overnight shifts', () => {
    const night = { ...cfg, start: '22:00', end: '06:00' };
    expect(workStatus(night, at(14, 23)).phase).toBe('working');
  });
});
