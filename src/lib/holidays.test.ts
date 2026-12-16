import { beforeAll, describe, expect, it } from 'vitest';
import { ensureLunar, lunarLib } from './date';
import { holidayPeriods, upcomingHolidays } from './holidays';

beforeAll(() => ensureLunar());

describe('holidays', () => {
  it('groups daily records into periods with make-up workdays', () => {
    const spring = holidayPeriods(lunarLib()!, [2027]).find((p) => p.name === '春节')!;
    expect(spring.start).toBe('2027-02-05');
    expect(spring.target).toBe('2027-02-06');
    expect(spring.days).toBeGreaterThanOrEqual(8);
    expect(spring.workdays).toContain('2027-01-31');
  });

  it('finds the next holiday across the year boundary', () => {
    const [next] = upcomingHolidays(lunarLib()!, new Date(2026, 11, 14));
    expect(next).toMatchObject({ name: '元旦节', start: '2027-01-01', daysUntil: 18 });
  });

  it('reports the day index while on holiday', () => {
    const [now] = upcomingHolidays(lunarLib()!, new Date(2027, 1, 7));
    expect(now).toMatchObject({ name: '春节', daysUntil: 0, dayIndex: 3 });
  });
});
