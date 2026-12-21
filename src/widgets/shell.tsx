import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** 组件卡片外壳：材质跟随「组件风格」设置，圆角跟随图标圆角 */
export function WidgetShell({
  children,
  className,
  style,
  plain,
  glass,
}: {
  children?: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  /** 自带背景（如天气、便签），不使用通用材质 */
  plain?: boolean;
  /** 跟随默认毛玻璃时的底色。选了浅色、深色或渐变配色时不生效 */
  glass?: string;
}) {
  return (
    <div
      className={cn(
        'relative size-full overflow-hidden',
        plain
          ? 'shadow-[0_8px_30px_-12px_rgb(0_0_0/0.35),inset_0_0_0_0.5px_rgb(255_255_255/0.15)]'
          : 'wcard',
        className,
      )}
      style={{
        borderRadius: 'var(--wradius, 22px)',
        ...(glass && { ['--card-glass' as string]: glass }),
        ...style,
      }}
    >
      {children}
    </div>
  );
}
