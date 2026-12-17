/**
 * 从其他新标签页迁移：解析 Infinity、iTab、WeTab 的备份文件，统一成「分组 → 网站 / 文件夹」。
 *
 * 三款产品都没有公开的格式文档，结构依据开源项目里的解析代码和公开样例整理（见 PR 说明）：
 * - Infinity（.infinity）：`{ version: 'v2', data: { site: { sites: [[...第 1 页], ...] } } }`，
 *   条目 `{ name, target, bgType, bgColor, bgText, bgImage }`；文件夹 `type: 'folder'` 或
 *   `id: 'folderId-…'`，带 `children`。
 * - iTab（.itabdata）：`{ navConfig: [{ name, icon, children }] }`，条目
 *   `{ type: 'icon' | 'text' | 'component' | 'folder', name, url, iconText, backgroundColor }`。
 * - WeTab（导出的 .data/.json）：`{ data: { 'store-icon': { icons: [{ name, children }] } } }`，
 *   条目同 Infinity 的 bg* 字段；文件夹 `type: 'folder-icon'`，小组件带 `widgetName`。
 *
 * 只解析、不落盘；去重、校验和撤销在 {@link migrationToGroups} 与 store 里完成。
 * 对方的图片图标指向它们自己的 CDN，不沿用，交给栖点按域名自动取图标；文字/颜色图标保留。
 */
import { urlKey, normalizeUrl } from './url';
import { uid } from './utils';
import type { DesktopItem, FolderItem, Group, SiteIcon, SiteItem } from '@/store/types';
import { t } from '@/i18n';

export type MigrationSource = 'infinity' | 'itab' | 'wetab';

export interface MigSite {
  type: 'site';
  name: string;
  url: string;
  icon: SiteIcon;
}
export interface MigFolder {
  type: 'folder';
  name: string;
  children: MigSite[];
}
export type MigEntry = MigSite | MigFolder;

export interface MigGroup {
  /** 在文件里的位置，作为预览勾选的稳定 key */
  key: string;
  name: string;
  /** 栖点分组图标名（GROUP_ICON_MAP 的键） */
  icon: string;
  entries: MigEntry[];
}

export interface Migration {
  source: MigrationSource;
  groups: MigGroup[];
  /** 无法迁移的条目：小组件、内置页、非网页协议、缺少网址等 */
  unsupported: number;
}

export const MIGRATION_SOURCES: Record<MigrationSource, string> = {
  infinity: 'Infinity',
  itab: 'iTab',
  wetab: 'WeTab',
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** 只接受明确的颜色值，避免把任意字符串写进 style */
function color(v: unknown): string | undefined {
  const s = str(v);
  return /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s) ||
    /^(?:rgba?|hsla?)\(\s*[\d.%\s,/+-]+\)$/i.test(s)
    ? s
    : undefined;
}

function textIcon(text: unknown, bg: unknown): SiteIcon {
  const icon: SiteIcon = { mode: 'text' };
  const label = [...str(text)].slice(0, 4).join('');
  if (label) icon.text = label;
  const c = color(bg);
  if (c) icon.bg = c;
  return icon;
}

/** 只迁移 http(s) 网址：javascript:/data:/chrome:// 以及对方的内置页（itab://、infinity://）一律跳过 */
function webUrl(v: unknown): string | null {
  const url = normalizeUrl(str(v));
  return url && /^https?:\/\//i.test(url) ? url : null;
}

interface Reader {
  /** 是文件夹就返回子条目 */
  children: (n: Obj) => unknown[] | null;
  site: (n: Obj) => MigSite | null;
}

function readEntries(nodes: unknown, r: Reader, stats: { unsupported: number }): MigEntry[] {
  const out: MigEntry[] = [];
  // 栖点的文件夹只能装网站：更深层的文件夹摊平进外层文件夹
  const collect = (list: unknown[], into: MigSite[]) => {
    for (const n of list) {
      if (!isObj(n)) continue;
      const kids = r.children(n);
      if (kids) collect(kids, into);
      else {
        const site = r.site(n);
        if (site) into.push(site);
        else stats.unsupported++;
      }
    }
  };
  for (const n of Array.isArray(nodes) ? nodes : []) {
    if (!isObj(n)) continue;
    const kids = r.children(n);
    if (kids) {
      const children: MigSite[] = [];
      collect(kids, children);
      if (children.length)
        out.push({ type: 'folder', name: str(n.name) || t('common.folder'), children });
      continue;
    }
    const site = r.site(n);
    if (site) out.push(site);
    else stats.unsupported++;
  }
  return out;
}

/** Infinity 和 WeTab 共用的图标字段：bgType = color 时是「底色 + 文字」 */
function bgIcon(n: Obj): SiteIcon {
  return str(n.bgType) === 'color' ? textIcon(n.bgText, n.bgColor) : { mode: 'auto' };
}

const infinityReader: Reader = {
  children: (n) =>
    Array.isArray(n.children) && (n.type === 'folder' || str(n.id).startsWith('folderId-'))
      ? n.children
      : null,
  site: (n) => {
    const url = webUrl(n.target);
    return url ? { type: 'site', name: str(n.name), url, icon: bgIcon(n) } : null;
  },
};

const wetabReader: Reader = {
  children: (n) =>
    Array.isArray(n.children) && (n.type === 'folder-icon' || 'folderSize' in n)
      ? n.children
      : null,
  site: (n) => {
    if ('widgetName' in n || (n.type !== undefined && n.type !== 'site')) return null;
    const url = webUrl(n.target ?? n.url);
    return url ? { type: 'site', name: str(n.name), url, icon: bgIcon(n) } : null;
  },
};

const itabReader: Reader = {
  children: (n) => (n.type === 'folder' && Array.isArray(n.children) ? n.children : null),
  site: (n) => {
    if (n.type === 'component' || 'component' in n) return null;
    const url = webUrl(n.url);
    if (!url) return null;
    const icon = n.type === 'text' ? textIcon(n.iconText, n.backgroundColor) : { mode: 'auto' };
    return { type: 'site', name: str(n.name), url, icon: icon as SiteIcon };
  },
};

/** iTab 分组图标名 → 栖点分组图标 */
const ITAB_ICONS: Record<string, string> = {
  home: 'House',
  code: 'Code',
  app: 'Sparkles',
  design: 'Palette',
  entertainment: 'Gamepad2',
  game: 'Gamepad2',
  music: 'Music',
  video: 'Film',
  shopping: 'ShoppingBag',
  news: 'Newspaper',
  study: 'GraduationCap',
  read: 'BookOpen',
  tool: 'Briefcase',
};

function parseItab(root: Obj, stats: { unsupported: number }): MigGroup[] {
  return (root.navConfig as unknown[]).flatMap((g, i) =>
    isObj(g)
      ? [
          {
            key: `itab.${i}`,
            name: str(g.name) || t('common.group'),
            icon: ITAB_ICONS[str(g.icon)] ?? 'Star',
            entries: readEntries(g.children, itabReader, stats),
          },
        ]
      : [],
  );
}

function parseWetab(icons: unknown[], stats: { unsupported: number }): MigGroup[] {
  return icons.flatMap((g, i) =>
    isObj(g)
      ? [
          {
            key: `wetab.${i}`,
            name: str(g.name) || t('common.group'),
            icon: 'Star',
            entries: readEntries(g.children, wetabReader, stats),
          },
        ]
      : [],
  );
}

function parseInfinity(pages: unknown[], stats: { unsupported: number }): MigGroup[] {
  return pages.map((page, i) => ({
    key: `infinity.${i}`,
    name: pages.length > 1 ? t('migrate.page', { n: i + 1 }) : 'Infinity',
    icon: 'Star',
    entries: readEntries(page, infinityReader, stats),
  }));
}

/** 识别来源并解析。不是这三种格式时返回 null；JSON 本身损坏时抛错。 */
export function parseMigration(text: string): Migration | null {
  const root: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
  if (!isObj(root)) return null;
  const stats = { unsupported: 0 };
  const data = isObj(root.data) ? root.data : undefined;
  let source: MigrationSource;
  let groups: MigGroup[];
  const store = data?.['store-icon'];
  const site = data?.site;
  if (Array.isArray(root.navConfig)) {
    source = 'itab';
    groups = parseItab(root, stats);
  } else if (isObj(store) && Array.isArray(store.icons)) {
    source = 'wetab';
    groups = parseWetab(store.icons, stats);
  } else if (isObj(site) && Array.isArray(site.sites) && site.sites.every(Array.isArray)) {
    source = 'infinity';
    groups = parseInfinity(site.sites, stats);
  } else return null;
  return {
    source,
    groups: groups.filter((g) => g.entries.length),
    unsupported: stats.unsupported,
  };
}

export function countSites(entries: MigEntry[]): number {
  return entries.reduce((n, e) => n + (e.type === 'folder' ? e.children.length : 1), 0);
}

/**
 * 把选中的分组转换成栖点分组。已在桌面上的网址和文件内部重复的网址都会跳过；
 * 去重后为空的文件夹丢弃，只剩一个网站的文件夹直接变成图标（和导入书签一致）。
 */
export function migrationToGroups(
  groups: MigGroup[],
  existingUrls: Iterable<string>,
): { groups: Group[]; added: number; skipped: number } {
  const seen = new Set([...existingUrls].map(urlKey));
  let added = 0;
  let skipped = 0;
  const toSite = (s: MigSite): SiteItem | null => {
    const key = urlKey(s.url);
    if (seen.has(key)) {
      skipped++;
      return null;
    }
    seen.add(key);
    added++;
    return {
      id: uid('s'),
      type: 'site',
      name: s.name.slice(0, 40) || new URL(s.url).hostname.replace(/^www\./, ''),
      url: s.url,
      icon: { ...s.icon },
    };
  };
  const out: Group[] = [];
  for (const g of groups) {
    const items: DesktopItem[] = [];
    for (const e of g.entries) {
      if (e.type === 'site') {
        const site = toSite(e);
        if (site) items.push(site);
        continue;
      }
      const children = e.children.map(toSite).filter((c): c is SiteItem => !!c);
      if (children.length > 1) {
        const folder: FolderItem = {
          id: uid('f'),
          type: 'folder',
          name: e.name.slice(0, 40),
          size: '1x1',
          children,
        };
        items.push(folder);
      } else if (children.length) items.push(children[0]!);
    }
    if (items.length) out.push({ id: uid('g'), name: g.name.slice(0, 20), icon: g.icon, items });
  }
  return { groups: out, added, skipped };
}
