import { sanitizeSettings } from '@/store/settings';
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

  it('rotates known favorites across categories independent of other stars', () => {
    const wp = { type: 'color', value: '#fff' } as const;
    const saved = ['site:a', 'wall:live:stars', 'wall:gradient:dusk', 'wall:photo:unknown'];
    expect(rotateWallpaper(wp, 0, saved)).toEqual({ type: 'gradient', value: 'dusk' });
    expect(rotateWallpaper(wp, 1, saved)).toEqual({ type: 'live', value: 'stars' });
    expect(rotateWallpaper(wp, 2, saved)).toEqual(rotateWallpaper(wp, 0, saved));
    expect(rotateWallpaper(wp, 2, [])).toBe(wp);
  });

  it('moves legacy daily wallpaper and favorites to local rotation', () => {
    const s = sanitizeSettings({
      wallpaper: { type: 'bing', value: 'today' },
      favorites: ['wall:bing:today', 'site:abc'],
    });
    expect(s.wallpaper?.type).toBe('gradient');
    expect(s.wallpaperDaily).toBe(true);
    expect(s.favorites).toEqual(['wall:gradient:' + s.wallpaper?.value, 'site:abc']);
  });

  it('leaves non-rotating wallpapers alone', () => {
    for (const wp of [
      { type: 'color', value: '#000' },
      { type: 'upload', value: 'k' },
    ] as const)
      expect(rotateWallpaper(wp, 5)).toBe(wp);
  });
});
