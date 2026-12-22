/** 小游戏共用的操作方式和界面零件。 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Flag, Sparkles, Timer, Trophy, CircleCheck } from 'lucide-react';
import { cn, hashString } from '@/lib/utils';

export type Dir = 'up' | 'down' | 'left' | 'right';
export type Rng = () => number;

/** 由文字决定的随机数，同样的文字每次结果相同（mulberry32） */
export function seeded(text: string): Rng {
  let a = hashString(text);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

/** 方向键、WASD 和空格。打字、组合键和其他弹窗不受影响 */
export function useGameKeys(onDir: (dir: Dir) => void, onSpace?: () => void) {
  const ref = useRef({ onDir, onSpace });
  useEffect(() => {
    ref.current = { onDir, onSpace };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)
        return;
      const el = e.target as HTMLElement | null;
      if (el?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const dir = KEYS[e.key] ?? KEYS[e.code];
      if (dir) {
        e.preventDefault();
        ref.current.onDir(dir);
      } else if (e.code === 'Space' && ref.current.onSpace && !el?.closest?.('button')) {
        e.preventDefault();
        if (!e.repeat) ref.current.onSpace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

const SWIPE = 22;

/** 触屏或鼠标拖动。一次拖动只触发一个方向 */
export function useSwipe(onDir: (dir: Dir) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const clear = () => {
    start.current = null;
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      start.current = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!start.current || !e.isPrimary) return;
      const dx = e.clientX - start.current.x;
      const dy = e.clientY - start.current.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
      clear();
      onDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
  };
}

const HOLD = 380;

/** 触屏长按。按住后返回 true 的那次点击会被吞掉，避免长按松手又触发单击 */
export function useLongPress(onHold: (target: HTMLElement) => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const touch = useRef(false);
  const held = useRef(false);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  return {
    /** 右键菜单事件是否来自长按（安卓会在长按时补发一次） */
    isTouch: () => touch.current,
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        touch.current = e.pointerType === 'touch';
        held.current = false;
        cancel();
        if (!touch.current || !e.isPrimary) return;
        start.current = { x: e.clientX, y: e.clientY };
        const target = e.target as HTMLElement;
        timer.current = setTimeout(() => {
          held.current = true;
          onHold(target);
        }, HOLD);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) cancel();
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onClickCapture: (e: React.MouseEvent) => {
        if (!held.current) return;
        held.current = false;
        e.stopPropagation();
        e.preventDefault();
      },
    },
  };
}

/**
 * 计时。切到别的标签页时暂停，回来接着算。
 * game 是这一局的标识，换局（包括其他标签页换局）时从 initial 重新开始。
 */
export function useGameClock(running: boolean, initial: number, game: unknown) {
  const ms = useRef(initial * 1000);
  const [seconds, setSeconds] = useState(initial);
  const [read] = useState(() => () => Math.floor(ms.current / 1000));
  const [current, setCurrent] = useState(game);
  if (current !== game) {
    setCurrent(game);
    setSeconds(initial);
  }
  const last = useRef(game);
  useEffect(() => {
    if (last.current === game) return;
    last.current = game;
    ms.current = initial * 1000;
  }, [game, initial]);
  useEffect(() => {
    if (!running) return;
    let at = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      if (!document.hidden) ms.current += Math.min(now - at, 1000);
      at = now;
      setSeconds(Math.floor(ms.current / 1000));
    }, 200);
    return () => clearInterval(timer);
  }, [running, game]);
  return { seconds, read };
}

const statIcons = {
  score: [Sparkles, 'text-accent'],
  best: [Trophy, 'text-amber-600 dark:text-amber-400'],
  time: [Timer, 'text-accent'],
  wins: [CircleCheck, 'text-emerald-600 dark:text-emerald-400'],
  left: [Flag, 'text-rose-500 dark:text-rose-400'],
} as const;

export function GameStat({
  kind,
  label,
  value,
}: {
  kind: keyof typeof statIcons;
  label: string;
  value: ReactNode;
}) {
  const [Icon, color] = statIcons[kind];
  return (
    <div className="min-w-[72px] rounded-[12px] bg-card px-2.5 py-1.5 text-center shadow-[inset_0_0_0_1px_var(--panel-line)]">
      <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-muted">
        <Icon className={color} size={12} strokeWidth={2.3} aria-hidden />
        {label}
      </div>
      <div className="font-display text-[17px] font-semibold leading-tight tabular-nums">
        {value}
      </div>
    </div>
  );
}

/** 盖在棋盘上的提示：开始、暂停、结束 */
export function GameOverlay({
  title,
  detail,
  children,
  className,
}: {
  title: string;
  detail?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-[inherit] bg-[radial-gradient(ellipse_at_center,#091327cd,#0b162989)] p-4 text-center text-white backdrop-blur-[1.5px]',
        className,
      )}
    >
      <div role="status">
        <div className="text-[22px] font-semibold">{title}</div>
        {detail && <div className="mt-1 text-[13px] text-white/80">{detail}</div>}
      </div>
      {children && <div className="mt-1.5 flex gap-2">{children}</div>}
    </div>
  );
}

export const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
