import type { LucideIcon } from 'lucide-react';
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

/** 还没有内容时的卡片：彩色图标、一句说明，右下角用同一个图标做底纹 */
export function WidgetEmpty({
  icon: Icon,
  tint,
  glass,
  className,
  children,
}: {
  icon: LucideIcon;
  /** 图标底色，深色即可，图标固定为白色 */
  tint: string;
  glass?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <WidgetShell
      glass={glass}
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 p-3.5 text-center',
        className,
      )}
    >
      <Icon
        aria-hidden
        strokeWidth={1.2}
        className="pointer-events-none absolute -bottom-9 -right-8 size-[112px] -rotate-12 opacity-[0.07]"
      />
      <span
        aria-hidden
        className="relative grid size-[46px] shrink-0 place-items-center rounded-[15px] text-white shadow-[0_8px_18px_-8px_rgb(0_0_0/0.6),inset_0_1px_0_rgb(255_255_255/0.35)]"
        style={{ background: tint }}
      >
        <Icon size={23} strokeWidth={1.9} />
      </span>
      <span className="relative text-balance text-[12.5px] font-medium leading-[1.45]">
        {children}
      </span>
    </WidgetShell>
  );
}
