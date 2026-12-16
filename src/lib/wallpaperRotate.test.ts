import { describe, expect, it } from 'vitest';
import { dayNumber, GRADIENTS, LIVES, rotateWallpaper } from '@/data/wallpapers';

describe('daily wallpaper rotation', () => {
  it('changes at local midnight, not UTC midnight', () => {
    const a = new Date(2026, 11, 14, 0, 1);
    const b = new Date(2026, 11, 14, 23, 59);
    const c = new Date(2026, 11, 15, 0, 1);
    expect(dayNumber(a)).toBe(dayNumber(b));
    expect(dayNumber(c)).toBe(dayNumber(a) + 1);
  });

  it('stays within the category and cycles through all of it', () => {
    const seen = new Set<string>();
    for (let d = 0; d < GRADIENTS.length; d++) {
      const w = rotateWallpaper({ type: 'gradient', value: 'aurora' }, d);
      expect(w.type).toBe('gradient');
      seen.add(w.value);
    }
    expect(seen.size).toBe(GRADIENTS.length);
    expect(rotateWallpaper({ type: 'live', value: 'flow' }, 3).value).toBe(
      LIVES[3 % LIVES.length]!.id,
    );
  });

  it('leaves non-rotating wallpapers alone', () => {
    for (const wp of [
      { type: 'color', value: '#000' },
      { type: 'upload', value: 'k' },
      { type: 'bing', value: 'today' },
    ] as const)
      expect(rotateWallpaper(wp, 5)).toBe(wp);
  });
});
