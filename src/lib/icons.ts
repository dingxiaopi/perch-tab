/**
 * 图标解析链：
 *   显式图标（文字/图片） → 品牌矢量（simple-icons，本地打包，品牌色底 + 白色 logo）
 *   → favicon（插件内用 _favicon API，网页用 gstatic）→ 字母图标
 */
import { BRAND_PATHS } from '@/data/brandIcons';
import { hashString, isExtension } from './utils';

/** 品牌 logo 的 SVG path（打包在本地，见 scripts/gen-brand-icons.mjs） */
export function brandPath(slug: string | undefined): string | null {
  return (slug && BRAND_PATHS[slug]) || null;
}

export function faviconUrl(pageUrl: string, size = 64): string {
  if (isExtension && typeof chrome !== 'undefined' && chrome.runtime?.id) {
    return `chrome-extension://${chrome.runtime.id}/_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=${size}`;
  }
  let origin = pageUrl;
  try {
    origin = new URL(pageUrl).origin;
  } catch {
    /* noop */
  }
  return `https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=${encodeURIComponent(origin)}&size=${size}`;
}

/** 字母图标的配色：根据字符串稳定取色 */
const LETTER_PALETTE = [
  ['#5b8cff', '#3d6bff'],
  ['#ff7a59', '#ff5a5f'],
  ['#2ec5a0', '#1aa58a'],
  ['#a56bff', '#7b4dff'],
  ['#ffb547', '#ff8f3f'],
  ['#35b6ff', '#1f8fff'],
  ['#ff6fa8', '#ef4f8a'],
  ['#4fc46a', '#2fa552'],
  ['#6c7cff', '#4b58e8'],
  ['#ff8a3d', '#f06a2a'],
];

export function letterGradient(seed: string): string {
  const [a, b] = LETTER_PALETTE[hashString(seed) % LETTER_PALETTE.length]!;
  return `linear-gradient(145deg, ${a}, ${b})`;
}

/** 文字图标显示的字符：中文取前 1–2 个字，英文取首字母 */
export function iconLetters(name: string, max = 1): string {
  const s = name.trim();
  if (!s) return '?';
  if (/^[一-龥]/.test(s)) return s.slice(0, max);
  return s.charAt(0).toUpperCase();
}

/** 判断颜色是否偏亮（用于决定前景色） */
export function isLightColor(hex: string): boolean {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  let h = m[1]!;
  if (h.length === 3)
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  const n = parseInt(h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 175;
}
