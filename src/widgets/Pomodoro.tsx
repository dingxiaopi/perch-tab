import { useId, useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { ymd } from '@/lib/date';
import { cn } from '@/lib/utils';
import { useData, type PomodoroMode } from '@/store/data';
import { timeLeft } from '@/lib/focus';
import { suggestNotify } from '@/lib/notify';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { t } from '@/i18n';

const MODE_KEY = { focus: 'pomo.focus', short: 'pomo.short', long: 'pomo.long' } as const;
const modeLabel = (m: PomodoroMode) => t(MODE_KEY[m]);
const MODE_COLOR: Record<PomodoroMode, [string, string]> = {
  focus: ['#ff6b5e', '#ff9a5a'],
  short: ['#2ec5a0', '#5fe0b6'],
  long: ['#5b8cff', '#8fb0ff'],
};

/**
 * 番茄钟：状态里存的是「结束时间戳」，所以关掉标签页、开新标签页都不会中断。
 * 多个标签页同时打开时，用 localStorage 锁保证一次结束只结算一次。
 */
export default function Pomodoro({ cols }: WidgetProps) {
  const p = useData((s) => s.pomodoro);
  const [now, setNow] = useState(Date.now());
  const running = p.endAt !== null;
  const total = p.sessionMs ?? p.durations[p.mode] * 60_000;
  const remaining = running ? Math.max(0, p.endAt! - now) : p.remaining;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [running]);

  const label = timeLeft(remaining);
  const today = ymd(new Date());
  const done = p.doneDay === today ? p.doneToday : 0;
  const progress = remaining / total;
  const [c1, c2] = MODE_COLOR[p.mode];
  const wide = cols >= 4;
  const style = { ['--pomo' as string]: c1 };

  const toggle = () => {
    const set = useData.getState().setPomodoro;
    if (running) set({ endAt: null, remaining });
    else {
      set({ endAt: Date.now() + (remaining || total) });
      suggestNotify();
    }
  };
  const reset = () =>
    useData.getState().setPomodoro({
      endAt: null,
      remaining: p.durations[p.mode] * 60000,
      projectId: undefined,
      sessionMs: undefined,
    });
  const switchMode = (mode: PomodoroMode) =>
    useData.getState().setPomodoro({
      mode,
      projectId: undefined,
      sessionMs: undefined,
      endAt: null,
      remaining: p.durations[mode] * 60_000,
    });

  const ring = (
    <Ring size={wide ? 116 : 90} progress={progress} colors={[c1, c2]}>
      <span className="text-[10.5px] font-semibold text-[var(--w-muted)]">{modeLabel(p.mode)}</span>
      <span
        className={cn(
          'font-display font-bold tracking-tight leading-tight tabular-nums',
          label.length > 5
            ? wide
              ? 'text-[24px]'
              : 'text-[18px]'
            : wide
              ? 'text-[29px]'
              : 'text-[23px]',
        )}
      >
        {label}
      </span>
    </Ring>
  );

  const controls = (
    <div className="flex items-center justify-center gap-2">
      <CtrlButton label={t('pomo.reset')} onClick={reset}>
        <RotateCcw size={14} />
      </CtrlButton>
      <button
        data-no-drag
        onClick={toggle}
        aria-label={t(running ? 'pomo.pause' : 'pomo.start')}
        className="flex size-9 items-center justify-center rounded-full text-white shadow-[0_6px_16px_-6px_rgb(0_0_0/0.4)] transition-transform hover:scale-105 active:scale-95"
        style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
      >
        {running ? (
          <Pause size={17} fill="currentColor" />
        ) : (
          <Play size={17} fill="currentColor" className="ml-0.5" />
        )}
      </button>
      <CtrlButton
        label={t('pomo.skip')}
        onClick={() => switchMode(p.mode === 'focus' ? 'short' : 'focus')}
      >
        <SkipForward size={14} />
      </CtrlButton>
    </div>
  );

  if (wide) {
    return (
      <WidgetShell style={style} className="pomo-card flex items-center gap-3.5 px-4">
        {ring}
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex gap-1 rounded-[10px] bg-[var(--w-field)] p-[3px]">
            {(Object.keys(MODE_KEY) as PomodoroMode[]).map((m) => (
              <button
                key={m}
                data-no-drag
                onClick={() => switchMode(m)}
                className={cn(
                  'min-h-6 flex-1 rounded-[7px] text-[11px] leading-tight transition-colors',
                  m === p.mode
                    ? 'bg-[var(--w-field)] font-semibold shadow-sm'
                    : 'text-[var(--w-muted)]',
                )}
              >
                {modeLabel(m)}
              </button>
            ))}
          </div>
          {controls}
          <Tomatoes count={done} />
        </div>
      </WidgetShell>
    );
  }

  return (
    <WidgetShell
      style={style}
      className="pomo-card flex flex-col items-center justify-center gap-1.5 py-2"
    >
      {ring}
      {controls}
    </WidgetShell>
  );
}

function Ring({
  size,
  progress,
  colors,
  children,
}: {
  size: number;
  progress: number;
  colors: [string, string];
  children: React.ReactNode;
}) {
  const stroke = 5.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gid = useId();
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={colors[0]} />
            <stop offset="1" stopColor={colors[1]} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colors[0]}
          opacity={0.22}
          strokeWidth={stroke}
        />
        {Array.from({ length: 36 }, (_, i) => (
          <path
            key={i}
            d={'M ' + size / 2 + ' 8 v' + (i % 3 ? 1 : 2.5)}
            stroke="currentColor"
            opacity={i % 3 ? 0.24 : 0.55}
            strokeWidth={1}
            strokeLinecap="round"
            transform={'rotate(' + i * 10 + ' ' + size / 2 + ' ' + size / 2 + ')'}
          />
        ))}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, Math.max(0, progress)))}
          style={{ transition: 'stroke-dashoffset 0.3s linear' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

function CtrlButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      data-no-drag
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex size-7 items-center justify-center rounded-full bg-[var(--w-field)] text-[var(--w-muted)] transition-colors hover:text-[var(--w-fg)]"
    >
      {children}
    </button>
  );
}

function Tomatoes({ count }: { count: number }) {
  return (
    <div className="flex items-center justify-center gap-1 text-[11px] text-[var(--w-muted)]">
      {t('pomo.today')}
      {Array.from({ length: Math.max(4, Math.min(8, count)) }, (_, i) => (
        <span
          key={i}
          className={cn('size-2 rounded-full', i < count ? 'bg-[#ff6b5e]' : 'bg-[var(--w-field)]')}
        />
      ))}
      <span className="ml-1 tabular-nums">{t('pomo.count', { n: count })}</span>
    </div>
  );
}
