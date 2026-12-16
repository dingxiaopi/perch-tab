/** 搜索引擎与联想词。 */
import { isExtension } from './utils';
import { t } from '@/i18n';

export interface SearchEngine {
  id: string;
  name: string;
  /** `%s` 为关键词占位 */
  url: string;
  /** simple-icons slug，用于引擎图标 */
  slug?: string;
  color: string;
  custom?: boolean;
  /** 快捷前缀：在搜索框输入「关键字 + 空格」即切换到该引擎 */
  keys?: string[];
}

export const BUILTIN_ENGINES: SearchEngine[] = [
  {
    id: 'bing',
    keys: ['by', 'bing'],
    get name() {
      return t('engine.bing');
    },
    url: 'https://www.bing.com/search?q=%s',
    slug: 'microsoftbing',
    color: '#0c8484',
  },
  {
    id: 'baidu',
    keys: ['bd'],
    get name() {
      return t('engine.baidu');
    },
    url: 'https://www.baidu.com/s?wd=%s',
    slug: 'baidu',
    color: '#2932e1',
  },
  {
    id: 'google',
    keys: ['gg', 'gl'],
    name: 'Google',
    url: 'https://www.google.com/search?q=%s',
    slug: 'google',
    color: '#4285f4',
  },
  {
    id: 'ddg',
    keys: ['ddg'],
    name: 'DuckDuckGo',
    url: 'https://duckduckgo.com/?q=%s',
    slug: 'duckduckgo',
    color: '#de5833',
  },
  {
    id: 'perplexity',
    keys: ['pp', 'px'],
    name: 'Perplexity',
    url: 'https://www.perplexity.ai/search?q=%s',
    slug: 'perplexity',
    color: '#1f1f1f',
  },
  {
    id: 'github',
    keys: ['gh'],
    name: 'GitHub',
    url: 'https://github.com/search?q=%s',
    slug: 'github',
    color: '#24292f',
  },
  {
    id: 'bilibili',
    keys: ['bl', 'bili'],
    get name() {
      return t('engine.bilibili');
    },
    url: 'https://search.bilibili.com/all?keyword=%s',
    slug: 'bilibili',
    color: '#fb7299',
  },
  {
    id: 'zhihu',
    keys: ['zh'],
    get name() {
      return t('engine.zhihu');
    },
    url: 'https://www.zhihu.com/search?q=%s',
    slug: 'zhihu',
    color: '#0084ff',
  },
  {
    id: 'xhs',
    keys: ['xhs'],
    get name() {
      return t('engine.xhs');
    },
    url: 'https://www.xiaohongshu.com/search_result?keyword=%s',
    slug: 'xiaohongshu',
    color: '#ff2442',
  },
  {
    id: 'douban',
    keys: ['db'],
    get name() {
      return t('engine.douban');
    },
    url: 'https://www.douban.com/search?q=%s',
    slug: 'douban',
    color: '#2d9678',
  },
  {
    id: 'youtube',
    keys: ['yt'],
    name: 'YouTube',
    url: 'https://www.youtube.com/results?search_query=%s',
    slug: 'youtube',
    color: '#ff0000',
  },
  {
    id: 'translate',
    keys: ['fy', 'tr'],
    get name() {
      return t('engine.translate');
    },
    url: 'https://www.bing.com/translator?text=%s',
    slug: 'microsofttranslator',
    color: '#2b579a',
  },
];

/** 识别「关键字 + 空格」前缀，返回对应引擎 */
export function engineFromPrefix(
  input: string,
  engines: SearchEngine[],
): { engine: SearchEngine; rest: string } | null {
  const m = /^(\S{1,12}) ([\s\S]*)$/.exec(input);
  if (!m) return null;
  const key = m[1]!.toLowerCase();
  const engine = engines.find((e) => e.keys?.includes(key));
  return engine ? { engine, rest: m[2]! } : null;
}

export function buildSearchUrl(engine: SearchEngine, query: string): string {
  const q = encodeURIComponent(query.trim());
  return engine.url.includes('%s') ? engine.url.replaceAll('%s', q) : engine.url + q;
}

let jsonpSeq = 0;

/** JSONP 请求（网页预览模式下绕过 CORS） */
function jsonp<T>(url: string, cbParam: string, timeout = 3000): Promise<T> {
  return new Promise((resolve, reject) => {
    const name = `__lt_jsonp_${Date.now()}_${jsonpSeq++}`;
    const script = document.createElement('script');
    const w = window as unknown as Record<string, unknown>;
    const cleanup = () => {
      delete w[name];
      script.remove();
      clearTimeout(timer);
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('timeout'));
    }, timeout);
    w[name] = (data: T) => {
      cleanup();
      resolve(data);
    };
    script.onerror = () => {
      cleanup();
      reject(new Error('jsonp error'));
    };
    script.src = `${url}${url.includes('?') ? '&' : '?'}${cbParam}=${name}`;
    document.head.appendChild(script);
  });
}

/**
 * 获取联想词。
 * - 插件环境：fetch 必应 OpenSearch 接口（有 host 权限，无跨域问题，UTF-8）。
 * - 网页环境：JSONP 百度联想（不受 CORS 限制）。
 */
export async function fetchSuggestions(query: string, signal?: AbortSignal): Promise<string[]> {
  const q = query.trim();
  if (!q) return [];
  if (isExtension) {
    // 必应优先；网络不可达时回退百度（百度可能返回 GBK，按响应头解码）
    try {
      const res = await fetch(`https://api.bing.com/osjson.aspx?query=${encodeURIComponent(q)}`, {
        signal: AbortSignal.any([
          signal ?? new AbortController().signal,
          AbortSignal.timeout(2500),
        ]),
      });
      const data = (await res.json()) as [string, string[]];
      return (data[1] ?? []).slice(0, 8);
    } catch (e) {
      if (signal?.aborted) throw e;
    }
    const res = await fetch(
      `https://suggestion.baidu.com/su?wd=${encodeURIComponent(q)}&ie=utf-8&action=opensearch`,
      { signal },
    );
    const charset = /charset=([\w-]+)/i.exec(res.headers.get('content-type') ?? '')?.[1] ?? 'utf-8';
    const text = new TextDecoder(charset).decode(await res.arrayBuffer());
    const data = JSON.parse(text) as [string, string[]];
    return (data[1] ?? []).slice(0, 8);
  }
  const data = await jsonp<{ s?: string[] }>(
    `https://suggestion.baidu.com/su?wd=${encodeURIComponent(q)}&ie=utf-8&p=3`,
    'cb',
  );
  if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
  return (data.s ?? []).slice(0, 8);
}
