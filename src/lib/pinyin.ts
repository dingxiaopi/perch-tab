/**
 * 拼音搜索：`weibo`、`wb`、`weib` 都能找到「微博」。
 *
 * 字表约 30KB，第一次打开搜索时才加载；加载完成前只是没有拼音结果，不影响其它匹配。
 */

let table: Map<string, string[]> | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function ensurePinyin(): Promise<void> {
  loading ??= import('@/data/pinyin').then(
    ({ PINYIN }) => {
      const next = new Map<string, string[]>();
      for (const [syllable, chars] of Object.entries(PINYIN))
        for (const ch of chars) {
          const list = next.get(ch);
          if (list) list.push(syllable);
          else next.set(ch, [syllable]);
        }
      table = next;
      listeners.forEach((fn) => fn());
    },
    () => {
      // 离线或插件刚更新时可能加载失败，下次打开搜索再试
      loading = null;
    },
  );
  return loading;
}

export const isPinyinLoaded = () => table !== null;
export const subscribePinyin = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/**
 * 从第 i 个字开始，能否用全拼、首字母或二者混合拼完 query。
 * 最后一个字允许只输入一半（`weib`），中间的字必须是全拼或首字母。
 */
function matchFrom(query: string, chars: string[], i: number): boolean {
  if (!query) return true;
  const ch = chars[i];
  if (ch === undefined) return false;
  const syllables = table!.get(ch);
  if (!syllables) {
    // 「B站」「QQ音乐」这类混排：字母数字按原样匹配，空格和标点跳过
    if (/[a-z0-9]/.test(ch)) return query[0] === ch && matchFrom(query.slice(1), chars, i + 1);
    return /[\s\-_·.]/.test(ch) && matchFrom(query, chars, i + 1);
  }
  return syllables.some(
    (s) =>
      s.startsWith(query) ||
      (query.startsWith(s) && matchFrom(query.slice(s.length), chars, i + 1)) ||
      (query[0] === s[0] && matchFrom(query.slice(1), chars, i + 1)),
  );
}

/** 返回命中的起始位置；字表未加载、不是字母查询或没有命中时返回 null */
export function pinyinIndex(query: string, text: string): number | null {
  const q = query.toLowerCase().replace(/[\s']/g, '');
  if (!table || !/^[a-z][a-z0-9]*$/.test(q) || q.length > 40) return null;
  if (!/[\u4e00-\u9fa5]/.test(text)) return null;
  // 便签正文可能很长，只看开头一段
  const chars = [...text.slice(0, 200).toLowerCase()];
  for (let i = 0; i < chars.length; i++)
    if (/[a-z0-9\u4e00-\u9fa5]/.test(chars[i]!) && matchFrom(q, chars, i)) return i;
  return null;
}
