import { memo, useEffect, useRef, useState } from 'react';
import {
  Puzzle,
  Bookmark,
  History,
  Settings,
  Sparkles,
  Cloud,
  FileText,
  Mail,
  Send,
  BookOpen,
  type LucideIcon,
} from 'lucide-react';
import { fin, whale } from '@/data/perchMarks';
import { perchIcon } from '@/lib/perchIcons';
import { lookupBrand } from '@/data/sites';
import { brandPath, faviconUrl, iconLetters, isLightColor, letterGradient } from '@/lib/icons';
import { hostOf } from '@/lib/url';
import { useSettings, type IconStyle } from '@/store/settings';
import { cn } from '@/lib/utils';
import type { SiteIcon as SiteIconSpec } from '@/store/types';

interface Props {
  name: string;
  url: string;
  icon: SiteIconSpec;
  previewStyle?: IconStyle;
  onImageError?: () => void;
  onImageLoad?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 网站图标。外层容器尺寸由父级决定（填满），圆角取 --radius。
 * 文字、图片和自选底色优先。只有自动图标使用全局风格。
 */
export const SiteIcon = memo(function SiteIcon({
  name,
  url,
  icon,
  previewStyle,
  className,
  style,
  onImageError,
  onImageLoad,
}: Props) {
  const base = cn('relative size-full overflow-hidden select-none', className);
  const radius: React.CSSProperties = { borderRadius: 'var(--radius)', ...style };

  if (icon.mode === 'text') {
    return (
      <TextTile
        text={icon.text || iconLetters(name, 2)}
        bg={icon.bg}
        seed={url}
        className={base}
        style={radius}
      />
    );
  }
  if (icon.mode === 'image' && icon.src) {
    return (
      <ImageTile
        key={icon.src}
        onImageError={onImageError}
        onImageLoad={onImageLoad}
        src={icon.src}
        bg={icon.bg}
        name={name}
        url={url}
        className={base}
        style={radius}
      />
    );
  }
  return (
    <AutoTile
      previewStyle={previewStyle}
      key={url}
      name={name}
      url={url}
      bg={icon.bg}
      className={base}
      style={radius}
    />
  );
});

function TextTile({
  text,
  bg,
  seed,
  className,
  style,
}: {
  text: string;
  bg?: string;
  seed: string;
  className: string;
  style: React.CSSProperties;
}) {
  const light = bg ? isLightColor(bg) : false;
  const len = [...text].length;
  // 用 container query 单位让文字随图标尺寸等比缩放
  const fs = len <= 1 ? 46 : len === 2 ? 34 : len === 3 ? 26 : 21;
  return (
    <div
      className={cn(className, 'flex items-center justify-center [container-type:size]')}
      style={{ background: bg ?? letterGradient(seed), ...style }}
    >
      <span
        className="font-display font-semibold leading-none tracking-tight"
        style={{ fontSize: `${fs}cqw`, color: light ? 'rgb(0 0 0 / 0.78)' : '#fff' }}
      >
        {text}
      </span>
      <Sheen />
    </div>
  );
}

function ImageTile({
  src,
  onImageError,
  onImageLoad,
  bg,
  name,
  url,
  className,
  style,
}: {
  src: string;
  onImageError?: () => void;
  onImageLoad?: () => void;
  bg?: string;
  name: string;
  url: string;
  className: string;
  style: React.CSSProperties;
}) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return <TextTile text={iconLetters(name)} seed={url} className={className} style={style} />;
  return (
    <div className={className} style={{ background: bg ?? '#fff', ...style }}>
      <img
        src={src}
        onLoad={onImageLoad}
        alt=""
        draggable={false}
        className="size-full object-cover"
        onError={() => {
          setFailed(true);
          onImageError?.();
        }}
      />
    </div>
  );
}

// 没有本地图标包时，也能按用途分辨常用工具；手动指定的图标始终优先。
const toolSymbols: Partial<Record<string, LucideIcon>> = {
  'QQ 邮箱': Mail,
  百度网盘: Cloud,
  腾讯文档: FileText,
  飞书: Send,
  语雀: BookOpen,
  扩展管理: Puzzle,
  书签管理: Bookmark,
  历史记录: History,
  浏览器设置: Settings,
  WorkBuddy: Sparkles,
};

function AutoTile({
  previewStyle,
  name,
  url,
  bg,
  className,
  style,
}: {
  name: string;
  url: string;
  previewStyle?: IconStyle;
  bg?: string;
  className: string;
  style: React.CSSProperties;
}) {
  const brand = lookupBrand(hostOf(url));
  const path = brandPath(brand?.slug);
  const [favFailed, setFavFailed] = useState(false);
  const [appFailed, setAppFailed] = useState(false);
  const iconStyle = useSettings((s) => previewStyle ?? s.iconStyle);
  const color = bg ?? brand?.color;

  if (!bg && (iconStyle === 'glass' || iconStyle === 'mono')) {
    const stencil = brand?.name && perchIcon(brand.name, 'stencil');
    return (
      <div
        className={cn(className, 'site-symbol')}
        data-icon-style={iconStyle}
        data-preview={previewStyle ? true : undefined}
        style={{ '--site-color': brand?.color ?? '#8ba9d5', ...style } as React.CSSProperties}
      >
        {stencil ? (
          <span aria-hidden style={{ maskImage: `url("${stencil}")` }} />
        ) : path ? (
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d={path} />
          </svg>
        ) : (
          <b className="font-display">{iconLetters(brand?.name ?? name)}</b>
        )}
      </div>
    );
  }

  // 保留开发者本机图标包的优先级。简约样式与自选底色沿用原来的渲染链。
  if (iconStyle === 'app' && brand?.name && !bg) {
    const src = (!appFailed && brand.appIcon) || perchIcon(brand.name);
    if (src) {
      return (
        <div className={className} style={style}>
          <img
            src={src}
            alt=""
            draggable={false}
            className="size-full object-cover"
            onError={brand.appIcon && !appFailed ? () => setAppFailed(true) : undefined}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] ring-inset ring-1 ring-white/15"
          />
        </div>
      );
    }
  }

  // 1) 品牌矢量
  if (path && color) {
    const glyphColor = brand?.light || isLightColor(color) ? 'rgb(0 0 0 / 0.82)' : '#fff';
    return (
      <div
        className={cn(className, 'flex items-center justify-center')}
        style={{ background: color, ...style }}
      >
        <svg
          viewBox="0 0 24 24"
          className={iconStyle === 'app' ? 'size-[66%]' : 'size-[54%]'}
          fill={glyphColor}
          aria-hidden
        >
          <path d={path} />
        </svg>
        <Sheen />
      </div>
    );
  }
  const symbol = brand?.name;
  if (symbol && !bg && (symbol === 'DeepSeek' || Object.hasOwn(toolSymbols, symbol))) {
    const Icon = toolSymbols[symbol];
    const large = iconStyle === 'app';
    return (
      <div
        className={cn(className, 'grid place-items-center')}
        style={{
          background: large && !Icon ? '#fff' : color,
          color: large && !Icon ? color : '#fff',
          ...style,
        }}
      >
        {Icon ? (
          <Icon aria-hidden className={large ? 'size-[60%]' : 'size-1/2'} strokeWidth={2.2} />
        ) : (
          <svg
            viewBox="0 0 48 40"
            fill="currentColor"
            aria-hidden
            className={large ? 'w-[78%]' : 'w-[60%]'}
          >
            <path fillRule="evenodd" d={whale} />
            <path d={fin} />
          </svg>
        )}
        <Sheen />
      </div>
    );
  }
  // 2) favicon：已知品牌的网站（无矢量）用品牌色字母更统一；其余用白底 favicon
  const favicon = !favFailed && !brand && !bg && url && faviconUrl(url, 128);
  if (favicon) {
    return (
      <FaviconTile
        url={favicon}
        className={className}
        style={style}
        onFail={() => setFavFailed(true)}
      />
    );
  }
  // 3) 字母
  return (
    <TextTile
      text={iconLetters(brand?.name ?? name)}
      bg={color}
      seed={url}
      className={className}
      style={style}
    />
  );
}

function FaviconTile({
  url,
  className,
  style,
  onFail,
}: {
  url: string;
  className: string;
  style: React.CSSProperties;
  onFail: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const failRef = useRef(onFail);
  failRef.current = onFail;
  // 本机 favicon 加载超时后降级为文字图标
  useEffect(() => {
    if (loaded) return;
    const timer = setTimeout(() => failRef.current(), 3500);
    return () => clearTimeout(timer);
  }, [loaded]);
  return (
    <div className={cn(className, 'flex items-center justify-center bg-white')} style={style}>
      <img
        src={url}
        alt=""
        draggable={false}
        className={cn(
          'size-[62%] object-contain transition-opacity duration-200',
          loaded ? 'opacity-100' : 'opacity-0',
        )}
        onError={onFail}
        onLoad={(e) => {
          // 过小的默认图标视为失败
          if (e.currentTarget.naturalWidth > 0 && e.currentTarget.naturalWidth < 16) onFail();
          else setLoaded(true);
        }}
      />
    </div>
  );
}

/** 顶部柔光，给纯色图标一点立体感 */
function Sheen() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        borderRadius: 'inherit',
        background: 'linear-gradient(180deg, rgb(255 255 255 / 0.16) 0%, rgb(255 255 255 / 0) 46%)',
        boxShadow: 'inset 0 0 0 0.5px rgb(255 255 255 / 0.12)',
      }}
    />
  );
}
