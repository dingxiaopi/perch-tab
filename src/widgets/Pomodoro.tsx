import { useId, useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward, SlidersHorizontal } from 'lucide-react';
import { ymd } from '@/lib/date';
import { cn } from '@/lib/utils';
import { useData, type PomodoroMode } from '@/store/data';
import { timeLeft, toggleTimer, isTimerPaused } from '@/lib/focus';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { locale, t } from '@/i18n';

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
  return <TimerFace wide={cols >= 4} />;
}

export function TimerFace({ wide = false, detail = false }: { wide?: boolean; detail?: boolean }) {
  const p = useData((s) => s.pomodoro);
  const [now, setNow] = useState(Date.now());
  const running = p.endAt !== null;
  const total = p.sessionMs ?? p.durations[p.mode] * 60_000;
  const remaining = running ? Math.max(0, Math.min(p.remaining, p.endAt! - now)) : p.remaining;
  const paused = isTimerPaused(p);
  const locked = running || paused;

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [running, p.endAt]);

  const label = timeLeft(remaining);
  const today = ymd(new Date());
  const done = p.doneDay === today ? p.doneToday : 0;
  const progress = remaining / total;
  const [c1, c2] = MODE_COLOR[p.mode];

  const style = { ['--pomo' as string]: c1 };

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
    <Ring size={detail ? 158 : wide ? 116 : 90} progress={progress} colors={[c1, c2]}>
      <span
        className={
          detail
            ? 'mb-0.5 text-xs font-medium text-white/80'
            : 'text-[10.5px] font-semibold text-[var(--w-muted)]'
        }
      >
        {paused && detail ? t('pomo.paused') : modeLabel(p.mode)}
      </span>
      <span
        className={cn(
          'font-display font-bold tracking-tight leading-tight tabular-nums',
          detail
            ? label.length > 5
              ? 'text-[32px]'
              : 'text-[38px]'
            : label.length > 5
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
      {detail && (
        <span className="mt-1 text-[11px] text-white/75">
          {running
            ? t('pomo.finishAt', {
                time: new Date(p.endAt!).toLocaleTimeString(locale(), {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              })
            : t('focus.minutes', { m: Math.round(total / 60000) })}
        </span>
      )}
    </Ring>
  );

  const controls = (
    <div className={cn('flex items-center justify-center', detail ? 'gap-4' : 'gap-2')}>
      <CtrlButton label={t('pomo.reset')} onClick={reset}>
        <RotateCcw size={14} />
      </CtrlButton>
      <button
        data-no-drag
        onClick={toggleTimer}
        aria-label={t(running ? 'pomo.pause' : paused ? 'pomo.resume' : 'pomo.start')}
        className={cn(
          'flex items-center justify-center rounded-full text-white shadow-[0_6px_16px_-6px_rgb(0_0_0/0.4)] transition-transform hover:scale-105 active:scale-95',
          detail ? 'h-11 min-w-32 gap-2 px-5 text-sm font-semibold' : 'size-9',
        )}
        style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
      >
        {running ? (
          <Pause size={17} fill="currentColor" />
        ) : (
          <Play size={17} fill="currentColor" className="ml-0.5" />
        )}
        {detail && t(running ? 'pomo.pause' : paused ? 'pomo.resume' : 'pomo.start')}
      </button>
      <CtrlButton
        label={t('pomo.skip')}
        onClick={() => switchMode(p.mode === 'focus' ? 'short' : 'focus')}
      >
        <SkipForward size={14} />
      </CtrlButton>
    </div>
  );

  const modes = (
    <div className="flex gap-1 rounded-[10px] bg-[var(--w-field)] p-[3px]">
      {(Object.keys(MODE_KEY) as PomodoroMode[]).map((m) => (
        <button
          key={m}
          data-no-drag
          aria-pressed={m === p.mode}
          disabled={locked && p.mode !== m}
          title={locked && p.mode !== m ? t('pomo.resetHint') : modeLabel(m)}
          onClick={() => {
            if (!locked && p.mode !== m) switchMode(m);
          }}
          className={cn(
            'flex-1 rounded-[7px] leading-tight transition-colors disabled:opacity-55 enabled:hover:bg-[var(--w-field)]',
            detail ? 'h-8 px-1 text-[13px]' : 'min-h-6 text-[11px]',
            m === p.mode ? 'bg-[var(--w-field)] font-semibold shadow-sm' : 'text-[var(--w-muted)]',
          )}
        >
          {modeLabel(m)}
        </button>
      ))}
    </div>
  );
  if (detail)
    return (
      <div
        className="rounded-[22px] p-4 text-white [--w-field:#ffffff1c] [--w-muted:#ffffffcc] [--w-fg:white] [&_button:disabled]:cursor-default"
        style={{
          background: `radial-gradient(ellipse at 50% 110%, ${c1}44, transparent 70%),linear-gradient(140deg,#23273d,#171929)`,
        }}
      >
        {modes}
        <div className="my-4 flex justify-center">{ring}</div>
        <div className="[&_button.size-7]:size-10">{controls}</div>
        <div className="mt-4">
          {locked ? (
            <p className="flex min-h-8 items-center justify-center text-center text-xs text-white/75">
              {t('pomo.resetHint')}
            </p>
          ) : (
            <Durations key={p.mode} mode={p.mode} value={p.durations[p.mode]} />
          )}
        </div>
      </div>
    );

  if (wide) {
    return (
      <WidgetShell style={style} className="pomo-card flex items-center gap-3.5 px-4">
        {ring}
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {modes}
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

const PRESETS = { focus: [15, 25, 45, 60], short: [3, 5, 10], long: [10, 15, 20] };
function Durations({ mode, value }: { mode: PomodoroMode; value: number }) {
  const [draft, setDraft] = useState<string>();
  const change = (minutes: number) => {
    const { pomodoro, setPomodoro } = useData.getState();
    if (
      pomodoro.mode !== mode ||
      pomodoro.endAt !== null ||
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > 180
    )
      return;
    setPomodoro({
      durations: { ...pomodoro.durations, [mode]: minutes },
      remaining: minutes * 60000,
    });
    setDraft(undefined);
  };
  if (draft !== undefined)
    return (
      <form
        className="flex items-center justify-center gap-2 text-xs"
        onSubmit={(e) => {
          e.preventDefault();
          change(Number(draft));
        }}
      >
        <input
          type="number"
          min={1}
          max={180}
          step={1}
          required
          aria-label={t('pomo.duration')}
          autoFocus
          onFocus={(e) => e.target.select()}
          className="h-8 w-16 rounded-lg bg-white/15 px-2 text-center tabular-nums"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <span>{t('pomo.minutes')}</span>
        <button
          type="button"
          className="h-8 px-2 text-white/75"
          onClick={() => setDraft(undefined)}
        >
          {t('common.cancel')}
        </button>
        <button className="h-8 rounded-lg bg-white/20 px-3 font-medium">{t('common.save')}</button>
      </form>
    );
  const presets = PRESETS[mode];
  return (
    <div className="flex gap-1 text-xs tabular-nums max-[360px]:text-[11px]">
      {presets.map((minutes) => (
        <button
          key={minutes}
          aria-pressed={value === minutes}
          onClick={() => change(minutes)}
          className="h-8 flex-1 whitespace-nowrap rounded-lg text-white/80 hover:bg-white/10 aria-pressed:bg-white/15 aria-pressed:font-semibold aria-pressed:text-white"
        >
          {t('focus.minutes', { m: minutes })}
        </button>
      ))}
      <button
        onClick={() => setDraft(String(value))}
        aria-pressed={!presets.includes(value)}
        title={t('pomo.duration')}
        aria-label={t('pomo.custom')}
        className="flex h-8 items-center justify-center gap-1 rounded-lg px-2 text-white/80 hover:bg-white/10 aria-pressed:bg-white/15 aria-pressed:text-white"
      >
        <SlidersHorizontal size={14} />{' '}
        {presets.includes(value) ? (
          <span className="max-[420px]:sr-only">{t('pomo.custom')}</span>
        ) : (
          <span className="whitespace-nowrap">{t('focus.minutes', { m: value })}</span>
        )}
      </button>
    </div>
  );
}
