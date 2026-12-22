import { useEffect, useLayoutEffect, useId, useRef, type ReactNode } from 'react';
import { AnimatePresence, m as motion, useIsPresent, PresenceContext } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { t } from '@/i18n';

/**
 * 居中弹窗。Esc 关闭、点击遮罩关闭、打开时聚焦首个可聚焦元素、Tab 焦点不出弹窗、关闭时归还焦点。
 * 由外层 AnimatePresence 控制进出场。
 */
export function Modal({
  onClose,
  onEscape,
  children,
  className,
  title,
  subtitle,
  width = 560,
  headerExtra,
  ariaLabel,
}: {
  onClose: () => void;
  onEscape?: () => void;
  children: ReactNode;
  className?: string;
  title?: ReactNode;
  subtitle?: ReactNode;
  width?: number;
  headerExtra?: ReactNode;
  /** 没有 title 的弹窗需要提供可访问名称 */
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const present = useIsPresent();
  useEscape(onEscape ?? onClose, present);
  useFocusRestore(ref, present);
  useFocusTrap(ref);

  return (
    <motion.div
      inert={!present}
      aria-hidden={!present}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <div className="absolute inset-0 bg-[#08132a]/35 backdrop-blur-[9px]" onClick={onClose} />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title !== undefined ? titleId : undefined}
        aria-label={title === undefined ? ariaLabel : undefined}
        tabIndex={-1}
        className={cn(
          'panel relative flex max-h-[min(760px,calc(100vh-32px))] w-full flex-col overflow-hidden rounded-[24px]',
          className,
        )}
        style={{ maxWidth: width }}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      >
        {title !== undefined && (
          <div className="flex shrink-0 items-start gap-3 px-6 pb-3 pt-5">
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-[18px] font-semibold tracking-[-0.01em]">
                {title}
              </h2>
              {subtitle && <p className="mt-0.5 text-[12.5px] text-muted">{subtitle}</p>}
            </div>
            {headerExtra}
            <button
              onClick={onClose}
              aria-label={t('common.close')}
              className="-mr-2 -mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-soft text-muted transition-colors hover:bg-hover hover:text-fg"
            >
              <X size={17} />
            </button>
          </div>
        )}
        {/*
         * 内容里的动画元素不参与弹窗的退场等待。否则动画引擎加载较晚时，分段按钮的滑块
         * 会让退场一直不结束，透明的弹窗留在页面上挡住桌面。回归测试见 e2e/rest.spec.ts。
         */}
        <PresenceContext.Provider value={null}>{children}</PresenceContext.Provider>
      </motion.div>
    </motion.div>
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * 焦点陷阱：Tab / Shift+Tab 在弹窗内循环。
 * 监听挂在 window 上：弹窗刚打开、焦点还没移进来时按 Tab，也会被拉回弹窗。
 */
export function trapTab(e: KeyboardEvent, root: HTMLElement | null) {
  if (e.key !== 'Tab' || !root) return;
  const list = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.closest('[inert]') && (el.offsetParent !== null || el === document.activeElement),
  );
  const cur = document.activeElement;
  if (!list.length) {
    e.preventDefault();
    root.focus();
    return;
  }
  const first = list[0]!;
  const last = list[list.length - 1]!;
  if (!root.contains(cur)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  } else if (e.shiftKey && (cur === first || cur === root)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && cur === last) {
    e.preventDefault();
    first.focus();
  }
}

function useFocusTrap(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!ref.current?.closest('[inert]')) trapTab(e, ref.current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ref]);
}

export function useEscape(fn: () => void, enabled = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // 可定制的 select 展开时，先让浏览器关闭选项面板，保留表单草稿。
        if (CSS.supports('selector(select:open)') && document.querySelector('select:open')) return;
        e.stopPropagation();
        ref.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

export function useFocusRestore(ref: React.RefObject<HTMLElement | null>, present = true) {
  useLayoutEffect(() => {
    if (!present) return;
    const root = ref.current;
    const prev = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => {
      const el = ref.current?.querySelector<HTMLElement>(
        '[data-autofocus], input:not([type=hidden]):not([type=range]), textarea',
      );
      // 已经有焦点在弹窗内（例如用户已点击）就不抢
      if (ref.current?.contains(document.activeElement)) return;
      (el ?? ref.current)?.focus({ preventScroll: true });
    }, 60);
    return () => {
      clearTimeout(timer);
      // 退出动画开始时归还焦点，避免输入框继续拦截桌面快捷键。
      const focused = document.activeElement;
      const inside = root?.contains(focused);
      if (inside && focused instanceof HTMLElement) focused.blur();
      if (inside || focused === document.body) prev?.focus?.({ preventScroll: true });
    };
  }, [ref, present]);
}

export { AnimatePresence };
