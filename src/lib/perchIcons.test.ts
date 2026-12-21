import { describe, expect, it } from 'vitest';
import { SITE_LIBRARY, lookupBrand } from '@/data/sites';
import { PERCH_MARKS } from '@/data/perchMarks';
import { perchIcon } from './perchIcons';

describe('微光图标', () => {
  it.each(['glow', 'stencil'] as const)(
    '%s 在网站库与桌面为每个站点提供独立离线图形',
    (variant) => {
      const images = new Set<string>();
      for (const site of SITE_LIBRARY) {
        expect(lookupBrand(new URL(site.url).hostname)?.name).toBe(site.name);
        const src = perchIcon(site.name, variant);
        expect(src, site.name).toMatch(/^data:image\/svg\+xml;base64,/);
        const svg = atob(src!.split(',')[1]!);
        expect(svg).not.toMatch(/undefined|NaN|href="(?!#)/);
        if (variant === 'stencil') {
          expect(svg).not.toContain('id="paper"');
          expect(src).not.toBe(perchIcon(site.name));
        }
        images.add(src!);
      }
      expect(images.size).toBe(SITE_LIBRARY.length);
      expect(Object.keys(PERCH_MARKS).filter((name) => !perchIcon(name))).toEqual([]);
    },
  );

  it('只接受内置站点，不将用户输入拼进图片', () => {
    expect(perchIcon('GitHub"<test>')).toBeUndefined();
    expect(perchIcon('constructor')).toBeUndefined();
  });
});
