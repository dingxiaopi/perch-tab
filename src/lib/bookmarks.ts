/**
 * 书签导入：解析浏览器导出的书签 HTML（Netscape Bookmark File 格式），
 * 或插件环境下的 chrome.bookmarks 树，统一成 BmFolder 结构。
 */
import { uid } from './utils';
import { normalizeUrl, urlKey } from './url';
import type { DesktopItem, FolderItem, SiteItem } from '@/store/types';
import { t } from '@/i18n';

export interface BmLink {
  name: string;
  url: string;
}
export interface BmFolder {
  name: string;
  links: BmLink[];
  folders: BmFolder[];
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decode(s: string): string {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1));
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .trim();
}

/** 解析书签 HTML。用正则分词而非 DOMParser，书签文件常常不是合法 HTML。 */
export function parseBookmarkHtml(html: string): BmFolder {
  const root: BmFolder = { name: t('defaults.bookmarks'), links: [], folders: [] };
  const stack: BmFolder[] = [root];
  let pending: BmFolder | null = null;
  const re =
    /<DT>\s*<H3[^>]*>([\s\S]*?)<\/H3>|<DT>\s*<A\s([^>]*)>([\s\S]*?)<\/A>|<DL\b[^>]*>|<\/DL>/gi;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const top = stack[stack.length - 1]!;
    if (m[1] !== undefined) {
      pending = { name: decode(m[1]) || t('defaults.untitled'), links: [], folders: [] };
      top.folders.push(pending);
    } else if (m[2] !== undefined) {
      const href = /HREF\s*=\s*"([^"]*)"/i.exec(m[2])?.[1];
      if (href) top.links.push({ name: decode(m[3] ?? ''), url: decode(href) });
    } else if (m[0][1] === '/') {
      if (stack.length > 1) stack.pop();
    } else {
      // <DL>：进入刚声明的文件夹；最外层的 <DL> 属于根
      stack.push(pending ?? top);
      pending = null;
    }
  }
  return root;
}

interface ChromeNode {
  title: string;
  url?: string;
  children?: ChromeNode[];
}

export function fromChromeTree(nodes: ChromeNode[]): BmFolder {
  const convert = (n: ChromeNode, name = n.title): BmFolder => ({
    name: name || t('defaults.untitled'),
    links: (n.children ?? []).filter((c) => c.url).map((c) => ({ name: c.title, url: c.url! })),
    folders: (n.children ?? []).filter((c) => !c.url).map((c) => convert(c)),
  });
  // getTree() 返回一个无名根，下面是「书签栏 / 其他书签 / 移动设备书签」
  const realRoot =
    nodes.length === 1 && !nodes[0]!.title ? nodes[0]! : { title: '', children: nodes };
  return convert(realRoot, t('defaults.bookmarks'));
}

export interface FlatFolder {
  /** 稳定 key：在树中的路径 */
  key: string;
  /** 展示用路径，如「书签栏 / 开发」 */
  path: string;
  name: string;
  depth: number;
  links: BmLink[];
}

/** 展平成「每个文件夹 + 它直属的链接」，跳过空文件夹 */
export function flattenFolders(root: BmFolder): FlatFolder[] {
  const out: FlatFolder[] = [];
  const walk = (f: BmFolder, path: string[], key: string, depth: number) => {
    const links = f.links.filter((l) => normalizeUrl(l.url)?.startsWith('http'));
    if (links.length)
      out.push({ key, path: path.join(' / ') || f.name, name: f.name, depth, links });
    f.folders.forEach((c, i) => walk(c, [...path, c.name], `${key}.${i}`, depth + 1));
  };
  walk(root, [], 'r', 0);
  return out;
}

/**
 * 把选中的书签文件夹转换成桌面条目：
 * 第一个（最顶层）文件夹的链接直接成为图标，其余文件夹各自成为一个图标文件夹。
 * 已存在于桌面的网址会跳过。
 */
export function bookmarksToItems(
  folders: FlatFolder[],
  existingUrls: Set<string>,
): { items: DesktopItem[]; added: number; skipped: number } {
  const seen = new Set([...existingUrls].map(urlKey));
  let added = 0;
  let skipped = 0;
  const toSites = (links: BmLink[]): SiteItem[] => {
    const sites: SiteItem[] = [];
    for (const l of links) {
      const url = normalizeUrl(l.url);
      if (!url || !url.startsWith('http')) continue;
      const key = urlKey(url);
      if (seen.has(key)) {
        skipped++;
        continue;
      }
      seen.add(key);
      added++;
      sites.push({
        id: uid('s'),
        type: 'site',
        name: l.name.trim().slice(0, 40) || new URL(url).hostname.replace(/^www\./, ''),
        url,
        icon: { mode: 'auto' },
      });
    }
    return sites;
  };

  const items: DesktopItem[] = [];
  const minDepth = Math.min(...folders.map((f) => f.depth));
  folders.forEach((f, i) => {
    const sites = toSites(f.links);
    if (!sites.length) return;
    if (i === 0 && f.depth === minDepth) {
      items.push(...sites);
    } else if (sites.length === 1) {
      items.push(sites[0]!);
    } else {
      const folder: FolderItem = {
        id: uid('f'),
        type: 'folder',
        name: f.name.slice(0, 20),
        size: '1x1',
        children: sites,
      };
      items.push(folder);
    }
  });
  return { items, added, skipped };
}
