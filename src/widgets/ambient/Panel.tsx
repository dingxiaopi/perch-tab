import { Check, Pause, Play } from 'lucide-react';
import { Button, Segmented, Slider, Switch } from '@/components/ui/controls';
import { timeLeft } from '@/lib/focus';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import type { PanelProps } from '../define';
import { useWidgetConfig } from '../useWidgetConfig';
import { ambientConfig, SOUNDS, VOLUME } from './data';
import { ICONS } from './icons';
import { t } from './messages';
import { pickSound, setTimer, TIMERS, togglePlay, usePlayer } from './player';

export default function AmbientPanel({ id }: PanelProps) {
  const [config, set] = useWidgetConfig(ambientConfig, id);
  const playing = usePlayer((s) => s.playing);
  const endsAt = usePlayer((s) => s.endsAt);
  const timer = usePlayer((s) => s.timer);

  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-6 pt-1 max-sm:px-4 max-sm:gap-3">
      <div className="grid grid-cols-3 gap-2.5 max-sm:gap-1.5 max-[360px]:grid-cols-2">
        {SOUNDS.map((s) => {
          const Icon = ICONS[s];
          const on = config.active.includes(s);
          return (
            <div
              key={s}
              className={cn(
                'relative min-w-0 rounded-[16px] p-2 transition-colors max-sm:p-1',
                on
                  ? 'bg-accent-soft ring-1 ring-inset ring-accent/40'
                  : 'bg-card hover:bg-hover shadow-[inset_0_0_0_0.5px_var(--panel-line)]',
              )}
            >
              <button
                aria-pressed={on}
                onClick={() => pickSound(s)}
                className={cn(
                  'flex h-[68px] max-sm:h-14 w-full flex-col items-center justify-center gap-1.5 rounded-[11px] text-[13px] font-medium',
                  on ? 'text-accent' : 'text-muted hover:text-fg',
                )}
              >
                {on && (
                  <span className="absolute top-2 right-2 grid size-4 place-items-center rounded-full bg-accent text-white">
                    <Check size={11} strokeWidth={3} aria-hidden />
                  </span>
                )}
                <Icon size={24} strokeWidth={1.8} aria-hidden />
                {t(s)}
              </button>
              <div
                className={cn(
                  'px-1.5 pb-1 max-sm:flex max-sm:h-6 max-sm:items-center max-sm:[&_span]:sr-only',
                  !on && 'invisible',
                )}
              >
                <Slider
                  label={t('volume', { name: t(s) })}
                  value={config.volumes[s] ?? VOLUME}
                  min={0}
                  max={100}
                  onChange={(v) => set((c) => ({ ...c, volumes: { ...c.volumes, [s]: v } }))}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-4">
        <Button
          data-autofocus
          variant="primary"
          className="h-11 min-w-28 shrink-0 max-sm:min-w-20"
          onClick={togglePlay}
        >
          {playing ? (
            <Pause size={16} fill="currentColor" aria-hidden />
          ) : (
            <Play size={16} fill="currentColor" aria-hidden />
          )}
          {t(playing ? 'stop' : 'play')}
        </Button>
        <label className="flex min-w-0 flex-1 items-center gap-3 text-[13px] max-sm:gap-1.5 max-sm:[&_div_span]:w-7 max-[365px]:flex-col max-[365px]:items-start">
          <span className="shrink-0">{t('master')}</span>
          <Slider
            label={t('master')}
            value={config.master}
            min={0}
            max={100}
            onChange={(master) => set((c) => ({ ...c, master }))}
          />
        </label>
      </div>

      <div className="divide-y divide-line rounded-[16px] bg-card px-4 shadow-[inset_0_0_0_0.5px_var(--panel-line)]">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
          <div className="text-[13.5px]">
            {t('timer')}
            {endsAt && <Countdown endsAt={endsAt} />}
          </div>
          <div role="group" className="min-w-0 max-sm:w-full" aria-label={t('timer')}>
            <Segmented
              className="max-sm:w-full max-sm:[&_button]:px-1 max-sm:[&_button]:text-[11px]"
              value={timer}
              onChange={(value) => {
                if (value === timer) return;
                if (value !== '0' && !playing) togglePlay();
                setTimer(value);
              }}
              options={TIMERS.map((value) => ({
                value,
                label: value === '0' ? t('off') : t('minutes', { n: value }),
              }))}
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <div className="text-[13.5px]">{t('follow')}</div>
            <div className="text-[12px] text-muted">{t('followHint')}</div>
          </div>
          <Switch
            label={t('follow')}
            checked={config.follow}
            onChange={(follow) => set((c) => ({ ...c, follow }))}
          />
        </div>
      </div>
      <p className="text-[12px] text-faint">{t('hint')}</p>
    </div>
  );
}

function Countdown({ endsAt }: { endsAt: number }) {
  const now = useNow(1000);
  return (
    <div className="text-[12px] tabular-nums text-muted">
      {t('left', { time: timeLeft(endsAt - now.getTime()) })}
    </div>
  );
}
