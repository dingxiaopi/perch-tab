import { projectLinks, type ProjectLink } from './projects';

export interface ReadingItem extends ProjectLink {
  read: boolean;
  savedAt: number;
}

/** 只存网页地址和标题，保留查询参数与锚点，不请求网页内容。 */
export function readReadingList(input: unknown): ReadingItem[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const list: ReadingItem[] = [];
  for (const row of input) {
    const link = projectLinks([row])[0];
    if (!link || seen.has(link.url)) continue;
    seen.add(link.url);
    list.push({
      ...link,
      read: row.read === true,
      savedAt:
        Number.isFinite(row.savedAt) && row.savedAt > 0 && row.savedAt <= 8640000000000000
          ? row.savedAt
          : 0,
    });
  }
  return list;
}
