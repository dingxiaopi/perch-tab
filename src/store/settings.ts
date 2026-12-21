import { isExtension } from '@/lib/utils';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_WALLPAPER, type Wallpaper } from '@/data/wallpapers';
import { isSafeUrl, sanitizeByDefaults } from '@/lib/schema';
import type { SearchEngine } from '@/lib/search';
import { persistStorage, reportHydration } from './storage';
import { syncAcrossTabs } from './sync';
import { getLang, type LangSetting } from '@/i18n';

import { validScene, type SceneRule } from '@/lib/scenes';
export type PanelTheme = 'auto' | 'light' | 'dark';
import type { WidgetStyle } from './types';

export const ICON_STYLES = ['app', 'glass', 'mono', 'glyph'] as const;
export type IconStyle = (typeof ICON_STYLES)[number];

export interface Settings {
  wallpaper: Wallpaper;
  /** 壁纸模糊 0–40px */
  wallpaperBlur: number;
  /** 壁纸遮罩 0–80% */
  wallpaperDim: number;
  /** 每天在同类壁纸里自动换一张 */
  wallpaperDaily: boolean;
  wallpaperFavoritesOnly: boolean;
  adaptiveColor: boolean;
  sceneRules: SceneRule[];
  favorites: string[];
  iconColors: string[];
  /** 搜索时模糊背景 */
  focusBlur: boolean;

  theme: PanelTheme;
  widgetStyle: WidgetStyle;

  iconSize: number;
  /** 圆角，百分比 0–50 */
  iconRadius: number;
  iconGap: number;
  showLabels: boolean;
  maxCols: number;
  showAddTile: boolean;
  iconOpacity: number;

  clockShow: boolean;
  clock12h: boolean;
  clockSeconds: boolean;
  clockDate: boolean;
  clockLunar: boolean;
  clockSize: number;

  searchShow: boolean;
  engine: string;
  customEngines: SearchEngine[];
  suggest: boolean;
  searchHistory: boolean;
  searchNewTab: boolean;

  openInNewTab: boolean;
  sidebarAutoHide: boolean;
  sidebarSide: 'left' | 'right';
  /** 到点发系统通知。权限属于这台设备，所以不参与云同步 */
  notify: boolean;
  rememberGroup: boolean;
  wheelSwitch: boolean;
  minimal: boolean;
  /** 双击桌面空白处切换极简模式 */
  dblclickMinimal: boolean;
  weekStartsMonday: boolean;
  /** 界面语言：auto 跟随浏览器 */
  language: LangSetting;
  /** 温度单位（华氏度时风速用 mph） */
  tempUnit: 'c' | 'f';
  /** 自动网站图标的外观，自定义图标独立保留。 */
  iconStyle: IconStyle;
  /** 闲置后自动进入待机（全屏时钟） */
  standbyAuto: boolean;
  /** 闲置多少分钟进入待机 */
  standbyMinutes: number;
}

const zhDefault = getLang() === 'zh';

export const DEFAULT_SETTINGS: Settings = {
  wallpaper: DEFAULT_WALLPAPER,
  wallpaperBlur: 0,
  wallpaperDim: 12,
  focusBlur: false,
  wallpaperDaily: false,
  wallpaperFavoritesOnly: false,
  adaptiveColor: false,
  sceneRules: [],
  favorites: [],
  iconColors: [],
  theme: 'auto',
  widgetStyle: 'glass',
  iconSize: 60,
  iconRadius: 28,
  iconGap: 34,
  showLabels: true,
  maxCols: 12,
  showAddTile: true,
  iconOpacity: 100,
  clockShow: true,
  clock12h: false,
  clockSeconds: false,
  clockDate: true,
  clockLunar: zhDefault,
  clockSize: 76,
  searchShow: true,
  // 英文用户默认 Google；中文用户默认必应（国内可用）
  engine: isExtension ? 'browser' : zhDefault ? 'bing' : 'google',
  customEngines: [],
  suggest: false,
  searchHistory: true,
  searchNewTab: false,
  openInNewTab: true,
  sidebarAutoHide: false,
  sidebarSide: 'left',
  notify: false,
  rememberGroup: false,
  wheelSwitch: true,
  minimal: false,
  dblclickMinimal: true,
  weekStartsMonday: zhDefault,
  language: 'auto',
  // 美国用户习惯华氏度
  iconStyle: 'app',
  standbyAuto: false,
  standbyMinutes: 5,
  tempUnit: typeof navigator !== 'undefined' && navigator.language === 'en-US' ? 'f' : 'c',
};

interface SettingsStore extends Settings {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  patch: (p: Partial<Settings>) => void;
  reset: () => void;
}

// 注意：必须定义在 create() 之前——store 创建时会同步读入并调用 sanitizeSettings，
// 若此常量还在暂时性死区，读入会抛错并被 zustand 静默吞掉，所有设置都会丢失。
const WALLPAPER_TYPES: Wallpaper['type'][] = [
  'gradient',
  'photo',
  'color',
  'upload',
  'url',
  'live',
];

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: value } as Partial<Settings>),
      patch: (p) => set(p),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'lifetab:settings',
      onRehydrateStorage: reportHydration('lifetab:settings'),
      version: 3,
      // v2：「搜索时模糊背景」改为默认关闭（旧版本整份保存了默认值，需要迁移才会生效）
      migrate: (persisted, version) => {
        const s = (persisted ?? {}) as Partial<Settings>;
        if (version < 2) s.focusBlur = false;
        // v2 也持久化了旧默认值 false。只在升级时切换一次，搜索偏好独立保留。
        if (version < 3) s.openInNewTab = true;
        return s as Settings;
      },
      storage: persistStorage<Settings>(),
      partialize: (s) => {
        const out: Partial<Settings> = {};
        for (const k of Object.keys(DEFAULT_SETTINGS) as Array<keyof Settings>)
          (out as Record<string, unknown>)[k] = s[k];
        return out as Settings;
      },
      merge: (persisted, current) => ({ ...current, ...sanitizeSettings(persisted) }),
    },
  ),
);

syncAcrossTabs(useSettings, 'lifetab:settings');

/** 校验设置：类型不符的键回退默认，壁纸和自定义引擎做结构校验 */
export function sanitizeSettings(input: unknown): Partial<Settings> {
  const s = sanitizeByDefaults(input, DEFAULT_SETTINGS);
  // 旧版每日必应迁移到现有的本地渐变轮换，不再访问在线壁纸接口。
  if ((s.wallpaper as { type?: string } | undefined)?.type === 'bing') {
    s.wallpaper = DEFAULT_WALLPAPER;
    if (!s.wallpaperDaily) s.wallpaperFavoritesOnly = false;
    s.wallpaperDaily = true;
  }
  const wp = s.wallpaper as Partial<Wallpaper> | undefined;
  if (
    wp &&
    !(
      WALLPAPER_TYPES.includes(wp.type as Wallpaper['type']) &&
      typeof wp.value === 'string' &&
      isSafeUrl(wp.value)
    )
  )
    delete s.wallpaper;
  if (s.language && !['auto', 'zh', 'en'].includes(s.language)) delete s.language;
  if (s.tempUnit && !['c', 'f'].includes(s.tempUnit)) delete s.tempUnit;
  if (s.iconStyle !== undefined && !ICON_STYLES.includes(s.iconStyle)) delete s.iconStyle;
  if (s.favorites)
    s.favorites = [
      ...new Set(
        s.favorites
          .map((id) => (id === 'wall:bing:today' ? 'wall:gradient:' + DEFAULT_WALLPAPER.value : id))
          .filter((id) => typeof id === 'string' && /^(widget|site|wall):.{1,180}$/.test(id)),
      ),
    ];
  if (s.iconColors)
    s.iconColors = [
      ...new Set(
        s.iconColors
          .filter((color) => typeof color === 'string' && /^#[a-f0-9]{6}$/i.test(color))
          .map((color) => color.toLowerCase()),
      ),
    ];
  if (s.sceneRules) s.sceneRules = s.sceneRules.filter(validScene);
  if (s.customEngines)
    s.customEngines = s.customEngines.filter(
      (e): e is SearchEngine =>
        !!e &&
        typeof e.id === 'string' &&
        typeof e.name === 'string' &&
        typeof e.url === 'string' &&
        /^https?:\/\//i.test(e.url) &&
        typeof e.color === 'string',
    );
  for (const [k, min, max] of [
    ['wallpaperBlur', 0, 40],
    ['wallpaperDim', 0, 70],
    ['iconSize', 44, 96],
    ['iconRadius', 0, 50],
    ['iconGap', 18, 64],
    ['maxCols', 4, 18],
    ['iconOpacity', 30, 100],
    ['clockSize', 40, 140],
    ['standbyMinutes', 1, 60],
  ] as const) {
    const v = s[k];
    if (typeof v === 'number') s[k] = Math.min(max, Math.max(min, v));
  }
  return s;
}
