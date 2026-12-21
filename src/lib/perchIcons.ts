import { PERCH_MARKS } from '@/data/perchMarks';
import { SITE_LIBRARY, type LibrarySite } from '@/data/sites';
import { brandPath } from './icons';

// 只从内置网站表取绘图参数。自定义名称、颜色和导入的数据都不参与 SVG 拼接。
const sites = new Map(SITE_LIBRARY.map((site) => [site.name, site]));
const cache = new Map<string, string>();

function render(site: LibrarySite, stencil: boolean): string | undefined {
  const design = PERCH_MARKS[site.name];
  const path = brandPath(site.slug);
  if (!design?.mark && !path) return;
  const [top, bottom] = design?.paper ?? [site.color, site.color];
  const ink = design?.ink ?? (site.light ? '#242337' : '#fff');
  const size = (stencil && design?.stencilSize) || design?.size || 64;
  const offset = (100 - size) / 2;
  const vector =
    path &&
    `<path transform="translate(${offset} ${offset}) scale(${size / 24})" fill="currentColor" d="${path}"/>`;
  const mark = design?.mark ?? vector;
  if (stencil) {
    const drawing = design?.stencil ?? (design?.stencilSize && vector) ?? mark;
    // 仅使用透明通道。玻璃与单色共用轮廓，材质由外层 CSS 绘制。
    return (
      'data:image/svg+xml;base64,' +
      btoa(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="128" height="128">${drawing}</svg>`,
      )
    );
  }
  // 让缩小后的标志仍然清楚。用一层偏移的同形底色代替模糊滤镜。
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 100 100">
    <defs>
      <linearGradient id="paper" x1=".28" x2=".68" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
      <radialGradient id="light" cx=".18" cy="0" r=".88"><stop stop-color="white" stop-opacity=".23"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
      <g id="logo">${mark}</g>
    </defs>
    <path fill="url(#paper)" d="M0 0H100V100H0Z"/>
    <path fill="url(#light)" d="M0 0H100V100H0Z"/>
    <use href="#logo" y="2" color="#111433" opacity=".14"/>
    <use href="#logo" color="${ink}"/>
  </svg>`;
  return 'data:image/svg+xml;base64,' + btoa(svg);
}

export function perchIcon(name: string, variant: 'glow' | 'stencil' = 'glow'): string | undefined {
  const site = sites.get(name);
  if (!site) return;
  const key = variant + ':' + name;
  const cached = cache.get(key);
  if (cached) return cached;
  const src = render(site, variant === 'stencil');
  if (src) cache.set(key, src);
  return src;
}
