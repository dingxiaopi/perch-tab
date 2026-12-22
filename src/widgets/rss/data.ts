import { useMemo } from 'react';
import { dataUrl } from '@/lib/customData';
import { useFeed } from '@/lib/feed';
import { readStale, writeCache } from '@/lib/hooks';
import { allowSite } from '@/lib/siteAccess';
import { hashString } from '@/lib/utils';
import { defineConfig } from '../define';
import { decodeFeed, findFeed, parseFeed, sortItems, type Feed, type FeedItem } from './parse';

export interface Source {
  url: string;
  title: string;
}
export interface RssConfig {
  sources: Source[];
}

export const MAX_SOURCES = 20;
const MAX_BYTES = 5_000_000;
const TTL = 30 * 60_000;

function readSource(raw: unknown): Source[] {
  const x = raw as Partial<Source> | null;
  const url = typeof x?.url === 'string' ? dataUrl(x.url) : null;
  if (!url) return [];
  const title = typeof x!.title === 'string' ? x!.title.trim().slice(0, 80) : '';
  return [{ url, title: title || new URL(url).hostname }];
}

/** 有些订阅地址带私人令牌，不参与浏览器同步 */
export const rssConfig = defineConfig<RssConfig>({
  kind: 'rss',
  scope: 'instance',
  initial: () => ({ sources: [] }),
  read: (raw) => {
    const sources = (raw as Partial<RssConfig> | null)?.sources;
    if (!Array.isArray(sources)) return null;
    const unique = new Map(sources.flatMap(readSource).map((x) => [x.url, x]));
    return { sources: [...unique.values()].slice(0, MAX_SOURCES) };
  },
});

/** 补全协议；http 一律换成 https */
export function feedUrl(input: string): string | null {
  const text = input.trim().replace(/^(?:feed:(?:\/\/)?(?=https?:)|feed:\/\/)/i, '');
  if (!text) return null;
  const url = /^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : 'https://' + text;
  return dataUrl(url.replace(/^http:/i, 'https:'));
}

async function download(url: string, signal: AbortSignal): Promise<{ text: string; url: string }> {
  const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) throw new Error('feed too large');
  return {
    text: decodeFeed(bytes, res.headers.get('content-type') ?? ''),
    url: res.url || url,
  };
}

interface Cache {
  /** 来源地址 → 文章 */
  items: Record<string, FeedItem[]>;
  /** 最近一次没有更新成功的来源 */
  failed: string[];
}
const cacheKey = (sources: Source[]) =>
  'lifetab:rss:' + hashString(JSON.stringify(sources.map((x) => x.url).sort()));

export type LoadResult =
  | { type: 'invalid' | 'denied' | 'notFeed' | 'error' }
  | { type: 'found'; url: string }
  | { type: 'ok'; source: Source; items: FeedItem[] };

/** 必须在点击事件里调用：扩展版需要为这个网站申请一次访问权限 */
export async function loadSource(input: string): Promise<LoadResult> {
  const url = feedUrl(input);
  if (!url) return { type: 'invalid' };
  if (!(await allowSite(url))) return { type: 'denied' };
  try {
    const signal = AbortSignal.timeout(15_000);
    const page = await download(url, signal);
    const feed = parseFeed(page.text, page.url);
    if (feed) return ok(url, feed);
    const found = findFeed(page.text, page.url);
    if (!found) return { type: 'notFeed' };
    // 订阅地址在别的域名时要另外授权，交给用户再点一次
    if (new URL(found).hostname !== new URL(url).hostname) return { type: 'found', url: found };
    const next = await download(found, signal);
    const parsed = parseFeed(next.text, next.url);
    return parsed ? ok(found, parsed) : { type: 'notFeed' };
  } catch {
    return { type: 'error' };
  }
}
const ok = (url: string, feed: Feed): LoadResult => ({
  type: 'ok',
  source: { url, title: feed.title.slice(0, 80) },
  items: feed.items,
});

/** 增减来源前先备好新缓存，其余来源不用重新下载，卡片也不会闪空 */
export function primeSources(prev: Source[], next: Source[], added: Cache['items'] = {}) {
  const old = readStale<Cache>(cacheKey(prev));
  const items = { ...old?.items, ...added };
  if (!next.length || !next.every((x) => items[x.url])) return;
  writeCache<Cache>(cacheKey(next), {
    items: Object.fromEntries(next.map((x) => [x.url, items[x.url]!])),
    failed: (old?.failed ?? []).filter((url) => !added[url] && next.some((x) => x.url === url)),
  });
}
export const cachedItems = (sources: Source[], url: string) =>
  readStale<Cache>(cacheKey(sources))?.items[url];

export interface Article extends FeedItem {
  source: string;
}

/** 合并所有来源，新的在前。单个来源失败时保留它上次的文章 */
export function useArticles(sources: Source[]) {
  const key = cacheKey(sources);
  const feed = useFeed<Cache>(
    key,
    async (signal) => {
      const old = readStale<Cache>(key)?.items ?? {};
      const failed: string[] = [];
      const items = await Promise.all(
        sources.map(async ({ url }) => {
          try {
            const page = await download(url, signal);
            const parsed = parseFeed(page.text, page.url);
            if (!parsed) throw new Error('not a feed');
            return [url, parsed.items] as const;
          } catch {
            failed.push(url);
            return [url, old[url] ?? []] as const;
          }
        }),
      );
      if (failed.length === sources.length) throw new Error('all feeds failed');
      return { items: Object.fromEntries(items), failed };
    },
    TTL,
  );
  const articles = useMemo(() => {
    const seen = new Set<string>();
    const all = sources.flatMap(({ url, title }) =>
      (feed.data?.items[url] ?? []).map((x): Article => ({ ...x, source: title })),
    );
    return sortItems(all).filter((x) => !seen.has(x.url) && seen.add(x.url));
  }, [sources, feed.data]);
  const failed = feed.error ? sources.map((x) => x.url) : (feed.data?.failed ?? []);
  return { articles, failed, loading: feed.loading, ready: !!feed.data, reload: feed.reload };
}
