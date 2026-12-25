/**
 * 栖点（Perch）数据模型。
 *
 * 分组默认由 CSS Grid 自动排布，自由布局额外保存网格位置。
 */

/** 跨度：`列x行`。图标固定 1x1。 */
export type TileSize = '1x1' | '2x1' | '1x2' | '2x2' | '4x2' | '2x4' | '4x4';

export type IconMode = 'auto' | 'text' | 'image';

export interface SiteIcon {
  mode: IconMode;
  /** text 模式的文字（1–4 个字） */
  text?: string;
  /** image 模式的地址（URL 或 dataURL） */
  src?: string;
  /** 背景色；auto 模式下覆盖品牌色 */
  bg?: string;
}

export interface SiteItem {
  id: string;
  type: 'site';
  name: string;
  url: string;
  icon: SiteIcon;
}

export interface FolderItem {
  id: string;
  type: 'folder';
  name: string;
  size: '1x1' | '2x2';
  children: SiteItem[];
}

/** 组件标识，登记在 widgets/registry.tsx。可能来自更新的版本，所以不限定取值 */
export type WidgetKind = string;

export const TILE_SIZES: readonly TileSize[] = ['1x1', '2x1', '1x2', '2x2', '4x2', '2x4', '4x4'];

export const WIDGET_SURFACES = ['glass', 'light', 'dark'] as const;
export type WidgetStyle = (typeof WIDGET_SURFACES)[number];

export const WIDGET_SKINS = ['night', 'lagoon', 'berry', 'ember', 'iris', 'slate'] as const;
export type WidgetSkin = (typeof WIDGET_SKINS)[number];

export interface WidgetItem {
  skin?: WidgetSkin;
  name?: string;
  surface?: WidgetStyle;
  radius?: number;
  id: string;
  type: 'widget';
  kind: WidgetKind;
  size: TileSize;
}

export type DesktopItem = SiteItem | FolderItem | WidgetItem;

export interface Cell {
  col: number;
  row: number;
}

export interface Group {
  /** 「添加」入口不属于 items，未移动时始终排在末尾。 */
  addIndex?: number;
  addCell?: Cell;
  gradient?: string;
  /** 未设置时可以自由摆放，false 表示用户改回自动排列。用 isFree 读取。 */
  free?: boolean;
  /** 没有坐标时自动排列，首次拖动后固定 */
  positions?: Record<string, Cell>;
  /** 窗口放不下最大列数时使用的坐标 */
  compact?: Record<string, Cell>;
  id: string;
  name: string;
  icon: string;
  items: DesktopItem[];
}

export function itemSize(item: DesktopItem): TileSize {
  return item.type === 'site' ? '1x1' : item.size;
}

export function parseSize(size: TileSize): { cols: number; rows: number } {
  const [c, r] = size.split('x').map(Number);
  return { cols: c ?? 1, rows: r ?? 1 };
}
