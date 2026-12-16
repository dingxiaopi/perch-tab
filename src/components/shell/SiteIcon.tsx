import { memo, useEffect, useRef, useState } from 'react';
import { lookupBrand } from '@/data/sites';
import { brandPath, faviconUrl, iconLetters, isLightColor, letterGradient } from '@/lib/icons';
import { hostOf } from '@/lib/url';
import { useSettings } from '@/store/settings';
import { cn } from '@/lib/utils';
import type { SiteIcon as SiteIconSpec } from '@/store/types';

interface Props {
  name: string;
  url: string;
  icon: SiteIconSpec;
  onImageError?: () => void;
  onImageLoad?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 网站图标。外层容器尺寸由父级决定（填满），圆角取 --radius。
 * 渲染优先级：文字 / 图片 → 官方 App 图标 → 品牌矢量 → favicon → 字母。
 */
export const SiteIcon = memo(function SiteIcon({
  name,
  url,
  icon,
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
  return <AutoTile key={url} name={name} url={url} bg={icon.bg} className={base} style={radius} />;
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

function AutoTile({
  name,
  url,
  bg,
  className,
  style,
}: {
  name: string;
  url: string;
  bg?: string;
  className: string;
  style: React.CSSProperties;
}) {
  const brand = lookupBrand(hostOf(url));
  const path = brandPath(brand?.slug);
  const [favFailed, setFavFailed] = useState(false);
  const [appFailed, setAppFailed] = useState(false);
  const iconStyle = useSettings((s) => s.iconStyle);
  const color = bg ?? brand?.color;

  // 0) 官方 App 图标（本地打包，满铺正方形，由容器统一裁圆角）；自定义了背景色时尊重用户选择
  if (iconStyle === 'app' && brand?.appIcon && !bg && !appFailed) {
    return (
      <div className={className} style={{ background: color ?? '#fff', ...style }}>
        <img
          src={brand.appIcon}
          alt=""
          draggable={false}
          decoding="async"
          className="size-full object-cover"
          onError={() => setAppFailed(true)}
        />
      </div>
    );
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
  // 2) favicon：已知品牌的网站（无矢量）用品牌色字母更统一；其余用白底 favicon
  if (!favFailed && !brand && !bg && url) {
    return (
      <FaviconTile
        url={url}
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
  // 网络受限时 favicon 服务可能长时间无响应：超时即降级为字母图标
  useEffect(() => {
    if (loaded) return;
    const timer = setTimeout(() => failRef.current(), 3500);
    return () => clearTimeout(timer);
  }, [loaded]);
  return (
    <div className={cn(className, 'flex items-center justify-center bg-white')} style={style}>
      <img
        src={faviconUrl(url, 128)}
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
