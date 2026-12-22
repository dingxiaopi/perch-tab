import { expect, it } from 'vitest';
import { focusStreaks, focusTotals, heatDays } from './focusStats';

const log = (...days: string[]) =>
  Object.fromEntries(days.map((d) => ['2026-' + d, { count: 1, minutes: 25 }]));
const today = new Date(2026, 11, 22);

it('counts streaks, and does not break today before the first session', () => {
  expect(focusStreaks(log('12-20', '12-21', '12-22'), today)).toEqual({ current: 3, best: 3 });
  expect(focusStreaks(log('12-20', '12-21'), today)).toEqual({ current: 2, best: 2 });
  expect(focusStreaks(log('11-29', '11-30', '12-01', '12-20'), today)).toEqual({
    current: 0,
    best: 3,
  });
  expect(focusStreaks({}, today)).toEqual({ current: 0, best: 0 });
  expect(focusStreaks({ '2026-12-22': { count: 0, minutes: 0 } }, today).current).toBe(0);
});

it('totals the last 30 days and the whole record', () => {
  expect(focusTotals(log('11-22', '11-23', '12-22'), today)).toEqual({ active: 2, minutes: 75 });
});

it('ends the heat map today, in a column that starts on the chosen weekday', () => {
  const cells = heatDays(today, 2, true);
  expect([cells[0]!.day, cells.at(-1)!.day, cells.length]).toEqual(['2026-12-14', '2026-12-22', 9]);
  expect(heatDays(today, 2, false)[0]!.day).toBe('2026-12-13');
});
