/** 中文榜单默认读取 UAPI，Hacker News 和 GitHub 直连。自选 DailyHotApi 实例优先。 */
import { chartsOrigin, fetchSource, useNeedsAccess } from './siteAccess';
import { getLang } from '@/i18n';
import { useFeed } from './feed';
import { parseRepositories, repositoryQuery } from './trending';
import { hashString } from './utils';

export interface HotItem {
  title: string;
  url: string;
  /** 热度值（不同站点量纲不同，只用于展示） */
  hot?: number;
}

export interface HotSource {
  /** 与 DailyHotApi 的路由名一致 */
  id: string;
  name: { zh: string; en: string };
  color: string;
  /** 平台自己的榜单页，未连接或加载失败时使用 */
  url: string;
  /** 开放跨域的接口，未提供时使用 UAPI */
  direct?: (signal: AbortSignal) => Promise<HotItem[]>;
}

const json = async <T>(url: string, signal: AbortSignal, source?: string): Promise<T> => {
  const res = source
    ? await fetchSource(url, signal, source)
    : await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
};

const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : undefined;
};

export const HOT_SOURCES: HotSource[] = [
  {
    id: 'weibo',
    url: 'https://s.weibo.com/top/summary',
    name: { zh: '微博', en: 'Weibo' },
    color: '#ff8200',
  },
  {
    id: 'zhihu',
    url: 'https://www.zhihu.com/hot',
    name: { zh: '知乎', en: 'Zhihu' },
    color: '#0084ff',
  },
  {
    id: 'baidu',
    url: 'https://top.baidu.com/board?tab=realtime',
    name: { zh: '百度', en: 'Baidu' },
    color: '#2932e1',
  },
  {
    id: 'toutiao',
    url: 'https://www.toutiao.com/',
    name: { zh: '今日头条', en: 'Toutiao' },
    color: '#f04142',
  },
  {
    id: 'thepaper',
    url: 'https://www.thepaper.cn/',
    name: { zh: '澎湃新闻', en: 'The Paper' },
    color: '#1d3a7c',
  },
  {
    id: 'juejin',
    url: 'https://juejin.cn/hot/articles',
    name: { zh: '掘金', en: 'Juejin' },
    color: '#1e80ff',
  },
  {
    id: 'sspai',
    url: 'https://sspai.com/',
    name: { zh: '少数派', en: 'sspai' },
    color: '#d71a1b',
  },
  {
    id: 'bilibili',
    url: 'https://www.bilibili.com/v/popular/rank/all',
    name: { zh: '哔哩哔哩', en: 'Bilibili' },
    color: '#fb7299',
  },
  {
    id: 'douyin',
    url: 'https://www.douyin.com/hot',
    name: { zh: '抖音', en: 'Douyin' },
    color: '#141821',
  },
  {
    id: 'v2ex',
    url: 'https://www.v2ex.com/?tab=hot',
    name: { zh: 'V2EX', en: 'V2EX' },
    color: '#6383a4',
  },
  {
    id: 'hackernews',
    url: 'https://news.ycombinator.com/',
    name: { zh: 'Hacker News', en: 'Hacker News' },
    color: '#ff6600',
    // Algolia 的 HN 搜索接口：一次请求拿到首页，支持 CORS（网页版也能直连）
    direct: async (signal) => {
      const d = await json<{
        hits: Array<{ title: string; url?: string; objectID: string; points?: number }>;
      }>('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=40', signal);
      return d.hits.map((v) => ({
        title: v.title,
        url: v.url || `https://news.ycombinator.com/item?id=${v.objectID}`,
        hot: v.points,
      }));
    },
  },
  {
    id: 'github',
    url: 'https://github.com/trending',
    name: { zh: 'GitHub 新星', en: 'GitHub rising' },
    color: '#24292f',
    // 近 7 天创建、累计星标最多的仓库，与 GitHub 新星组件同一口径
    direct: async (signal) =>
      parseRepositories(
        await json(
          'https://api.github.com/search/repositories?' + repositoryQuery('weekly', Date.now()),
          signal,
        ),
      ).map((r) => ({
        title: r.full_name,
        url: 'https://github.com/' + r.full_name,
        hot: r.stars,
      })),
  },
];

export const hotSource = (id: string) => HOT_SOURCES.find((s) => s.id === id);
export const hotName = (s: HotSource) => (getLang() === 'zh' ? s.name.zh : s.name.en);

type Board = {
  type: string;
  list?: Array<{ title: string; url: string; hot_value?: string; extra?: { info?: string[] } }>;
};

export function parseBoard(d: Board, id: string): HotItem[] {
  if (d.type !== id) throw new Error('Board mismatch');
  return (d.list ?? []).map((v) => {
    const value = v.hot_value || v.extra?.info?.[0] || '';
    const match = /^(?:热度[:：]\s*)?([\d.]+)\s*(万|亿)?\s*(?:播放|热度)?$/.exec(value);
    return {
      title: v.title,
      url: v.url,
      hot: match
        ? Number(match[1]) * (match[2] === '万' ? 10000 : match[2] === '亿' ? 1e8 : 1)
        : undefined,
    };
  });
}

/** 通过 DailyHotApi 实例取数 */
async function viaApi(base: string, id: string, signal: AbortSignal): Promise<HotItem[]> {
  const d = await json<{ data?: Array<{ title: string; url: string; hot?: number | string }> }>(
    `${base.replace(/\/+$/, '')}/${id}`,
    signal,
    base,
  );
  return (d.data ?? []).map(({ title, url, hot }) => ({ title, url, hot: num(hot) }));
}

export function useHotList(id: string, api: string) {
  const source = hotSource(id);
  const direct = source?.direct;
  const host = api || (direct ? '' : chartsOrigin);
  const blocked = useNeedsAccess(host);
  const provider = api ? 'custom-' + hashString(api) : direct ? 'direct' : 'uapi';
  const result = useFeed('lifetab:hot:' + provider + ':' + id, async (signal) => {
    if (!source) throw new Error('Unknown board');
    const list = api
      ? await viaApi(api, id, signal)
      : direct
        ? await direct(signal)
        : parseBoard(
            await json<Board>(
              'https://uapis.cn/api/v1/misc/hotboard?type=' + id,
              signal,
              chartsOrigin,
            ),
            id,
          );
    const clean = list
      .filter((x) => typeof x.title === 'string' && x.title.trim() && /^https?:\/\//i.test(x.url))
      .slice(0, 50);
    if (!clean.length) throw new Error('Empty board');
    return clean;
  });
  return { ...result, items: result.data, connect: blocked ? host : '' };
}

/** 1234567 → 123.5万 / 1.2M */
export function fmtHot(n: number): string {
  if (getLang() === 'zh') {
    if (n >= 1e8) return `${(n / 1e8).toFixed(1)}亿`;
    if (n >= 1e4) return `${(n / 1e4).toFixed(n >= 1e6 ? 0 : 1)}万`;
    return String(Math.round(n));
  }
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}
