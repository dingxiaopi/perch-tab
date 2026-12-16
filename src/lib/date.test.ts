import { beforeAll, describe, expect, it } from 'vitest';
import { computeProgress } from '@/widgets/Progress';
import {
  daysUntil,
  ensureLunar,
  lunarInfo,
  monthMatrix,
  nextOccurrence,
  ymd,
  type CountdownEvent,
} from './date';

beforeAll(() => ensureLunar());

const ev = (p: Partial<CountdownEvent>): CountdownEvent => ({
  id: 'e',
  title: 't',
  date: '2027-01-01',
  calendar: 'solar',
  repeat: 'none',
  color: '#000',
  ...p,
});

describe('date', () => {
  it('computes lunar info and holidays', () => {
    const info = lunarInfo(new Date(2027, 1, 6)); // 2027 春节
    expect(info.festivals).toContain('春节');
    expect(info.monthDay).toBe('正月初一');
    expect(lunarInfo(new Date(2026, 9, 1)).holiday?.work).toBe(false);
  });

  it('builds a 6-week month matrix starting on Monday', () => {
    const m = monthMatrix(2026, 11, true); // 2026-12
    expect(m).toHaveLength(42);
    expect(m[0]!.getDay()).toBe(1);
    expect(m.some((d) => ymd(d) === '2026-12-01')).toBe(true);
  });

  it('finds the next yearly solar occurrence', () => {
    const today = new Date(2026, 11, 13);
    expect(ymd(nextOccurrence(ev({ date: '2020-10-01', repeat: 'yearly' }), today))).toBe(
      '2027-10-01',
    );
    expect(ymd(nextOccurrence(ev({ date: '2020-12-13', repeat: 'yearly' }), today))).toBe(
      '2026-12-13',
    );
    expect(daysUntil(ev({ date: '2020-12-13', repeat: 'yearly' }), today)).toBe(0);
  });

  it('finds the next lunar new year', () => {
    const today = new Date(2026, 11, 13);
    const spring = ev({ date: '2000-01-01', calendar: 'lunar', repeat: 'yearly' });
    expect(ymd(nextOccurrence(spring, today))).toBe('2027-02-06');
    expect(daysUntil(spring, today)).toBe(55);
  });

  it('keeps one-off events in the past', () => {
    expect(daysUntil(ev({ date: '2026-12-01' }), new Date(2026, 11, 13))).toBe(-12);
  });

  it('computes time progress', () => {
    const bars = computeProgress(new Date(2026, 0, 1, 12, 0));
    expect(bars[0]!.pct).toBeCloseTo(0.5);
    expect(bars[3]!.pct).toBeGreaterThan(0);
    expect(bars[3]!.pct).toBeLessThan(0.01);
  });
});
