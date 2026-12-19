/**
 * 「自定义数据」组件：从用户填写的 JSON 地址里取一个字段显示。
 * 只读取数据、按纯文本显示，不执行任何外来代码。地址里可能有令牌，只存本机。
 */
import { locale } from '@/i18n';
import { useFeed } from './feed';
import { writeCache } from './hooks';
import { hashString, isExtension } from './utils';

export interface CustomConfig {
  url: string;
  /** 从根到目标字段的键；数组下标也写成字符串 */
  path: string[];
  title?: string;
  unit?: string;
}

export interface CustomRow {
  text: string;
  url?: string;
}
export type CustomValue = { value: string | number } | { rows: CustomRow[] };

export interface JsonField {
  path: string[];
  /** 列表的项数；单个值没有 */
  count?: number;
  sample: string;
}

const MAX_BYTES = 2_000_000;
const MAX_ROWS = 30;
const MAX_FIELDS = 300;

/** 只接受 https，且不能把账号密码写在地址里 */
export function dataUrl(input: string): string | null {
  try {
    const url = new URL(input.trim());
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function readCustomConfig(raw: unknown): CustomConfig | null {
  const c = raw as Partial<CustomConfig> | null;
  if (!c || typeof c.url !== 'string' || !Array.isArray(c.path)) return null;
  const url = dataUrl(c.url);
  if (!url || !c.path.every((k) => typeof k === 'string')) return null;
  return {
    url,
    path: c.path,
    title: typeof c.title === 'string' ? c.title.slice(0, 40) : undefined,
    unit: typeof c.unit === 'string' ? c.unit.slice(0, 12) : undefined,
  };
}

const isScalar = (v: unknown): v is string | number | boolean =>
  typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';

const TEXT_KEYS = ['title', 'name', 'text', 'label', 'full_name', 'message', 'content'];
const URL_KEYS = ['url', 'link', 'html_url', 'href'];

function rowOf(v: unknown): CustomRow | null {
  if (isScalar(v)) return { text: String(v) };
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const key =
    TEXT_KEYS.find((k) => isScalar(o[k]) && o[k] !== '') ??
    Object.keys(o).find((k) => typeof o[k] === 'string' && o[k] !== '');
  if (!key) return null;
  const link = URL_KEYS.map((k) => o[k]).find(
    (x): x is string => typeof x === 'string' && /^https?:\/\//i.test(x),
  );
  return { text: String(o[key]), url: link };
}

/** 取出字段；字段不存在、为空或是对象时返回 null */
export function pickValue(data: unknown, path: string[]): CustomValue | null {
  let v = data;
  for (const key of path) {
    if (!v || typeof v !== 'object' || !Object.hasOwn(v, key)) return null;
    v = (v as Record<string, unknown>)[key];
  }
  if (Array.isArray(v)) {
    const rows = v
      .slice(0, MAX_ROWS)
      .map(rowOf)
      .filter((x): x is CustomRow => x !== null);
    return rows.length ? { rows } : null;
  }
  if (typeof v === 'number') return { value: v };
  return isScalar(v) && v !== '' ? { value: String(v).slice(0, 500) } : null;
}

/** 列出可以显示的字段，供点选 */
export function listFields(data: unknown): JsonField[] {
  const out: JsonField[] = [];
  const walk = (v: unknown, path: string[]) => {
    if (out.length >= MAX_FIELDS || path.length > 8) return;
    const picked = v && typeof v === 'object' && !Array.isArray(v) ? null : pickValue(v, []);
    if (picked)
      out.push(
        'rows' in picked
          ? { path, count: (v as unknown[]).length, sample: picked.rows[0]!.text.slice(0, 120) }
          : { path, sample: String(picked.value).slice(0, 120) },
      );
    if (Array.isArray(v)) v.slice(0, 10).forEach((x, i) => walk(x, [...path, String(i)]));
    else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v)) walk(x, [...path, k]);
  };
  walk(data, []);
  return out;
}

export const formatValue = (v: string | number) =>
  typeof v === 'number'
    ? v.toLocaleString(locale(), { maximumFractionDigits: Math.abs(v) < 1 ? 8 : 4 })
    : v;

export async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
  const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new Error('response too large');
  return JSON.parse(text);
}

/** 扩展版需要为这个网站申请访问权限，必须在点击事件里调用 */
export async function allowSite(url: string): Promise<boolean> {
  if (!isExtension) return true;
  return chrome.permissions.request({ origins: [new URL(url).origin + '/*'] });
}

const cacheKey = (c: CustomConfig) =>
  'lifetab:custom:' + hashString(JSON.stringify([c.url, c.path]));

export const primeCustom = (c: CustomConfig, value: CustomValue) => writeCache(cacheKey(c), value);

/** 缓存里只留要显示的那个字段，不保存整份响应 */
export const useCustomData = (c: CustomConfig) =>
  useFeed<CustomValue>(cacheKey(c), async (signal) => {
    const value = pickValue(await fetchJson(c.url, signal), c.path);
    if (!value) throw new Error('field not found');
    return value;
  });
