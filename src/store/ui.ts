/** 界面瞬时状态（不持久化）：编辑模式、弹窗、右键菜单、拖拽、提示。 */
import type { ReactNode } from 'react';
import { create } from 'zustand';
import type { Cell, TileSize, WidgetItem, WidgetKind } from './types';

export type MenuEntry =
  | {
      type?: 'item';
      label: string;
      icon?: ReactNode;
      hint?: string;
      danger?: boolean;
      disabled?: boolean;
      onSelect: () => void;
    }
  | { type: 'submenu'; label: string; icon: ReactNode; entries: MenuEntry[] }
  | { type: 'separator' }
  | { type: 'label'; label: string }
  | {
      type: 'sizes';
      label: string;
      value: TileSize;
      options: TileSize[];
      onSelect: (s: TileSize) => void;
    };

export type ModalState =
  | { type: 'site'; siteId?: string; containerId?: string; tab?: 'custom' | 'library' | 'batch' }
  | { type: 'widgets'; containerId?: string }
  | { type: 'settings'; tab?: string; section?: 'backups' }
  | { type: 'folder'; folderId: string }
  | { type: 'group'; groupId?: string }
  | { type: 'calendar'; almanac?: boolean; date?: string; cardId?: string }
  | { type: 'widgetStyle'; id: string }
  | { type: 'countdowns'; id: string; fromCalendar?: string; eventId?: string }
  | { type: 'city' }
  | { type: 'palette'; query?: string }
  | { type: 'projects'; projectId?: string }
  | { type: 'widget'; kind: WidgetKind; id: string; choosingCity?: boolean }
  | { type: 'today' }
  | { type: 'calendars' }
  | { type: 'import' }
  | { type: 'closed' }
  | { type: 'migrate' };

export interface Toast {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
}

export interface WidgetDrop {
  groupId: string;
  item: WidgetItem;
  index: number;
  positions?: Record<string, Cell>;
  /** 坐标属于窄窗口布局 */
  compact?: boolean;
}

interface UIStore {
  widgetDrop?: WidgetDrop;
  addDrop?: {
    groupId: string;
    index?: number;
    cell?: Cell;
    positions?: Record<string, Cell>;
    compact?: boolean;
  };
  editing: boolean;
  menu: { x: number; y: number; entries: MenuEntry[] } | null;
  modal: ModalState | null;
  modalSeq: number;
  /** 文件夹弹窗独立于 modal，拖拽中可以和桌面并存 */
  folderId: string | null;
  searchFocused: boolean;
  dragId: string | null;
  mergeTargetId: string | null;
  toasts: Toast[];
  /** 编辑模式下的多选 */
  selected: string[];
  /** 正在框选 */
  marquee: boolean;
  /** 待机（全屏时钟） */
  standby: boolean;

  setEditing: (v: boolean) => void;
  openMenu: (x: number, y: number, entries: MenuEntry[]) => void;
  closeMenu: () => void;
  openModal: (m: ModalState) => void;
  closeModal: () => void;
  openFolder: (id: string | null) => void;
  setSearchFocused: (v: boolean) => void;
  setDrag: (dragId: string | null, mergeTargetId?: string | null) => void;
  /** ms：停留时间，默认有按钮时 5 秒，否则 2.6 秒 */
  toast: (message: string, action?: Toast['action'], ms?: number) => void;
  dismissToast: (id: number) => void;
  toggleSelect: (id: string) => void;
  setSelected: (ids: string[]) => void;
  setMarquee: (v: boolean) => void;
  setStandby: (v: boolean) => void;
}

let toastSeq = 0;

export const useUI = create<UIStore>()((set, get) => ({
  editing: false,
  menu: null,
  modal: null,
  modalSeq: 0,
  folderId: null,
  searchFocused: false,
  dragId: null,
  mergeTargetId: null,
  toasts: [],
  selected: [],
  marquee: false,
  standby: false,

  setEditing: (editing) => set(editing ? { editing } : { editing, selected: [] }),
  openMenu: (x, y, entries) => set({ menu: { x, y, entries } }),
  closeMenu: () => set({ menu: null }),
  openModal: (modal) => set((s) => ({ modal, modalSeq: s.modalSeq + 1, menu: null })),
  closeModal: () => set({ modal: null }),
  openFolder: (folderId) => set({ folderId, menu: null }),
  setSearchFocused: (searchFocused) => set({ searchFocused }),
  setDrag: (dragId, mergeTargetId = null) => {
    const s = get();
    if (s.dragId !== dragId || s.mergeTargetId !== mergeTargetId) set({ dragId, mergeTargetId });
  },
  toast: (message, action, ms = action ? 5000 : 2600) => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, action }] }));
    setTimeout(() => get().dismissToast(id), ms);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  toggleSelect: (id) =>
    set((s) => ({
      selected: s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id],
    })),
  setSelected: (selected) => set({ selected }),
  setMarquee: (marquee) => set({ marquee }),
  setStandby: (standby) => set(standby ? { standby, menu: null } : { standby }),
}));
