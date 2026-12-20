import raw from '@/data/cities.tsv?raw';
import type { City } from '@/store/data';

// GeoNames CC BY 4.0. This module, including the table, is lazy-loaded on first search.
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\u0300-\u036f\s’'.-]/g, '');
const index = raw
  .trimEnd()
  .split('\n')
  .map((line) => {
    const [english, zh, region, country, lat, lon] = line.split('\t');
    return {
      english,
      zh,
      region,
      country,
      lat: Number(lat),
      lon: Number(lon),
      slug: normalize(english),
    };
  });
export function searchCities(input: string, lang: 'zh' | 'en'): City[] {
  const q = normalize(input).replace(/^(.{2,})市$/u, '$1');
  if (!q) return [];
  const exact: typeof index = [],
    prefix: typeof index = [],
    near: typeof index = [];
  for (const x of index) {
    if (x.zh === q || x.slug === q) exact.push(x);
    else if (prefix.length < 12 && (x.zh.startsWith(q) || x.slug.startsWith(q))) prefix.push(x);
    else if (
      near.length < 12 &&
      q.length >= 2 &&
      (x.zh.includes(q) || x.slug.includes(q) || (x.region + x.zh).includes(q))
    )
      near.push(x);
  }
  const regions = new Intl.DisplayNames([lang], { type: 'region' });
  return [...exact, ...prefix, ...near].slice(0, 12).map((x) => {
    const name = lang === 'zh' && x.zh ? x.zh : x.english;
    const country = regions.of(x.country);
    const admin = [
      ...new Set([x.region, country].filter((v) => v && v !== name && !/^\d+$/.test(v))),
    ].join(' · ');
    return { name, admin, lat: x.lat, lon: x.lon };
  });
}
