/**
 * 首次使用引导：几步轻量提示，介绍不容易被发现的交互。
 * 不遮挡页面（卡片在底部，目标元素加一圈光晕），随时可跳过；只出现一次，之后可在「关于」里重看。
 */
import { useEffect, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { t, type MessageKey } from '@/i18n';
import { cn } from '@/lib/utils';
import { useUI } from '@/store/ui';
import { create } from 'zustand';

const FLAG = 'lifetab:onboarded';

interface Step {
  title: MessageKey;
  body: MessageKey;
  /** 要高亮的元素（data-tour 属性） */
  target?: string;
}

const STEPS: Step[] = [
  { title: 'tour.1.title', body: 'tour.1.body' },
  { title: 'tour.2.title', body: 'tour.2.body' },
  { title: 'tour.3.title', body: 'tour.3.body', target: 'edit' },
  { title: 'tour.4.title', body: 'tour.4.body', target: 'search' },
];

const isDone = () => {
  try {
    return localStorage.getItem(FLAG) === '1';
  } catch {
    return true;
  }
};

export const useTour = create<{ open: boolean; start: () => void; finish: () => void }>()(
  (set) => ({
    open: false,
    start: () => set({ open: true }),
    finish: () => {
      try {
        localStorage.setItem(FLAG, '1');
      } catch {
        /* noop */
      }
      set({ open: false });
    },
  }),
);

export function Onboarding() {
  const open = useTour((s) => s.open);
  const busy = useUI(
    (s) => !!(s.modal || s.folderId || s.menu || s.searchFocused || s.standby || s.editing),
  );
  // 首次打开：等页面渲染、首屏动画结束后再出现
  useEffect(() => {
    if (isDone()) return;
    const timer = setTimeout(() => useTour.getState().start(), 1200);
    return () => clearTimeout(timer);
  }, []);
  return <AnimatePresence>{open && !busy && <Tour key="tour" />}</AnimatePresence>;
}

function Tour() {
  const [i, setI] = useState(0);
  const step = STEPS[i]!;
  const rect = useTargetRect(step.target);
  const last = i === STEPS.length - 1;
  const finish = useTour.getState().finish;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finish]);

  return (
    <>
      {rect && (
        <motion.div
          key={step.target}
          aria-hidden
          className="pointer-events-none fixed z-[75] ring-[3px] ring-white/90"
          style={{
            left: rect.left - 6,
            top: rect.top - 6,
            width: rect.width + 12,
            height: rect.height + 12,
            borderRadius: rect.radius,
          }}
          initial={{ opacity: 0, scale: 1.15 }}
          animate={{ opacity: [1, 0.55, 1], scale: 1 }}
          transition={{ opacity: { repeat: Infinity, duration: 1.6 }, scale: { duration: 0.3 } }}
        />
      )}
      <motion.div
        role="dialog"
        aria-label={t(step.title)}
        className="panel relative my-3 flex max-h-[42vh] w-full max-w-[660px] shrink-0 flex-col gap-3 overflow-y-auto rounded-[20px] px-4 py-3 md:flex-row md:items-center"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      >
        <img
          src={import.meta.env.BASE_URL + 'icon.svg'}
          alt=""
          width={40}
          height={40}
          className="hidden shrink-0 md:block"
        />
        <div className="min-w-0 flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={i}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.15 }}
            >
              <h3 className="text-[14px] font-semibold">{t(step.title)}</h3>
              <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{t(step.body)}</p>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {STEPS.map((_, j) => (
            <span
              key={j}
              className={cn(
                'h-1.5 rounded-full transition-all',
                j === i ? 'w-4 bg-accent' : 'w-1.5 bg-[var(--panel-line)]',
              )}
            />
          ))}
          <button
            onClick={finish}
            className="ml-auto rounded-full px-3 py-1.5 text-[13px] text-muted hover:bg-hover hover:text-fg"
          >
            {t('tour.skip')}
          </button>
          <button
            data-autofocus
            onClick={() => (last ? finish() : setI(i + 1))}
            className="rounded-full bg-accent px-4 py-1.5 text-[13px] font-medium text-white hover:brightness-110"
          >
            {t(last ? 'tour.done' : 'tour.next')}
          </button>
        </div>
      </motion.div>
    </>
  );
}

/**
 * 目标元素的位置和圆角（光圈形状跟随目标：胶囊形的搜索框配胶囊形光圈）。
 * 窗口尺寸变化时跟随；元素不存在（比如极简模式隐藏了侧栏）就不高亮。
 */
function useTargetRect(target?: string) {
  const [rect, setRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    radius: string;
  } | null>(null);
  useEffect(() => {
    if (!target) return setRect(null);
    const update = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
      if (!el) return setRect(null);
      const r = el.getBoundingClientRect();
      // 外层容器常常没有圆角，取它或第一个子元素里更圆的那个
      const radii = [el, el.firstElementChild as HTMLElement | null]
        .filter(Boolean)
        .map((x) => parseFloat(getComputedStyle(x!).borderTopLeftRadius) || 0);
      const radius = Math.min(Math.max(...radii), r.height / 2) + 6;
      setRect({
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
        radius: `${radius}px`,
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [target]);
  return rect;
}
