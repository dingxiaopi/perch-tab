/**
 * 持久化数据的校验与修复。
 *
 * localStorage 里的数据可能来自旧版本、被手动改坏、或是用户导入的备份文件。
 * 新标签页一旦因为坏数据崩溃，每次打开都会白屏——所以读入时一律「尽量修复，修不了就丢弃」，
 * 永远不让非法结构进入 store。
 */
import { isWidgetKind } from './widgetData';
import {
  TILE_SIZES,
  WIDGET_SKINS,
  type Cell,
  type DesktopItem,
  type FolderItem,
  type Group,
  type IconMode,
  type SiteIcon,
  type SiteItem,
  type TileSize,
  type WidgetItem,
} from '@/store/types';
import { GRADIENTS } from '@/data/wallpapers';
import { isSafeUrl } from './url';
import { uid } from './utils';
import { t } from '@/i18n';

export { isSafeUrl };

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

/** 图标图片：允许网络图片和本地上传的图片 dataURL */
function isSafeImageSrc(src: string): boolean {
  return /^https?:\/\//i.test(src) || /^data:image\/(?:png|jpe?g|gif|webp|svg\+xml);/i.test(src);
}

const ICON_MODES: IconMode[] = ['auto', 'text', 'image'];

function sanitizeIcon(v: unknown): SiteIcon {
  if (!isObj(v)) return { mode: 'auto' };
  const mode = ICON_MODES.includes(v.mode as IconMode) ? (v.mode as IconMode) : 'auto';
  const icon: SiteIcon = { mode };
  if (typeof v.text === 'string') icon.text = v.text.slice(0, 8);
  if (typeof v.src === 'string' && isSafeImageSrc(v.src)) icon.src = v.src;
  if (typeof v.bg === 'string' && v.bg.length < 200) icon.bg = v.bg;
  if (icon.mode === 'image' && !icon.src) icon.mode = 'auto';
  return icon;
}

function sanitizeSite(v: Obj, ids: Set<string>): SiteItem | null {
  const url = str(v.url).trim();
  if (!url || !isSafeUrl(url)) return null;
  return {
    id: freshId(v.id, ids, 's'),
    type: 'site',
    name: str(v.name).slice(0, 80),
    url,
    icon: sanitizeIcon(v.icon),
  };
}

function sanitizeFolder(v: Obj, ids: Set<string>): FolderItem | null {
  const children = Array.isArray(v.children)
    ? v.children
        .filter(isObj)
        .map((c) => sanitizeSite(c, ids))
        .filter((c): c is SiteItem => !!c)
    : [];
  if (!children.length) return null;
  return {
    id: freshId(v.id, ids, 'f'),
    type: 'folder',
    name: str(v.name).slice(0, 40) || t('common.folder'),
    size: v.size === '2x2' ? '2x2' : '1x1',
    children,
  };
}

function sanitizeWidget(v: Obj, ids: Set<string>): WidgetItem | null {
  // 不认识的组件可能来自更新的版本。丢掉它，同步时会连别的设备上的也删掉
  const { kind } = v;
  if (!isWidgetKind(kind)) return null;
  const size = TILE_SIZES.includes(v.size as TileSize) ? (v.size as TileSize) : '2x2';
  // 便签的内容按组件 id 存储，id 合法时必须原样保留
  const widget: WidgetItem = { id: freshId(v.id, ids, 'w'), type: 'widget', kind, size };
  const name = str(v.name).trim().slice(0, 32);
  if (name) widget.name = name;
  if (v.surface === 'light' || v.surface === 'dark' || v.surface === 'glass')
    widget.surface = v.surface;
  if (typeof v.radius === 'number' && Number.isFinite(v.radius) && v.radius >= 0 && v.radius <= 36)
    widget.radius = v.radius;
  widget.skin = WIDGET_SKINS.find((s) => s === v.skin);
  return widget;
}

/** 合法且未重复的 id 原样保留；否则生成新的，避免 React key 冲突和拖拽错位 */
function freshId(v: unknown, ids: Set<string>, prefix: string): string {
  let id = typeof v === 'string' && v ? v : '';
  if (!id || ids.has(id)) id = uid(prefix);
  ids.add(id);
  return id;
}

function sanitizeItem(v: unknown, ids: Set<string>): DesktopItem | null {
  if (!isObj(v)) return null;
  switch (v.type) {
    case 'site':
      return sanitizeSite(v, ids);
    case 'folder':
      return sanitizeFolder(v, ids);
    case 'widget':
      return sanitizeWidget(v, ids);
    default:
      return null;
  }
}

function readCell(value: unknown): Cell | undefined {
  if (!isObj(value)) return;
  const { col, row } = value;
  if (
    typeof col === 'number' &&
    Number.isInteger(col) &&
    col >= 0 &&
    col <= 99 &&
    typeof row === 'number' &&
    Number.isInteger(row) &&
    row >= 0 &&
    row <= 5000
  )
    return { col, row };
}

/**
 * 修复分组数据。输入完全不可用（不是数组 / 没有任何分组）时返回 null，
 * 调用方应回退到默认布局。
 */
export function sanitizeGroups(input: unknown): Group[] | null {
  if (!Array.isArray(input)) return null;
  const ids = new Set<string>();
  const groups: Group[] = [];
  for (const g of input) {
    if (!isObj(g)) continue;
    const items = Array.isArray(g.items)
      ? g.items.map((it) => sanitizeItem(it, ids)).filter((it): it is DesktopItem => !!it)
      : [];
    const readCells = (saved: unknown) =>
      isObj(saved)
        ? Object.fromEntries(
            items.flatMap(({ id }) => {
              const cell = readCell(saved[id]);
              return cell ? [[id, cell]] : [];
            }),
          )
        : undefined;
    const positions = readCells(g.positions);
    const compact = readCells(g.compact);
    const addCell = readCell(g.addCell);
    groups.push({
      ...(addCell && { addCell }),
      ...(typeof g.addIndex === 'number' &&
        Number.isInteger(g.addIndex) &&
        g.addIndex >= 0 &&
        g.addIndex < items.length && { addIndex: g.addIndex }),
      ...(typeof g.free === 'boolean' && { free: g.free }),
      ...(positions && { positions }),
      ...(compact && { compact }),
      ...(typeof g.gradient === 'string' &&
        GRADIENTS.some((p) => p.id === g.gradient) && { gradient: g.gradient }),
      id: freshId(g.id, ids, 'g'),
      name: str(g.name).slice(0, 20) || t('common.group'),
      icon: str(g.icon, 'home'),
      items,
    });
  }
  return groups.length ? groups : null;
}

/**
 * 按默认值的类型过滤设置：未知键丢弃，类型不符的键回退默认值。
 * 对象/数组类设置只校验外层类型，内部字段由使用方容错。
 */
export function sanitizeByDefaults<T extends object>(input: unknown, defaults: T): Partial<T> {
  if (!isObj(input)) return {};
  const out: Partial<T> = {};
  for (const key of Object.keys(defaults) as Array<keyof T & string>) {
    if (!(key in input)) continue;
    const def = defaults[key];
    const val = input[key];
    const ok = Array.isArray(def)
      ? Array.isArray(val)
      : typeof def === 'number'
        ? typeof val === 'number' && Number.isFinite(val)
        : typeof val === typeof def && (val !== null || def === null);
    if (ok) out[key] = val as T[typeof key];
  }
  return out;
}
