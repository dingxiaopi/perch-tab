import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import {
  dayNumber,
  gradientById,
  rotateWallpaper,
  isVideoUrl,
  liveById,
  type LiveId,
  type Wallpaper as WP,
} from '@/data/wallpapers';
import { activeGroup, useDesktop } from '@/store/desktop';
import { backgroundPalette, dominantHue } from '@/lib/wallColor';
import { idbGet } from '@/lib/idb';
import { isExtension } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';

// 动态壁纸按需加载：只用静态壁纸的人不下载这部分代码
const LiveWallpaper = lazy(() => import('./LiveWallpaper'));

interface Layer {
  hue?: number;
  light: boolean;
  key: string;
  /** CSS background 值（动态 / 视频壁纸时作为底色） */
  bg: string;
  grain: boolean;
  live?: LiveId;
  video?: string;
}

interface Resolved {
  bg: string;
  image?: string;
  grain: boolean;
  light?: boolean;
  live?: LiveId;
  video?: string;
  /** 需要在换壁纸后释放的 blob: 地址 */
  objectUrl?: string;
}

async function resolveBing(): Promise<string> {
  try {
    const res = await fetch(
      'https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=zh-CN',
    );
    const data = (await res.json()) as { images: Array<{ urlbase: string }> };
    const base = data.images[0]?.urlbase;
    if (base) return `https://www.bing.com${base}_UHD.jpg`;
  } catch {
    /* 网页模式下有跨域限制，走公共镜像 */
  }
  return isExtension
    ? 'https://www.bing.com/th?id=OHR.BingWallpaper_UHD.jpg'
    : 'https://bing.img.run/uhd.php';
}

async function resolve(wp: WP): Promise<Resolved> {
  switch (wp.type) {
    case 'gradient': {
      const g = gradientById(wp.value);
      return { bg: g.css, grain: true, light: g.light };
    }
    case 'color':
      return { bg: wp.value, grain: true };
    case 'upload': {
      const blob = await idbGet(wp.value);
      if (!blob) return { bg: gradientById('aurora').css, grain: true };
      const url = URL.createObjectURL(blob);
      if (blob.type.startsWith('video/'))
        return { bg: '#000', video: url, grain: false, objectUrl: url };
      return {
        bg: `center / cover no-repeat url("${url}")`,
        image: url,
        grain: false,
        objectUrl: url,
      };
    }
    case 'bing': {
      const url = await resolveBing();
      return { bg: `center / cover no-repeat url("${url}")`, image: url, grain: false };
    }
    case 'live': {
      const l = liveById(wp.value);
      return { bg: l.base, live: l.id, grain: false };
    }
    default:
      if (isVideoUrl(wp.value)) return { bg: '#000', video: wp.value, grain: false };
      return { bg: `center / cover no-repeat url("${wp.value}")`, image: wp.value, grain: false };
  }
}

function preload(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => res(img);
    img.onerror = () => {
      // 不支持 CORS 的图源：退回不带 crossOrigin 的加载（只是拿不到缩略图）
      const plain = new Image();
      plain.onload = () => res(plain);
      plain.onerror = rej;
      plain.src = src;
    };
    img.src = src;
  });
}

/** 极小缩略图 + 平均亮度：用于首帧快照和判断壁纸明暗 */
function analyze(img: HTMLImageElement): { thumb?: string; luminance?: number; hue?: number } {
  try {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 18;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, 32, 18);
    const d = ctx.getImageData(0, 0, 32, 18).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4)
      sum += 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;
    return {
      hue: dominantHue(d),
      thumb: c.toDataURL('image/jpeg', 0.6),
      luminance: sum / (d.length / 4) / 255,
    };
  } catch {
    return {};
  }
}

function saveSnapshot(bg: string) {
  try {
    localStorage.setItem(
      'lifetab:snapshot',
      JSON.stringify({ bg, theme: document.documentElement.dataset.theme }),
    );
  } catch {
    /* noop */
  }
}

/** 本地日期的第几天；跨过零点时更新 */
function useDayNumber(enabled: boolean) {
  const [day, setDay] = useState(() => dayNumber());
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
      timer = setTimeout(() => {
        setDay(dayNumber());
        schedule();
      }, next.getTime() - now.getTime());
    };
    setDay(dayNumber());
    schedule();
    return () => clearTimeout(timer);
  }, [enabled]);
  return day;
}

export function Wallpaper() {
  const chosen = useSettings((s) => s.wallpaper);
  const favorites = useSettings((s) => (s.wallpaperFavoritesOnly ? s.favorites : undefined));
  const daily = useSettings((s) => s.wallpaperDaily);
  const gradient = useDesktop((s) => activeGroup(s).gradient);

  const day = useDayNumber(daily && !gradient);
  const rotated: WP = gradient
    ? { type: 'gradient', value: gradient }
    : daily
      ? rotateWallpaper(chosen, day, favorites)
      : chosen;
  // 用类型 + 值做依赖：轮换每次都返回新对象，直接依赖对象会反复重新加载
  const wallpaper = useMemo(() => rotated, [rotated.type, rotated.value]);
  const blur = useSettings((s) => s.wallpaperBlur);
  const dim = useSettings((s) => s.wallpaperDim);
  return <WallpaperBackdrop wallpaper={wallpaper} blur={blur} dim={dim} />;
}

/** 预览复用桌面的渲染和亮度检测。只有正式壁纸可以写首帧快照和全局配色。 */
export function WallpaperBackdrop({
  wallpaper,
  blur,
  dim,
  onPreview,
}: {
  wallpaper: WP;
  blur: number;
  dim: number;
  onPreview?: (state: 'ready' | 'failed') => void;
}) {
  const adaptive = useSettings((s) => s.adaptiveColor);
  const focusBlur = useSettings((s) => s.focusBlur) && !onPreview;
  const searchFocused = useUI((s) => s.searchFocused);
  const [layer, setLayer] = useState<Layer | null>(null);
  const objectUrl = useRef<string | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    const key = `${wallpaper.type}:${wallpaper.value}`;
    void (async () => {
      const r = await resolve(wallpaper);
      if (!alive) {
        if (r.objectUrl) URL.revokeObjectURL(r.objectUrl);
        return;
      }
      // 旧壁纸淡出完成后再释放它的 blob 地址
      const prev = objectUrl.current;
      objectUrl.current = r.objectUrl;
      if (prev) setTimeout(() => URL.revokeObjectURL(prev), 2000);
      const palette = r.image ? undefined : backgroundPalette(r.bg);
      let light = r.light ?? palette?.light ?? false;
      let hue = palette?.hue;
      if (r.image) {
        try {
          const img = await preload(r.image);
          if (!alive) return;
          const a = analyze(img);
          hue = a.hue;
          if (a.luminance !== undefined) light = a.luminance > 0.62;
          if (!onPreview)
            saveSnapshot(a.thumb ? `center / cover no-repeat url("${a.thumb}")` : '#111');
        } catch {
          if (!alive) return;
          if (onPreview) {
            onPreview('failed');
            return;
          }
        }
      } else {
        if (!onPreview) saveSnapshot(r.bg);
      }
      if (onPreview) onPreview('ready');
      else document.documentElement.dataset.wall = light ? 'light' : 'dark';
      setLayer({ key, hue, light, bg: r.bg, grain: r.grain, live: r.live, video: r.video });
    })();
    return () => {
      alive = false;
    };
  }, [wallpaper, onPreview]);

  const hue = layer?.hue;
  useEffect(() => {
    if (onPreview || !adaptive || hue === undefined) return;
    const root = document.documentElement;
    root.style.setProperty('--wall-hue', String(hue));
    root.dataset.adaptive = 'true';
    return () => {
      delete root.dataset.adaptive;
      root.style.removeProperty('--wall-hue');
    };
  }, [adaptive, hue, onPreview]);
  const effectiveDim = adaptive && layer?.light ? Math.max(26, dim) : dim;
  const effectiveBlur = blur + (focusBlur && searchFocused ? 18 : 0);

  return (
    <div
      className={
        onPreview
          ? 'pointer-events-none absolute inset-0 overflow-hidden'
          : 'pointer-events-none fixed inset-0 -z-10 overflow-hidden'
      }
      aria-hidden
    >
      <AnimatePresence initial={false}>
        {layer && (
          <motion.div
            key={layer.key}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.6, delay: 0.2 } }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          >
            <div
              className="absolute inset-0 transition-[filter,transform] duration-500 ease-out-expo"
              style={{
                background: layer.bg,
                filter: effectiveBlur ? `blur(${effectiveBlur}px)` : undefined,
                transform: effectiveBlur ? 'scale(1.08)' : 'scale(1)',
              }}
            >
              {layer.live && (
                <Suspense fallback={null}>
                  <LiveWallpaper id={layer.live} />
                </Suspense>
              )}
              {layer.video && <VideoLayer src={layer.video} />}
            </div>
            {layer.grain && <div className="grain absolute inset-0" />}
          </motion.div>
        )}
      </AnimatePresence>
      <div
        className="absolute inset-0 bg-black transition-opacity duration-500"
        style={{ opacity: (effectiveDim + (searchFocused && focusBlur ? 10 : 0)) / 100 }}
      />
      {/* 底部渐暗，保证标签文字在亮壁纸上可读 */}
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/20 to-transparent" />
    </div>
  );
}

/** 视频壁纸：静音循环；标签页在后台时暂停，省电 */
function VideoLayer({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sync = () => {
      if (still || document.visibilityState !== 'visible') v.pause();
      else void v.play().catch(() => {});
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [src]);
  return (
    <video
      ref={ref}
      src={src}
      muted
      loop
      playsInline
      autoPlay
      className="absolute inset-0 size-full object-cover"
    />
  );
}
