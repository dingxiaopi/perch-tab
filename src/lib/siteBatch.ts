import { lookupBrand, siteName } from '@/data/sites';
import { guessName, hostOf, looksLikeUrl, urlKey } from './url';
import { projectLinks, type ProjectLink } from './projects';
import { uid } from './utils';
import type { SiteItem } from '@/store/types';

export interface Candidate extends ProjectLink {
  key: string;
}

// Match the desktop's duplicate check, but keep distinct anchors and hash routes.
export function batchKey(url: string) {
  const hash = url.indexOf('#');
  return urlKey(url) + (hash < 0 ? '' : url.slice(hash));
}

export function candidate(url: string, title = ''): Candidate {
  const brand = lookupBrand(hostOf(url));
  const label =
    title.trim() || (brand?.name ? siteName({ name: brand.name }) : guessName(url)) || hostOf(url);
  return { url, title: label.slice(0, 80), key: batchKey(url) };
}

/** Scan plain URLs and Markdown links, preserving their order and names. */
export function parseSites(text: string) {
  const entries: Candidate[] = [];
  let invalid = 0;
  for (const match of text.matchAll(/\[([^\]\n]*)\]\(([^\s]+)\)|[^\s]+/gu)) {
    const token = match[2] ?? match[0];
    const url = token.includes('://') ? token : 'https://' + token;
    const link = looksLikeUrl(token) ? projectLinks([{ url }])[0] : undefined;
    if (link) entries.push(candidate(link.url, match[1]));
    else invalid++;
  }
  return { entries, invalid };
}

export function uniqueSites(items: Candidate[], existing: Set<string>) {
  const seen = new Set(existing);
  const sites: Candidate[] = [];
  for (const item of items) {
    if (seen.has(item.key)) continue;
    sites.push(item);
    seen.add(item.key);
  }
  return { sites, duplicates: items.length - sites.length };
}

export function makeSites(items: Candidate[], color?: string): SiteItem[] {
  return items.map(({ title, url }) => ({
    type: 'site',
    id: uid('s'),
    name: title,
    url,
    icon: color ? { mode: 'text', bg: color } : { mode: 'auto' },
  }));
}
