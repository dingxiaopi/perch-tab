/**
 * 从 App Store 搜索应用图标（用户在编辑图标时主动搜索才会请求）。
 * iTunes Search API：免费、无需 key、支持 CORS；图片 CDN（mzstatic）也允许跨域读取。
 */
import { getLang } from '@/i18n';

export interface AppResult {
  id: number;
  name: string;
  seller: string;
  /** 原始图标地址（512px） */
  artwork: string;
}

/** mzstatic 图标地址换尺寸 / 格式：bb = 满铺正方形（不带圆角） */
export const artworkAt = (url: string, size: number, ext: 'webp' | 'png' = 'webp') =>
  url.replace(/\/[^/]+$/, `/${size}x${size}bb.${ext}`);

export async function searchApps(term: string, signal?: AbortSignal): Promise<AppResult[]> {
  const q = term.trim();
  if (!q) return [];
  const country = getLang() === 'zh' ? 'cn' : 'us';
  const url = `https://itunes.apple.com/search?${new URLSearchParams({
    term: q,
    country,
    entity: 'software',
    limit: '12',
  })}`;
  const res = await fetch(url, { signal, credentials: 'omit' });
  if (!res.ok) throw new Error(String(res.status));
  const data = (await res.json()) as {
    results: Array<{
      trackId: number;
      trackName: string;
      sellerName: string;
      artworkUrl512?: string;
    }>;
  };
  return data.results
    .filter((r) => r.artworkUrl512)
    .map((r) => ({
      id: r.trackId,
      name: r.trackName,
      seller: r.sellerName,
      artwork: r.artworkUrl512!,
    }));
}

/**
 * 把图标转成 128px 的 dataURL 存进本地：离线可用、不依赖苹果 CDN，
 * 约 6–10KB（localStorage 空间有限，不存大图）。
 */
export async function iconToDataUrl(artwork: string, size = 128): Promise<string> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = artworkAt(artwork, size * 2);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = size;
  c.getContext('2d')!.drawImage(img, 0, 0, size, size);
  const webp = c.toDataURL('image/webp', 0.9);
  // 极少数环境不支持编码 webp，会退回 png
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
}
