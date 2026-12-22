import { expect, it } from 'vitest';
import {
  convert,
  convertConfig,
  formatNumber,
  readNumber,
  TYPES,
  unitsOf,
  type Unit,
} from './data';

const c = (value: number, type: (typeof TYPES)[number], from: Unit, to: Unit) =>
  Number(convert(value, { type, from, to }).toPrecision(8));

it('converts with exact definitions', () => {
  expect(c(1, 'length', 'inch', 'cm')).toBe(2.54);
  expect(c(26.2, 'length', 'mi', 'km')).toBeCloseTo(42.165, 3);
  expect(c(2, 'weight', 'jin', 'kg')).toBe(1);
  expect(c(10, 'weight', 'liang', 'jin')).toBe(1);
  expect(c(15, 'area', 'mu', 'ha')).toBe(1);
  expect(c(1, 'volume', 'gal', 'cup')).toBe(16);
  expect(c(36, 'speed', 'kmh', 'ms')).toBe(10);
  expect(c(1, 'data', 'gib', 'mib')).toBe(1024);
  expect(c(-40, 'temperature', 'f', 'c')).toBe(-40);
  expect(c(0, 'temperature', 'c', 'k')).toBe(273.15);
});

it('comes back to the same value for every pair', () => {
  for (const type of TYPES)
    for (const from of unitsOf(type))
      for (const to of unitsOf(type))
        expect(convert(convert(7, { type, from, to }), { type, from: to, to: from })).toBeCloseTo(
          7,
          6,
        );
});

it('reads and formats numbers', () => {
  expect(readNumber(' 1,234.5 ')).toBe(1234.5);
  expect([readNumber(''), readNumber('abc'), readNumber('-')]).toEqual([null, null, null]);
  expect(formatNumber(0.1 + 0.2)).toBe('0.3');
  expect(formatNumber(1234567.891)).toBe('1,234,567.891');
  expect(formatNumber(1e-9)).toBe('1e-9');
  expect(formatNumber(0)).toBe('0');
});

it('falls back when saved units do not match the type', () => {
  expect(convertConfig.read({ type: 'weight', from: 'cm', to: 'kg' })).toEqual({
    type: 'weight',
    from: 'lb',
    to: 'kg',
  });
  expect(convertConfig.read({ type: 'x' })).toBeNull();
});
