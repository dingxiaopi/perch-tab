import { expect, it } from 'vitest';
import { charsets, generate, passwordConfig, strength } from './data';

const base = { length: 16, upper: true, digits: true, symbols: true, easy: true };

it('uses every chosen kind of character and nothing else', () => {
  for (let i = 0; i < 300; i++) {
    const password = generate({ ...base, length: 8 });
    expect(password).toHaveLength(8);
    for (const set of charsets(base)) expect([...password].some((c) => set.includes(c))).toBe(true);
    expect(password).not.toMatch(/[0O1lI]/);
  }
  const plain = { ...base, upper: false, digits: false, symbols: false, easy: false };
  expect(generate(plain)).toMatch(/^[a-z]{16}$/);
});

it('spreads characters evenly', () => {
  const plain = { ...base, length: 64, upper: false, digits: false, symbols: false, easy: false };
  const text = Array.from({ length: 1000 }, () => generate(plain)).join('');
  const counts = [...'abcdefghijklmnopqrstuvwxyz'].map((c) => text.split(c).length - 1);
  const mean = text.length / 26;
  // 约 6 个标准差，正常情况下不会误报
  for (const n of counts) expect(Math.abs(n - mean)).toBeLessThan(6 * Math.sqrt(mean));
});

it('rates strength and limits stored options', () => {
  expect(strength(base)).toBe('strong');
  expect(strength({ ...base, length: 8 })).toBe('weak');
  expect(passwordConfig.read({ length: 999, upper: false, easy: 'x' })).toEqual({
    ...base,
    length: 64,
    upper: false,
  });
});
