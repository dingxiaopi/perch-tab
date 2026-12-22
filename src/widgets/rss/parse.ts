/**
 * RSS 2.0 / RSS 1.0 / Atom 解析。只取标题、链接和时间，全部当纯文本处理。
 * 不用 DOMParser：很多订阅源不是合法 XML，严格解析会整份失败。
 */
import { decodeEntities, htmlToText } from '@/lib/htmlText';

export interface FeedItem {
  title: string;
  url: string;
  /** 发布时间（毫秒）。来源没写时没有 */
  at?: number;
}
export interface Feed {
  title: string;
  items: FeedItem[];
}

const MAX_ITEMS = 30;
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 替换成对标记之间的内容，没有结尾的保持原样。只扫一遍 */
function replaceBetween(text: string, open: string, close: string, fn: (inner: string) => string) {
  const [head, ...parts] = text.split(open);
  return parts.reduce((out, part) => {
    const end = part.indexOf(close);
    return out + (end < 0 ? open + part : fn(part.slice(0, end)) + part.slice(end + close.length));
  }, head!);
}

interface Tag {
  attrs: string;
  body: string;
}
/** 依次取出某个标签，名称必须完整匹配（media:title 不算 title） */
function tags(xml: string, name: string, limit = Infinity): Tag[] {
  const open = new RegExp(`<${name}(?=[\\s/>])([^>]*)>`, 'gi');
  const close = new RegExp(`</${name}\\s*>`, 'gi');
  const out: Tag[] = [];
  for (let m; out.length < limit && (m = open.exec(xml));) {
    if (m[1]!.endsWith('/')) {
      out.push({ attrs: m[1]!, body: '' });
      continue;
    }
    close.lastIndex = open.lastIndex;
    const end = close.exec(xml);
    if (!end) break;
    out.push({ attrs: m[1]!, body: xml.slice(open.lastIndex, end.index) });
    open.lastIndex = close.lastIndex;
  }
  return out;
}

const attr = (attrs: string, name: string) => {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(attrs);
  return m ? decodeEntities(m[1] ?? m[2]!) : undefined;
};

function titleOf(xml: string): string {
  const tag = tags(xml, 'title', 1)[0];
  if (!tag) return '';
  const type = attr(tag.attrs, 'type');
  // Atom 默认是纯文本；其余按 HTML 片段处理，多数 RSS 会在标题里放转义后的标签
  const text = type === 'text' || type === 'xhtml' ? tag.body : decodeEntities(tag.body);
  return htmlToText(text).replace(/\s+/g, ' ').slice(0, 300);
}

function webUrl(value: string | undefined, base: string): string | undefined {
  if (!value || !URL.canParse(value, base)) return;
  const url = new URL(value, base);
  return /^https?:$/.test(url.protocol) ? url.href : undefined;
}

function linkOf(xml: string, base: string): string | undefined {
  const links = tags(xml, 'link');
  const atom = links.filter((x) => attr(x.attrs, 'href'));
  const main = atom.find((x) => (attr(x.attrs, 'rel') ?? 'alternate') === 'alternate');
  const text = links.find((x) => x.body.trim());
  const guid = tags(xml, 'guid', 1)[0];
  return (
    webUrl(main && attr(main.attrs, 'href'), base) ??
    webUrl(text && decodeEntities(text.body).trim(), base) ??
    // 有些 RSS 只写 guid，它本身就是文章地址
    (guid && /^\s*https?:/i.test(guid.body)
      ? webUrl(decodeEntities(guid.body).trim(), base)
      : undefined)
  );
}

function dateOf(xml: string, now: number): number | undefined {
  for (const name of ['pubDate', 'published', 'dc:date', 'updated']) {
    const at = Date.parse(decodeEntities(tags(xml, name, 1)[0]?.body ?? '').trim());
    // 时区写错的来源会给出未来时间，不让它一直排在最前
    if (Number.isFinite(at)) return Math.min(at, now);
  }
}

/** 不是订阅源时返回 null */
export function parseFeed(source: string, base: string, now = Date.now()): Feed | null {
  const xml = replaceBetween(
    replaceBetween(source, '<![CDATA[', ']]>', escape),
    '<!--',
    '-->',
    () => '',
  );
  if (!/<(?:rss|feed|rdf:RDF)[\s>]/i.test(xml.slice(0, 5000))) return null;
  const entries = [...tags(xml, 'item', 200), ...tags(xml, 'entry', 200)];
  const first = xml.search(/<(?:item|entry)[\s>]/i);
  const seen = new Set<string>();
  const items = entries.flatMap(({ body }) => {
    const url = linkOf(body, base);
    if (!url || seen.has(url)) return [];
    seen.add(url);
    return [{ url, title: titleOf(body) || new URL(url).hostname, at: dateOf(body, now) }];
  });
  return {
    title: titleOf(first < 0 ? xml : xml.slice(0, first)) || new URL(base).hostname,
    items: sortItems(items).slice(0, MAX_ITEMS),
  };
}

/** 新的在前，没有时间的排在最后并保持原来的顺序 */
export const sortItems = <T extends FeedItem>(items: T[]) =>
  items.toSorted((a, b) => (b.at ?? 0) - (a.at ?? 0));

/** 从网页里找它声明的订阅地址 */
export function findFeed(html: string, base: string): string | undefined {
  for (const m of html.slice(0, 500_000).matchAll(/<link\s([^>]*)>/gi)) {
    if (!/^application\/(?:rss|atom)\+xml/i.test(attr(m[1]!, 'type') ?? '')) continue;
    if (!/\balternate\b/i.test(attr(m[1]!, 'rel') ?? '')) continue;
    const url = webUrl(attr(m[1]!, 'href'), base);
    if (url) return url.replace(/^http:/, 'https:');
  }
}

/** 按响应头或 XML 声明里的编码解码，不少中文网站仍用 GBK */
export function decodeFeed(bytes: ArrayBuffer, contentType = ''): string {
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 200));
  const label =
    /charset\s*=\s*"?([\w-]+)/i.exec(contentType)?.[1] ??
    /<\?xml[^>]*encoding\s*=\s*["']([\w-]+)/i.exec(head)?.[1] ??
    'utf-8';
  try {
    return new TextDecoder(label).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}
