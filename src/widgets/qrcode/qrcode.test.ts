import { expect, it } from 'vitest';
import { COLOR_NAMES, COLORS, cutCenter, qrConfig, qrSvg, SHAPES } from './data';

const style = { shape: 'rounded', color: 'ink', center: '' } as const;
const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

it('keeps every colour dark enough on its paper to scan', () => {
  for (const name of COLOR_NAMES) {
    const [from, to, paper] = COLORS[name];
    for (const ink of [from, to])
      expect((light(paper) + 0.05) / (light(ink) + 0.05)).toBeGreaterThan(4.5);
  }
});

it('draws every shape, escapes the centre text and reports overflow', () => {
  const all = SHAPES.map((shape) => qrSvg('https://perchtab.com/', { ...style, shape })!);
  expect(new Set(all).size).toBe(3);
  expect(qrSvg('x', { ...style, center: '<&' })).toContain('>&#60;&#38;</text>');
  expect(qrSvg('中'.repeat(700), style)).not.toBeNull();
  expect(qrSvg('中'.repeat(1000), style)).toBeNull();
});

it('cuts the centre by visible characters', () => {
  expect(cutCenter(' 栖点标签 ')).toBe('栖点');
  expect(cutCenter('👨‍👩‍👧🐦x')).toBe('👨‍👩‍👧🐦');
});

it('reads saved text without a style', () => {
  expect(qrConfig.read({ text: 'a' })).toEqual({ text: 'a', ...style });
  expect(qrConfig.read({ text: 'a', shape: 'x', color: 'toString', center: 3 })).toEqual({
    text: 'a',
    ...style,
  });
});
