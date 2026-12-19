import tide from './tide.svg?inline';
import { t, type MessageKey } from '@/i18n';
/**
 * 壁纸。
 * - gradient：内置网格渐变，纯 CSS，零网络、首帧即出，是默认壁纸。
 * - photo：精选风景图（Unsplash CDN，支持 CORS，可提取缩略图做首帧快照）。
 * - bing：每日必应。
 * - color：纯色。
 * - upload：用户上传，存 IndexedDB。
 * - url：用户填写的图片地址。
 */
export type WallpaperType = 'gradient' | 'photo' | 'bing' | 'color' | 'upload' | 'url' | 'live';

export interface Wallpaper {
  type: WallpaperType;
  /**
   * gradient: 预设 id；photo/url: 图片或视频地址；color: 颜色；upload: idb key（图片或视频）；
   * bing: 'today'；live: 动态壁纸 id
   */
  value: string;
}

export interface GradientPreset {
  id: string;
  name: string;
  css: string;
  /** 整体偏亮的壁纸，前景文字会加深阴影 */
  light?: boolean;
}

export const GRADIENTS: GradientPreset[] = [
  {
    id: 'tide',
    get name() {
      return t('wp.tide');
    },
    css: `center / 100% 100% no-repeat url("${tide}") #334c93`,
  },
  {
    id: 'aurora',
    get name() {
      return t('wp.aurora' as MessageKey);
    },
    css: `radial-gradient(at 12% 18%, #3f5efb 0px, transparent 50%),
      radial-gradient(at 88% 12%, #00c6ff 0px, transparent 45%),
      radial-gradient(at 72% 88%, #8e2de2 0px, transparent 50%),
      radial-gradient(at 18% 92%, #12c2e9 0px, transparent 45%),
      linear-gradient(160deg, #0b1437 0%, #1a1446 100%)`,
  },
  {
    id: 'dusk',
    get name() {
      return t('wp.dusk' as MessageKey);
    },
    css: `radial-gradient(at 20% 15%, #ff9a8b 0px, transparent 50%),
      radial-gradient(at 85% 20%, #ff6a88 0px, transparent 50%),
      radial-gradient(at 60% 85%, #6a3093 0px, transparent 55%),
      radial-gradient(at 10% 85%, #f6416c 0px, transparent 45%),
      linear-gradient(180deg, #2b1055 0%, #7597de 100%)`,
  },
  {
    id: 'mist',
    get name() {
      return t('wp.mist' as MessageKey);
    },
    light: true,
    css: `radial-gradient(at 15% 20%, #c2e9fb 0px, transparent 50%),
      radial-gradient(at 85% 15%, #e0c3fc 0px, transparent 50%),
      radial-gradient(at 75% 85%, #a1c4fd 0px, transparent 50%),
      radial-gradient(at 20% 90%, #fbc2eb 0px, transparent 50%),
      linear-gradient(135deg, #dfe9f3 0%, #c9d6ff 100%)`,
  },
  {
    id: 'ocean',
    get name() {
      return t('wp.ocean' as MessageKey);
    },
    css: `radial-gradient(at 80% 10%, #0f9b8e 0px, transparent 50%),
      radial-gradient(at 15% 30%, #1e3c72 0px, transparent 55%),
      radial-gradient(at 70% 90%, #00b4db 0px, transparent 45%),
      radial-gradient(at 10% 95%, #0083b0 0px, transparent 45%),
      linear-gradient(180deg, #021b2b 0%, #04293a 100%)`,
  },
  {
    id: 'sakura',
    get name() {
      return t('wp.sakura' as MessageKey);
    },
    light: true,
    css: `radial-gradient(at 18% 20%, #ffd1dc 0px, transparent 50%),
      radial-gradient(at 82% 18%, #ffb7c5 0px, transparent 50%),
      radial-gradient(at 70% 85%, #f8a5c2 0px, transparent 50%),
      radial-gradient(at 15% 85%, #ffe3e3 0px, transparent 50%),
      linear-gradient(135deg, #fff0f3 0%, #ffd6e0 100%)`,
  },
  {
    id: 'forest',
    get name() {
      return t('wp.forest' as MessageKey);
    },
    css: `radial-gradient(at 20% 20%, #5a9e6f 0px, transparent 50%),
      radial-gradient(at 85% 25%, #2c5e4f 0px, transparent 50%),
      radial-gradient(at 70% 85%, #a3c97a 0px, transparent 45%),
      radial-gradient(at 10% 90%, #1d4d3a 0px, transparent 50%),
      linear-gradient(160deg, #0f2a22 0%, #24453a 100%)`,
  },
  {
    id: 'dune',
    get name() {
      return t('wp.dune' as MessageKey);
    },
    css: `radial-gradient(at 20% 15%, #f7c59f 0px, transparent 50%),
      radial-gradient(at 85% 20%, #e8a87c 0px, transparent 50%),
      radial-gradient(at 60% 90%, #c06c4b 0px, transparent 55%),
      radial-gradient(at 10% 85%, #d98f5f 0px, transparent 45%),
      linear-gradient(170deg, #5b3a29 0%, #a0674b 100%)`,
  },
  {
    id: 'midnight',
    get name() {
      return t('wp.midnight' as MessageKey);
    },
    css: `radial-gradient(at 25% 20%, #2a2a72 0px, transparent 50%),
      radial-gradient(at 80% 30%, #3a1c71 0px, transparent 50%),
      radial-gradient(at 50% 95%, #1c3d5a 0px, transparent 55%),
      linear-gradient(180deg, #07070f 0%, #12122a 100%)`,
  },
  {
    id: 'citrus',
    get name() {
      return t('wp.citrus' as MessageKey);
    },
    css: `radial-gradient(at 15% 20%, #f9d423 0px, transparent 50%),
      radial-gradient(at 85% 20%, #ff4e50 0px, transparent 50%),
      radial-gradient(at 70% 90%, #fc913a 0px, transparent 50%),
      radial-gradient(at 15% 90%, #f5af19 0px, transparent 50%),
      linear-gradient(135deg, #f12711 0%, #f5af19 100%)`,
  },
  {
    id: 'glacier',
    get name() {
      return t('wp.glacier' as MessageKey);
    },
    light: true,
    css: `radial-gradient(at 20% 15%, #e0f7fa 0px, transparent 50%),
      radial-gradient(at 85% 20%, #b2ebf2 0px, transparent 50%),
      radial-gradient(at 65% 90%, #80deea 0px, transparent 50%),
      radial-gradient(at 10% 85%, #c5cae9 0px, transparent 50%),
      linear-gradient(160deg, #e8f4f8 0%, #b8d8e8 100%)`,
  },
  {
    id: 'graphite',
    get name() {
      return t('wp.graphite' as MessageKey);
    },
    css: `radial-gradient(at 20% 10%, #434343 0px, transparent 50%),
      radial-gradient(at 90% 80%, #2c3e50 0px, transparent 55%),
      linear-gradient(160deg, #141414 0%, #232526 100%)`,
  },
  {
    id: 'lavender',
    get name() {
      return t('wp.lavender' as MessageKey);
    },
    css: `radial-gradient(at 15% 20%, #b993d6 0px, transparent 50%),
      radial-gradient(at 85% 15%, #8ca6db 0px, transparent 50%),
      radial-gradient(at 70% 90%, #6f5ea8 0px, transparent 50%),
      radial-gradient(at 10% 85%, #d4a5d9 0px, transparent 45%),
      linear-gradient(135deg, #4b3f72 0%, #7a6fb0 100%)`,
  },
];

const unsplash = (id: string, w = 2560) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

export interface PhotoPreset {
  id: string;
  name: string;
  url: string;
  thumb: string;
}

const PHOTO_IDS: Array<[string, string]> = [
  ['1506905925346-21bda4d32df4', '云海群山'],
  ['1470071459604-3b5ec3a7fe05', '雾中山谷'],
  ['1501785888041-af3ef285b470', '湖光山色'],
  ['1519681393784-d120267933ba', '雪山星空'],
  ['1469474968028-56623f02e42e', '晨光'],
  ['1441974231531-c6227db76b6e', '森林'],
  ['1507525428034-b723cf961d3e', '海滩'],
  ['1464822759023-fed622ff2c3b', '山峦'],
  ['1472214103451-9374bd1c798e', '绿野'],
  ['1475924156734-496f6cac6ec1', '落日'],
  ['1433086966358-54859d0ed716', '瀑布'],
  ['1493246507139-91e8fad9978e', '静湖'],
];

export const PHOTOS: PhotoPreset[] = PHOTO_IDS.map(([id], i) => ({
  id,
  get name() {
    return t(`photo.${i}` as MessageKey);
  },
  url: unsplash(id),
  thumb: unsplash(id, 400),
}));

export function gradientById(id: string): GradientPreset {
  return GRADIENTS.find((g) => g.id === id) ?? GRADIENTS[0]!;
}

export const SOLID_COLORS = [
  '#1c1c1e',
  '#2b2d42',
  '#264653',
  '#2a9d8f',
  '#e9c46a',
  '#f4a261',
  '#e76f51',
  '#6d597a',
  '#b5838d',
  '#f1faee',
  '#a8dadc',
  '#457b9d',
];

export const DEFAULT_WALLPAPER: Wallpaper = { type: 'gradient', value: 'tide' };

/* ───────── 动态壁纸（程序生成，零网络） ───────── */

export type LiveId = 'flow' | 'stars' | 'aurora' | 'snow';

export interface LivePreset {
  id: LiveId;
  name: string;
  /** 静态底色：首帧快照、缩略图底、减少动态效果时使用 */
  base: string;
}

const live = (id: LiveId, base: string): LivePreset => ({
  id,
  get name() {
    return t(`live.${id}` as MessageKey);
  },
  base,
});

export const LIVES: LivePreset[] = [
  live('flow', 'linear-gradient(160deg,#1a1446 0%,#0b1437 100%)'),
  live('stars', 'radial-gradient(ellipse at 50% 120%,#1b2a58 0%,#070b1a 60%,#03050d 100%)'),
  live('aurora', 'linear-gradient(180deg,#020617 0%,#0b1d33 60%,#0f2a3d 100%)'),
  live('snow', 'linear-gradient(180deg,#22314d 0%,#3d5375 60%,#6f86a6 100%)'),
];

export const liveById = (id: string) => LIVES.find((l) => l.id === id) ?? LIVES[0]!;

/** 根据地址判断是不是视频 */
export const isVideoUrl = (url: string) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url);

export interface WallpaperPreset {
  key: string;
  wallpaper: Wallpaper;
  label: string;
  background?: string;
  live?: LiveId;
  image?: string;
}

/** 收藏只引用内置壁纸 ID，图片地址始终从本地目录读取。 */
export function wallpaperPresets(): WallpaperPreset[] {
  return [
    ...GRADIENTS.map((g) => ({
      key: 'wall:gradient:' + g.id,
      wallpaper: { type: 'gradient' as const, value: g.id },
      label: g.name,
      background: g.css,
    })),
    ...LIVES.map((l) => ({
      key: 'wall:live:' + l.id,
      wallpaper: { type: 'live' as const, value: l.id },
      label: l.name,
      background: l.base,
      live: l.id,
    })),
    {
      key: 'wall:bing:today',
      wallpaper: { type: 'bing', value: 'today' },
      label: t('set.bing'),
      background: 'linear-gradient(135deg,#0c8484,#22b3a5)',
    },
    ...PHOTOS.map((p) => ({
      key: 'wall:photo:' + p.id,
      wallpaper: { type: 'photo' as const, value: p.url },
      label: p.name,
      image: p.thumb,
    })),
  ];
}

/* ───────── 每日轮换 ───────── */

/** 本地日期的「第几天」（按本地时区过零点切换） */
export function dayNumber(d = new Date()): number {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000);
}

/**
 * 每日轮换：在收藏或当前壁纸所属的类别里按日期选一张。
 * 纯函数、按日期确定——同一天所有标签页一致，也不需要改写设置（不会触发同步）。
 * 必应本来就每天更新；纯色、上传、自定义地址不轮换。
 */
export function rotateWallpaper(wp: Wallpaper, day: number, favorites?: string[]): Wallpaper {
  const pick = <T>(list: T[]) => list[((day % list.length) + list.length) % list.length]!;
  if (favorites) {
    const saved = wallpaperPresets().filter((p) => favorites.includes(p.key));
    return saved.length ? pick(saved).wallpaper : wp;
  }
  switch (wp.type) {
    case 'gradient':
      return { type: 'gradient', value: pick(GRADIENTS).id };
    case 'photo':
      return { type: 'photo', value: pick(PHOTOS).url };
    case 'live':
      return { type: 'live', value: pick(LIVES).id };
    default:
      return wp;
  }
}
