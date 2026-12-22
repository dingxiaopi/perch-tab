import { encode, QrCodeDataType } from 'uqr';
import { defineConfig } from '../define';

export const SHAPES = ['square', 'rounded', 'dots'] as const;
export type Shape = (typeof SHAPES)[number];

/** 前景 [起, 止] 和底色。前景都足够深，保证手机能扫 */
export const COLORS = {
  ink: ['#111827', '#111827', '#ffffff'],
  ocean: ['#1d4ed8', '#0e7490', '#f4f9ff'],
  violet: ['#6d28d9', '#be185d', '#fcf8ff'],
  forest: ['#166534', '#0f766e', '#f4fbf7'],
  sunset: ['#c2410c', '#be123c', '#fff9f4'],
  coffee: ['#5b3a1e', '#7c4a21', '#fdf9f0'],
} as const satisfies Record<string, [string, string, string]>;
export type Color = keyof typeof COLORS;
export const COLOR_NAMES = Object.keys(COLORS) as Color[];

export interface QrStyle {
  shape: Shape;
  color: Color;
  /** 中心的文字或表情，最多两个字 */
  center: string;
}
export interface QrConfig extends QrStyle {
  text: string;
}
export const MAX_TEXT = 1000;

/** 按看到的字数截断，不会切开一个表情 */
export const cutCenter = (text: string) =>
  Array.from(new Intl.Segmenter().segment(text.trim()), (x) => x.segment)
    .slice(0, 2)
    .join('');

export const qrConfig = defineConfig<QrConfig>({
  kind: 'qrcode',
  scope: 'shared',
  initial: () => ({ text: '', shape: 'rounded', color: 'ink', center: '' }),
  read: (raw) => {
    const x = raw as Partial<QrConfig> | null;
    if (typeof x?.text !== 'string') return null;
    return {
      text: x.text.slice(0, MAX_TEXT),
      shape: SHAPES.includes(x.shape!) ? x.shape! : 'rounded',
      color: COLOR_NAMES.includes(x.color!) ? x.color! : 'ink',
      center: typeof x.center === 'string' ? cutCenter(x.center) : '',
    };
  },
});

/** 四周留白是规范要求，少了部分手机扫不出来 */
export const QUIET = 4;
const EYE = 7;

/** 圆角矩形。radii 依次为左上、右上、右下、左下 */
function rect(x: number, y: number, w: number, h: number, radii: number | number[]): string {
  const [a, b, c, d] = typeof radii === 'number' ? [radii, radii, radii, radii] : radii;
  const arc = (r: number, dx: number, dy: number) => (r ? `a${r} ${r} 0 0 1 ${dx} ${dy}` : '');
  return (
    `M${x + a!} ${y}H${x + w - b!}${arc(b!, b!, b!)}V${y + h - c!}${arc(c!, -c!, c!)}` +
    `H${x + d!}${arc(d!, -d!, -d!)}V${y + a!}${arc(a!, a!, -a!)}z`
  );
}

const EYE_RADII: Record<Shape, [number, number, number]> = {
  square: [0, 0, 0],
  rounded: [2, 1.2, 0.9],
  dots: [3.5, 2.5, 1.5],
};

/** 二维码图案，单位是格。at 返回某格是否为黑 */
function modulesPath(
  size: number,
  at: (x: number, y: number) => boolean,
  shape: Shape,
  solid: (x: number, y: number) => boolean,
): string {
  const parts: string[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (!at(x, y)) continue;
      if (shape === 'dots' && !solid(x, y)) {
        // 间隙再大，放大后的图片会有识别程序读不出来
        parts.push(rect(x + 0.02, y + 0.02, 0.96, 0.96, 0.48));
        continue;
      }
      const [up, right, down, left] = [at(x, y - 1), at(x + 1, y), at(x, y + 1), at(x - 1, y)];
      const r = shape === 'rounded' ? 0.45 : 0;
      // 相邻的格子稍微重叠，避免缩放后出现细缝
      const over = 0.03;
      parts.push(
        rect(x, y, 1 + (right ? over : 0), 1 + (down ? over : 0), [
          up || left ? 0 : r,
          up || right ? 0 : r,
          down || right ? 0 : r,
          down || left ? 0 : r,
        ]),
      );
    }
  return parts.join('');
}

const escapeXml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\ud800-\udfff]/gu, '');

/** 生成 SVG 源码。内容超出二维码容量时返回 null */
export function qrSvg(text: string, { shape, color, center }: QrStyle): string | null {
  let qr;
  try {
    // 中心放文字会挡住一部分，用最高的容错补回来
    qr = encode(text, { ecc: center ? 'H' : 'M', border: QUIET, minVersion: center ? 3 : 1 });
  } catch {
    return null;
  }
  const { size, data, types } = qr;
  const [from, to, paper] = COLORS[color];
  const last = size - QUIET - EYE;
  const eyes: [number, number][] = [
    [QUIET, QUIET],
    [last, QUIET],
    [QUIET, last],
  ];
  // 中间留白的边长与总格数奇偶一致，才能正好居中。约占数据区边长的五分之一
  const wanted = Math.round((size - QUIET * 2) * 0.22);
  const hole = center ? wanted + ((size - wanted) % 2) : 0;
  const start = (size - hole) / 2;
  const at = (x: number, y: number) =>
    !!data[y]?.[x] &&
    !eyes.some(([ex, ey]) => x >= ex && x < ex + EYE && y >= ey && y < ey + EYE) &&
    !(x >= start && x < start + hole && y >= start && y < start + hole);
  const [outer, gap, inner] = EYE_RADII[shape];
  const eyePath = eyes
    .map(
      ([x, y]) =>
        rect(x, y, EYE, EYE, outer) +
        rect(x + 1, y + 1, 5, 5, gap) +
        rect(x + 2, y + 2, 3, 3, inner),
    )
    .join('');
  const chars = Array.from(new Intl.Segmenter().segment(center)).length;
  const label = center
    ? `<text x="${size / 2}" y="${size / 2}" fill="url(#g)" font-family="system-ui,sans-serif" font-weight="700" font-size="${(hole * 0.86) / (chars > 1 ? 1.75 : 1)}" text-anchor="middle" dominant-baseline="central">${escapeXml(center)}</text>`
    : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 ${size} ${size}">` +
    `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${size}" y2="${size}">` +
    `<stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
    `<path fill="${paper}" d="M0 0h${size}v${size}H0z"/>` +
    `<path fill="url(#g)" fill-rule="evenodd" d="${eyePath}"/>` +
    `<path fill="url(#g)" d="${modulesPath(size, at, shape, (x, y) => types[y]![x] === QrCodeDataType.Alignment)}"/>${label}</svg>`
  );
}

export const svgUrl = (svg: string) => 'data:image/svg+xml,' + encodeURIComponent(svg);

/** 下载和复制用的图片，与界面上看到的一致 */
export async function qrPng(svg: string): Promise<Blob> {
  const image = new Image();
  image.src = svgUrl(svg);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  canvas.getContext('2d')!.drawImage(image, 0, 0, 1024, 1024);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no image'))), 'image/png'),
  );
}
