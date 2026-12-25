import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { defaultGroups } from '@/data/defaults';
import * as L from '@/lib/layout';
import { sanitizeGroups } from '@/lib/schema';
import { uid } from '@/lib/utils';
import { persistStorage, reportHydration } from './storage';
import { syncAcrossTabs } from './sync';
import { useSettings } from './settings';
import type { DesktopItem, Group, SiteItem } from './types';

const lastGroupKey = 'lifetab:lastGroup';
function initialGroup() {
  try {
    if (useSettings.getState().rememberGroup) return localStorage.getItem(lastGroupKey) || 'home';
  } catch {
    /* storage disabled */
  }
  return 'home';
}

interface DesktopStore {
  groups: Group[];
  activeGroupId: string;
  /** 上一步快照（用于「撤销」） */
  undoStack: Group[][];

  setActiveGroup: (id: string) => void;
  /** 记录一次可撤销的快照 */
  checkpoint: () => void;
  undo: () => boolean;

  addItem: (item: DesktopItem, containerId?: string, index?: number) => void;
  updateItem: <T extends DesktopItem>(id: string, patch: Partial<T>) => void;
  removeItem: (id: string) => DesktopItem | null;
  moveItem: (id: string, containerId: string, index: number) => void;
  mergeItems: (dragId: string, targetId: string) => string | null;
  replaceGroups: (groups: Group[]) => void;

  addGroup: (name: string, icon: string) => string;
  updateGroup: (id: string, patch: Partial<Omit<Group, 'id' | 'items'>>) => void;
  removeGroup: (id: string) => void;
  moveGroup: (id: string, delta: -1 | 1) => void;
  addSites: (sites: SiteItem[], groupId?: string) => void;
  /** 批量删除，一次撤销即可恢复 */
  removeItems: (ids: string[]) => number;
  /** 批量移动到某个分组末尾 */
  moveItemsToGroup: (ids: string[], groupId: string) => number;
  /** 新建分组并放入条目（导入书签） */
  addGroupWithItems: (
    name: string,
    icon: string,
    items: DesktopItem[],
    gradient?: string,
  ) => string;
  /** 追加多个分组（迁移其他新标签页），经过数据校验，一次撤销即可恢复 */
  addGroups: (groups: Group[]) => void;
  reset: () => void;
}

export const useDesktop = create<DesktopStore>()(
  persist(
    (set, get) => ({
      groups: defaultGroups(),
      activeGroupId: initialGroup(),
      undoStack: [],

      setActiveGroup: (id) => set({ activeGroupId: id }),
      checkpoint: () => set((s) => ({ undoStack: [...s.undoStack.slice(-19), s.groups] })),
      undo: () => {
        const stack = get().undoStack;
        const prev = stack[stack.length - 1];
        if (!prev) return false;
        set({
          groups: prev,
          activeGroupId: prev.some((g) => g.id === get().activeGroupId)
            ? get().activeGroupId
            : prev[0]!.id,
          undoStack: stack.slice(0, -1),
        });
        return true;
      },

      addItem: (item, containerId, index) =>
        set((s) => ({
          groups: L.insertItem(s.groups, containerId ?? s.activeGroupId, item, index),
        })),
      updateItem: (id, patch) => set((s) => ({ groups: L.updateItem(s.groups, id, patch) })),
      removeItem: (id) => {
        get().checkpoint();
        const { groups, item } = L.removeItem(get().groups, id);
        set({ groups: L.tidyFolders(groups) });
        return item;
      },
      moveItem: (id, containerId, index) =>
        set((s) => ({ groups: L.moveItem(s.groups, id, containerId, index) })),
      mergeItems: (dragId, targetId) => {
        const { groups, folderId } = L.mergeItems(get().groups, dragId, targetId, uid('f'));
        if (folderId) set({ groups });
        return folderId;
      },
      replaceGroups: (groups) => set({ groups: L.tidyFolders(sanitizeGroups(groups) ?? groups) }),

      addGroup: (name, icon) => {
        const id = uid('g');
        set((s) => ({ groups: [...s.groups, { id, name, icon, items: [] }], activeGroupId: id }));
        return id;
      },
      updateGroup: (id, patch) =>
        set((s) => ({
          groups: s.groups.map((g) =>
            g.id === id
              ? // 有了坐标就明确记下开关，与旧版「关闭后留下的坐标」区分
                { ...g, ...((patch.positions || patch.compact) && { free: true }), ...patch }
              : g,
          ),
        })),
      removeGroup: (id) => {
        const s = get();
        if (s.groups.length <= 1) return;
        s.checkpoint();
        const idx = s.groups.findIndex((g) => g.id === id);
        const groups = s.groups.filter((g) => g.id !== id);
        const active = s.activeGroupId === id ? groups[Math.max(0, idx - 1)]!.id : s.activeGroupId;
        set({ groups, activeGroupId: active });
      },
      moveGroup: (id, delta) =>
        set((s) => {
          const i = s.groups.findIndex((g) => g.id === id);
          const j = i + delta;
          if (i < 0 || j < 0 || j >= s.groups.length) return s;
          const groups = s.groups.slice();
          [groups[i], groups[j]] = [groups[j]!, groups[i]!];
          return { groups };
        }),
      addSites: (sites, groupId) =>
        set((s) => {
          const target = groupId ?? s.activeGroupId;
          return {
            groups: s.groups.map((g) =>
              g.id === target ? { ...g, items: [...g.items, ...sites] } : g,
            ),
          };
        }),
      removeItems: (ids) => {
        get().checkpoint();
        let groups = get().groups;
        let n = 0;
        for (const id of ids) {
          const r = L.removeItem(groups, id);
          if (r.item) n++;
          groups = r.groups;
        }
        set({ groups: L.tidyFolders(groups) });
        return n;
      },
      moveItemsToGroup: (ids, groupId) => {
        get().checkpoint();
        let groups = get().groups;
        let n = 0;
        for (const id of ids) {
          const r = L.removeItem(groups, id);
          if (!r.item) continue;
          groups = L.insertItem(r.groups, groupId, r.item);
          n++;
        }
        set({ groups: L.tidyFolders(groups) });
        return n;
      },
      addGroupWithItems: (name, icon, items, gradient) => {
        get().checkpoint();
        const id = uid('g');
        set((s) => ({
          groups: [...s.groups, { id, name, icon, items, ...(gradient && { gradient }) }],
          activeGroupId: id,
        }));
        return id;
      },
      addGroups: (groups) => {
        const fresh = sanitizeGroups(groups);
        if (!fresh) return;
        get().checkpoint();
        const before = get().groups;
        get().replaceGroups([...before, ...fresh]);
        // 校验可能为冲突的 id 重新编号，按位置取第一个新分组
        set({ activeGroupId: get().groups[before.length]?.id ?? get().activeGroupId });
      },
      reset: () => {
        get().checkpoint();
        set({ groups: defaultGroups(), activeGroupId: 'home' });
      },
    }),
    {
      name: 'lifetab:desktop',
      onRehydrateStorage: reportHydration('lifetab:desktop'),
      version: 1,
      storage: persistStorage<{ groups: Group[] }>(),
      partialize: (s) => ({ groups: s.groups }),
      // 读入的数据一律先校验修复；完全不可用时保留当前（默认）布局
      merge: (persisted, current) => {
        const raw = (persisted as { groups?: unknown } | undefined)?.groups;
        const groups = raw === undefined ? null : sanitizeGroups(raw);
        if (!groups) return current;
        const activeGroupId = groups.some((g) => g.id === current.activeGroupId)
          ? current.activeGroupId
          : groups[0]!.id;
        return { ...current, groups: L.tidyFolders(groups), activeGroupId };
      },
    },
  ),
);

syncAcrossTabs(useDesktop, 'lifetab:desktop');
function rememberGroup() {
  try {
    if (useSettings.getState().rememberGroup)
      localStorage.setItem(lastGroupKey, useDesktop.getState().activeGroupId);
    else localStorage.removeItem(lastGroupKey);
  } catch {
    /* storage disabled */
  }
}
useDesktop.subscribe((s, prev) => {
  if (s.activeGroupId !== prev.activeGroupId) rememberGroup();
});
useSettings.subscribe((s, prev) => {
  if (s.rememberGroup !== prev.rememberGroup) rememberGroup();
});

export const activeGroup = (s: { groups: Group[]; activeGroupId: string }) =>
  s.groups.find((g) => g.id === s.activeGroupId) ?? s.groups[0]!;
