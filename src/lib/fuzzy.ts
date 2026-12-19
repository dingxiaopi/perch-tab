import { pinyinIndex } from './pinyin';

/**
 * 轻量模糊匹配：查询字符按顺序出现在文本中即命中。
 * 打分偏好：完全相等 > 前缀 > 连续子串 > 拼音 > 单词/字符边界 > 零散命中，越短的文本越靠前。
 * 返回 null 表示不匹配。
 */
export function fuzzyScore(query: string, text: string): number | null {
  const q = query.trim().toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  if (t === q) return 1000;
  if (t.startsWith(q)) return 800 - t.length;
  const sub = t.indexOf(q);
  if (sub >= 0) return 600 - sub * 2 - t.length;

  const py = pinyinIndex(q, t);
  if (py !== null) return 400 - py * 2 - Math.min(t.length, 100);

  let score = 0;
  let ti = 0;
  let prev = -2;
  for (const ch of q) {
    if (ch === ' ') continue;
    const at = t.indexOf(ch, ti);
    if (at < 0) return null;
    const boundary = at === 0 || /[\s\-_./·]/.test(t[at - 1]!);
    score += at === prev + 1 ? 12 : boundary ? 8 : 2;
    prev = at;
    ti = at + 1;
  }
  return score - t.length * 0.5;
}

/** 多个字段取最高分（名称权重更高） */
export function bestScore(query: string, fields: (string | undefined)[]): number | null {
  let best: number | null = null;
  fields.forEach((f, i) => {
    if (!f) return;
    const s = fuzzyScore(query, f);
    if (s === null) return;
    const weighted = s - i * 40;
    if (best === null || weighted > best) best = weighted;
  });
  return best;
}
