/**
 * 插件优先使用各站公开接口（参考 DailyHotApi，MIT，© imsyy）。
 * 网页版通过 UAPI 读取不支持跨域的中文榜单。用户配置的实例始终优先。
 */
import { getLang } from '@/i18n';
import { useFeed } from './feed';
import { hashString, isExtension } from './utils';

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
  /** 插件直连或开放跨域的接口，未提供时使用 UAPI */
  direct?: (signal: AbortSignal) => Promise<HotItem[]>;
}

const json = async <T>(url: string, signal: AbortSignal): Promise<T> => {
  const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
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
    name: { zh: '微博', en: 'Weibo' },
    color: '#ff8200',
    // 需要 Referer: weibo.com，由插件的 declarativeNetRequest 规则补上（public/rules.json）
    direct: async (signal) => {
      const d = await json<{
        data?: { realtime?: Array<{ word?: string; num?: number; is_ad?: number }> };
      }>('https://weibo.com/ajax/side/hotSearch', signal);
      return (d.data?.realtime ?? [])
        .filter((v) => v.word && !v.is_ad)
        .map((v) => ({
          title: v.word!,
          url: `https://s.weibo.com/weibo?q=${encodeURIComponent(`#${v.word}#`)}`,
          hot: v.num,
        }));
    },
  },
  {
    id: 'zhihu',
    name: { zh: '知乎', en: 'Zhihu' },
    color: '#0084ff',
    direct: async (signal) => {
      const d = await json<{
        data: Array<{ target: { title: string; url: string }; detail_text?: string }>;
      }>('https://api.zhihu.com/topstory/hot-lists/total?limit=50', signal);
      return d.data.map((v) => ({
        title: v.target.title,
        url: `https://www.zhihu.com/question/${v.target.url.split('/').pop()}`,
        // 「477 万热度」
        hot: (num(v.detail_text?.split(' ')[0]) ?? 0) * 10000 || undefined,
      }));
    },
  },
  {
    id: 'baidu',
    name: { zh: '百度', en: 'Baidu' },
    color: '#2932e1',
    direct: async (signal) => {
      const res = await fetch('https://top.baidu.com/board?tab=realtime', {
        signal,
        credentials: 'omit',
      });
      const html = await res.text();
      // 页面里内嵌的数据：<!--s-data:{...}-->
      const m = /<!--s-data:(.*?)-->/s.exec(html);
      if (!m) throw new Error('baidu: no data');
      const d = JSON.parse(m[1]!) as {
        data: {
          cards: Array<{
            content: Array<{ word?: string; query?: string; rawUrl?: string; hotScore?: string }>;
          }>;
        };
      };
      return (d.data.cards[0]?.content ?? []).map((v) => ({
        title: v.word || v.query || '',
        url: v.rawUrl || `https://www.baidu.com/s?wd=${encodeURIComponent(v.query ?? '')}`,
        hot: num(v.hotScore),
      }));
    },
  },
  {
    id: 'toutiao',
    name: { zh: '今日头条', en: 'Toutiao' },
    color: '#f04142',
    direct: async (signal) => {
      const d = await json<{
        data: Array<{
          Title: string;
          ClusterIdStr?: string;
          ClusterId?: number;
          HotValue?: string;
        }>;
      }>('https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc', signal);
      return d.data.map((v) => ({
        title: v.Title,
        url: `https://www.toutiao.com/trending/${v.ClusterIdStr ?? v.ClusterId}/`,
        hot: num(v.HotValue),
      }));
    },
  },
  {
    id: 'thepaper',
    name: { zh: '澎湃新闻', en: 'The Paper' },
    color: '#1d3a7c',
    direct: async (signal) => {
      const d = await json<{
        data: { hotNews: Array<{ contId: string; name: string; praiseTimes?: string }> };
      }>('https://cache.thepaper.cn/contentapi/wwwIndex/rightSidebar', signal);
      return d.data.hotNews.map((v) => ({
        title: v.name,
        url: `https://www.thepaper.cn/newsDetail_forward_${v.contId}`,
        hot: num(v.praiseTimes),
      }));
    },
  },
  {
    id: 'juejin',
    name: { zh: '掘金', en: 'Juejin' },
    color: '#1e80ff',
    direct: async (signal) => {
      const d = await json<{
        data: Array<{
          content: { content_id: string; title: string };
          content_counter?: { hot_rank?: string | number };
        }>;
      }>(
        'https://api.juejin.cn/content_api/v1/content/article_rank?category_id=1&type=hot',
        signal,
      );
      return d.data.map((v) => ({
        title: v.content.title,
        url: `https://juejin.cn/post/${v.content.content_id}`,
        hot: num(v.content_counter?.hot_rank),
      }));
    },
  },
  {
    id: 'sspai',
    name: { zh: '少数派', en: 'sspai' },
    color: '#d71a1b',
    direct: async (signal) => {
      const d = await json<{ data: Array<{ id: number; title: string; like_count?: number }> }>(
        `https://sspai.com/api/v1/article/tag/page/get?limit=40&tag=${encodeURIComponent('热门文章')}`,
        signal,
      );
      return d.data.map((v) => ({
        title: v.title,
        url: `https://sspai.com/post/${v.id}`,
        hot: v.like_count,
      }));
    },
  },
  {
    id: 'bilibili',
    name: { zh: '哔哩哔哩', en: 'Bilibili' },
    color: '#fb7299',
  },
  { id: 'douyin', name: { zh: '抖音', en: 'Douyin' }, color: '#141821' },
  { id: 'v2ex', name: { zh: 'V2EX', en: 'V2EX' }, color: '#6383a4' },
  {
    id: 'hackernews',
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
    name: { zh: 'GitHub 新星', en: 'GitHub rising' },
    color: '#24292f',
    // 近 7 天创建、星标最多的仓库（GitHub API 支持 CORS）
    direct: async (signal) => {
      const since = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
      const d = await json<{
        items: Array<{ full_name: string; html_url: string; stargazers_count: number }>;
      }>(
        `https://api.github.com/search/repositories?q=created:>${since}&sort=stars&order=desc&per_page=30`,
        signal,
      );
      return d.items.map((v) => ({ title: v.full_name, url: v.html_url, hot: v.stargazers_count }));
    },
  },
];

/** 网页版也能直连的源（对方接口支持 CORS） */
const CORS_OK = new Set(['hackernews', 'github']);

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
    const match = /^(?:热度[:：]\s*)?([\d.]+)(万|亿)?(?:播放|热度)?$/.exec(value);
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
  const d = await json<{ data?: Array<{ title?: string; url?: string; hot?: number | string }> }>(
    `${base.replace(/\/+$/, '')}/${id}`,
    signal,
  );
  return (d.data ?? [])
    .filter((v) => v.title && v.url)
    .map((v) => ({ title: v.title!, url: v.url!, hot: num(v.hot) }));
}

export function useHotList(id: string, api: string) {
  const source = hotSource(id);
  const direct = (isExtension || CORS_OK.has(id)) && source?.direct;
  const provider = api ? 'custom-' + hashString(api) : direct ? 'direct' : 'uapi';
  const result = useFeed('lifetab:hot:' + provider + ':' + id, async (signal) => {
    if (!source) throw new Error('Unknown board');
    const list = api
      ? await viaApi(api, id, signal)
      : direct
        ? await direct(signal)
        : parseBoard(
            await json<Board>('https://uapis.cn/api/v1/misc/hotboard?type=' + id, signal),
            id,
          );
    const clean = list
      .filter((x) => typeof x.title === 'string' && x.title.trim() && /^https?:\/\//i.test(x.url))
      .slice(0, 50);
    if (!clean.length) throw new Error('Empty board');
    return clean;
  });
  return { ...result, items: result.data };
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
