import { Pause, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useWidgetConfig } from '../useWidgetConfig';
import { ambientConfig, SOUNDS, type Sound } from './data';
import { ICONS } from './icons';
import { t } from './messages';
import { pickSound, togglePlay, usePlayer } from './player';

const GLASS =
  'radial-gradient(ellipse at 15% 100%, #3d6fb0d9, transparent 70%), linear-gradient(155deg, #26395ef0, #131b33f5)';

export default function AmbientCard({ id, cols, preview }: WidgetProps) {
  const [config] = useWidgetConfig(ambientConfig, id);
  const live = usePlayer((s) => s.playing);
  const playing = preview || live;
  const active: Sound[] = preview ? ['rain', 'fire'] : config.active;
  const names = active.map((s) => t(s)).join(' · ');
  const wide = cols >= 4;

  const button = (
    <button
      data-no-drag
      aria-label={t(playing ? 'stop' : 'play')}
      onClick={togglePlay}
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-white text-[#1c2b4d] shadow-[0_6px_18px_-6px_rgb(0_0_0/0.5)] transition-transform hover:scale-105 active:scale-95',
        wide ? 'size-14' : 'size-12',
      )}
    >
      {playing ? (
        <Pause size={20} fill="currentColor" aria-hidden />
      ) : (
        <Play size={20} fill="currentColor" className="ml-0.5" aria-hidden />
      )}
    </button>
  );

  if (wide)
    return (
      <WidgetShell glass={GLASS} className="flex items-center gap-4 p-3.5">
        <div className="flex w-[88px] shrink-0 flex-col items-center gap-2">
          {button}
          <Bars on={playing} />
        </div>
        <div className="grid h-full min-w-0 flex-1 grid-cols-3 grid-rows-2 gap-2">
          {SOUNDS.map((s) => {
            const Icon = ICONS[s];
            const on = active.includes(s);
            return (
              <button
                key={s}
                data-no-drag
                aria-pressed={on}
                onClick={() => pickSound(s)}
                className={cn(
                  'flex min-w-0 flex-col items-center justify-center gap-1 rounded-[12px] px-1 text-[11px] transition-colors',
                  on
                    ? 'bg-[var(--w-field)] font-semibold shadow-[inset_0_0_0_1px_var(--w-faint)]'
                    : 'text-[var(--w-muted)] hover:bg-[var(--w-field)]',
                )}
              >
                <Icon size={18} aria-hidden />
                <span className="max-w-full truncate">{t(s)}</span>
              </button>
            );
          })}
        </div>
      </WidgetShell>
    );

  return (
    <WidgetShell
      glass={GLASS}
      className="flex flex-col items-center justify-between px-3 pb-3 pt-2.5"
    >
      <div className="w-full truncate px-0.5 text-[12.5px] font-semibold">{t('name')}</div>
      {button}
      <div className="flex w-full min-w-0 flex-col items-center gap-1">
        <Bars on={playing} />
        <span className="max-w-full truncate text-[11px] text-[var(--w-muted)]">
          {names || t('idle')}
        </span>
      </div>
    </WidgetShell>
  );
}

const HEIGHTS = [5, 9, 12, 7, 11, 6, 9];

/** 播放时起伏的小竖条 */
function Bars({ on }: { on: boolean }) {
  return (
    <span aria-hidden className="flex h-3 items-center gap-[3px]">
      {HEIGHTS.map((h, i) => (
        <i
          key={i}
          className={cn('w-[2.5px] rounded-full bg-current', on ? 'ambient-bar' : 'opacity-35')}
          style={{ height: on ? h : 3, animationDelay: `${i * -0.23}s` }}
        />
      ))}
    </span>
  );
}
