import { expect, it } from 'vitest';
import { fmtPct } from './data';

it('rounds progress down, so it never reads 100% early', () => {
  expect(fmtPct(0.658, 0)).toBe('65%');
  expect(fmtPct(0.2379)).toBe('23.7%');
  expect(fmtPct(0.99999)).toBe('99.9%');
  expect(fmtPct(0)).toBe('0.0%');
});
