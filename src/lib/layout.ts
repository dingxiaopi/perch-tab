/**
 * 桌面布局的纯函数操作（不可变更新）。所有拖拽、合并、文件夹逻辑都在这里，便于测试。
 *
 * 「容器」有两种：分组（group.id）和文件夹（folder.id）。文件夹只能装网站。
 */
import type { DesktopItem, FolderItem, Group, SiteItem } from '@/store/types';
import { t } from '@/i18n';

export interface Location {
  groupIndex: number;
  /** 所在文件夹 id；为 undefined 表示直接位于分组中 */
  folderId?: string;
  index: number;
}

export function locate(groups: Group[], id: string): Location | null {
  for (let g = 0; g < groups.length; g++) {
    const items = groups[g]!.items;
    for (let i = 0; i < items.length; i++) {
      const it = items[i]!;
      if (it.id === id) return { groupIndex: g, index: i };
      if (it.type === 'folder') {
        const ci = it.children.findIndex((c) => c.id === id);
        if (ci >= 0) return { groupIndex: g, folderId: it.id, index: ci };
      }
    }
  }
  return null;
}

export function findItem(groups: Group[], id: string): DesktopItem | null {
  const loc = locate(groups, id);
  if (!loc) return null;
  const g = groups[loc.groupIndex]!;
  if (loc.folderId) {
    const folder = g.items.find((i) => i.id === loc.folderId) as FolderItem;
    return folder.children[loc.index] ?? null;
  }
  return g.items[loc.index] ?? null;
}

/** 返回容器（分组或文件夹）里的条目列表 */
export function containerItems(groups: Group[], containerId: string): DesktopItem[] | null {
  for (const g of groups) {
    if (g.id === containerId) return g.items;
    for (const it of g.items) {
      if (it.type === 'folder' && it.id === containerId) return it.children;
    }
  }
  return null;
}

function mapGroup(
  groups: Group[],
  groupIndex: number,
  fn: (items: DesktopItem[]) => DesktopItem[],
) {
  return groups.map((g, i) => (i === groupIndex ? { ...g, items: fn(g.items) } : g));
}

function mapFolder(
  items: DesktopItem[],
  folderId: string,
  fn: (children: SiteItem[]) => SiteItem[],
) {
  return items.map((it) =>
    it.type === 'folder' && it.id === folderId ? { ...it, children: fn(it.children) } : it,
  );
}

// 文件夹合并和解散时，新条目继承原坐标；删除时一并释放位置。
function transferCell(group: Group, from: string, to?: string): Group {
  let next = group;
  for (const key of ['positions', 'compact'] as const) {
    const saved = group[key];
    if (!saved || !Object.hasOwn(saved, from)) continue;
    const cells = { ...saved };
    if (to) cells[to] = cells[from]!;
    delete cells[from];
    next = { ...next, [key]: cells };
  }
  return next;
}

/** 从任意位置移除，返回新树和被移除的条目 */
export function removeItem(
  groups: Group[],
  id: string,
): { groups: Group[]; item: DesktopItem | null; loc: Location | null } {
  const loc = locate(groups, id);
  if (!loc) return { groups, item: null, loc: null };
  const item = findItem(groups, id);
  const next = mapGroup(groups, loc.groupIndex, (items) =>
    loc.folderId
      ? mapFolder(items, loc.folderId, (ch) => ch.filter((c) => c.id !== id))
      : items.filter((i) => i.id !== id),
  );
  if (!loc.folderId) next[loc.groupIndex] = transferCell(next[loc.groupIndex], id);
  return { groups: next, item, loc };
}

/** 插入到容器指定位置（index 越界则追加） */
export function insertItem(
  groups: Group[],
  containerId: string,
  item: DesktopItem,
  index?: number,
): Group[] {
  const insertAt = <T>(arr: T[], v: T) => {
    const copy = arr.slice();
    const at = index === undefined || index < 0 || index > copy.length ? copy.length : index;
    copy.splice(at, 0, v);
    return copy;
  };
  return groups.map((g) => {
    if (g.id === containerId) return { ...g, items: insertAt(g.items, item) };
    if (item.type !== 'site') return g;
    let touched = false;
    const items = g.items.map((it) => {
      if (it.type === 'folder' && it.id === containerId) {
        touched = true;
        return { ...it, children: insertAt(it.children, item) };
      }
      return it;
    });
    return touched ? { ...g, items } : g;
  });
}

export function updateItem<T extends DesktopItem>(
  groups: Group[],
  id: string,
  patch: Partial<T>,
): Group[] {
  const loc = locate(groups, id);
  if (!loc) return groups;
  return mapGroup(groups, loc.groupIndex, (items) =>
    loc.folderId
      ? mapFolder(items, loc.folderId, (ch) =>
          ch.map((c) => (c.id === id ? ({ ...c, ...patch } as SiteItem) : c)),
        )
      : items.map((i) => (i.id === id ? ({ ...i, ...patch } as DesktopItem) : i)),
  );
}

/**
 * 移动到目标容器的目标位置。index 指「移动完成后」该条目所在的下标。
 * 文件夹/组件不能进入文件夹。
 */
export function moveItem(groups: Group[], id: string, containerId: string, index: number): Group[] {
  const item = findItem(groups, id);
  if (!item) return groups;
  if (item.type !== 'site' && !groups.some((g) => g.id === containerId)) return groups;
  const { groups: without } = removeItem(groups, id);
  return insertItem(without, containerId, item, index);
}

/**
 * 把一个网站拖到另一个网站/文件夹上合并：
 * - 目标是文件夹 → 追加进去
 * - 目标是网站   → 在目标原位置新建文件夹，包含 [目标, 拖动项]
 * 返回新树和（新建或目标）文件夹 id。
 */
export function mergeItems(
  groups: Group[],
  dragId: string,
  targetId: string,
  newFolderId: string,
): { groups: Group[]; folderId: string | null } {
  if (dragId === targetId) return { groups, folderId: null };
  const drag = findItem(groups, dragId);
  const target = findItem(groups, targetId);
  if (!drag || !target || drag.type !== 'site') return { groups, folderId: null };
  const targetLoc = locate(groups, targetId);
  if (!targetLoc || targetLoc.folderId) return { groups, folderId: null };

  if (target.type === 'folder') {
    const { groups: without } = removeItem(groups, dragId);
    return { groups: insertItem(without, target.id, drag), folderId: target.id };
  }
  if (target.type !== 'site') return { groups, folderId: null };

  const { groups: without } = removeItem(groups, dragId);
  const loc = locate(without, targetId)!;
  const folder: FolderItem = {
    id: newFolderId,
    type: 'folder',
    name: t('common.folder'),
    size: '1x1',
    children: [target, drag],
  };
  const next = mapGroup(without, loc.groupIndex, (items) =>
    items.map((i) => (i.id === targetId ? folder : i)),
  );
  next[loc.groupIndex] = transferCell(next[loc.groupIndex], targetId, newFolderId);
  return { groups: next, folderId: newFolderId };
}

/** 文件夹清理：空文件夹删除；只剩一个时解散为普通图标（iOS 行为） */
export function tidyFolders(groups: Group[]): Group[] {
  let changed = false;
  const next = groups.map((g) => {
    let touched = false;
    let current = g;
    const items: DesktopItem[] = [];
    for (const it of g.items) {
      if (it.type === 'folder' && it.children.length <= 1) {
        touched = true;
        current = transferCell(current, it.id, it.children[0]?.id);
        if (it.children[0]) items.push(it.children[0]);
      } else items.push(it);
    }
    if (!touched) return g;
    changed = true;
    return { ...current, items };
  });
  return changed ? next : groups;
}

/** 收集所有网站（含文件夹内），用于搜索本地图标、判重等 */
export function allSites(groups: Group[]): SiteItem[] {
  const out: SiteItem[] = [];
  for (const g of groups)
    for (const it of g.items) {
      if (it.type === 'site') out.push(it);
      else if (it.type === 'folder') out.push(...it.children);
    }
  return out;
}
