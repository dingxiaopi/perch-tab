/**
 * AIHOT 公开接口（https://aihot.news/agent），匿名只读，支持跨域。
 * 同一 IP 每小时最多 150 次，这里 15 分钟以上才更新一次，浏览器会自动带上压缩和 ETag。
 */
import { getLang, type Lang } from '@/i18n';
import { useFeed, useFeedChoice } from '@/lib/feed';

export const BOARDS = ['picks', 'hot', 'daily'] as const;
export type Board = (typeof BOARDS)[number];
export const CATEGORIES = [
  'ai-models',
  'ai-products',
  'industry',
  'paper',
  'tip',
  'opinion',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Story {
  title: string;
  /** AIHOT 上的页面，带中文或英文摘要 */
  url: string;
  original?: string;
  source: string;
  summary?: string;
  reason?: string;
  at?: number;
  category?: Category;
  /** 日报里的栏目名 */
  section?: string;
  /** 热点由几个来源共同报道 */
  sources?: number;
}
export interface Issue {
  stories: Story[];
  /** 日报日期 YYYY-MM-DD */
  date?: string;
}

const API = 'https://aihot.news/api/v1/';
const PATHS: Record<Board, string> = {
  picks: 'items?mode=selected&limit=50&lang=',
  hot: 'hot-topics?lang=',
  daily: 'dailies/latest?lang=',
};
const MINUTE = 60_000;
const TTL: Record<Board, number> = { picks: 15 * MINUTE, hot: 15 * MINUTE, daily: 60 * MINUTE };

export const boardUrl = (board: Board, lang: Lang) => API + PATHS[board] + lang;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null ? (v as Obj) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown, max: number) =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
const web = (v: unknown) => (typeof v === 'string' && /^https?:\/\//i.test(v) ? v : undefined);
const time = (v: unknown) => {
  const at = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(at) ? at : undefined;
};

/** 「X：Sam Altman (@sama)」→「X @sama」，「TechCrunch：AI（RSS）」→「TechCrunch：AI」 */
export function sourceLabel(name: string): string {
  const handle = /^X[：:].*\(@(\w+)[^)]*\)\s*$/.exec(name)?.[1];
  return handle ? 'X @' + handle : name.replace(/\s*[（(]RSS[）)]\s*$/i, '');
}

function readStory(raw: unknown, section?: string): Story[] {
  const x = obj(raw);
  const links = obj(x.links);
  const title = text(x.title, 300);
  const original = web(links.original);
  const url = web(links.story) ?? web(links.aihot) ?? original;
  if (!title || !url) return [];
  const category = CATEGORIES.find((c) => c === x.category);
  const sources = Number(x.sourceCount);
  return [
    {
      title,
      url,
      original,
      source: text(obj(x.source).name, 120) ?? '',
      summary: text(x.summary, 1000),
      reason: text(x.reason, 500),
      at: time(x.publishedAt) ?? time(x.latestAt) ?? time(x.discoveredAt),
      ...(category && { category }),
      ...(section && { section }),
      ...(sources > 1 && { sources }),
    },
  ];
}

export function parseBoard(board: Board, raw: unknown, flashes: string): Issue {
  const data = obj(raw);
  const report = obj(data.report);
  const found =
    board === 'daily'
      ? [
          ...list(report.sections).flatMap((s) =>
            list(obj(s).items).flatMap((x) => readStory(x, text(obj(s).label, 60))),
          ),
          ...list(report.flashes).flatMap((x) => readStory(x, flashes)),
        ]
      : list(data.items).flatMap((x) => readStory(x));
  const stories = [...new Map(found.map((x) => [x.url, x])).values()].slice(0, 100);
  if (!stories.length) throw new Error('Empty AI news');
  const date = board === 'daily' ? text(report.date, 10) : undefined;
  return { stories, ...(date && /^\d{4}-\d{2}-\d{2}$/.test(date) && { date }) };
}

export const useBoard = (id: string) => useFeedChoice(id, BOARDS);

export function useNews(board: Board) {
  const lang = getLang();
  return useFeed(
    `lifetab:ai-news:${board}:${lang}`,
    async (signal) => {
      const res = await fetch(boardUrl(board, lang), {
        signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (!res.ok) throw new Error(String(res.status));
      return parseBoard(board, await res.json(), lang === 'zh' ? '快讯' : 'In brief');
    },
    TTL[board],
  );
}
