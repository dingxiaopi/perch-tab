import { CalendarCheck } from 'lucide-react';
import { ymd } from '@/lib/day';
import { timeLeft } from '@/lib/focus';
import { useNow } from '@/lib/hooks';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useWidgetConfig } from '../useWidgetConfig';
import { gameConfig, isWon, LEVELS, progressOf } from './data';
import { t } from './messages';
import { MiniBoard } from './MiniBoard';

const GLASS =
  'radial-gradient(ellipse at 100% 0%, #8064ecd9, transparent 70%), linear-gradient(150deg, #43348ff0, #1d1846f5)';

const COVER = {
  puzzle: '530070000600195000098000060800060003400803001700020006060000280000419005000080079',
  filled: '534070000600195000098300060800060003400803001700020006060000284000419005000080179',
};

export default function SudokuCard({ id, cols, preview }: WidgetProps) {
  const [saved] = useWidgetConfig(gameConfig, id);
  const today = ymd(useNow(60_000));
  const started = !preview && !!saved.puzzle;
  const won = started && isWon(saved);
  const best = preview ? { easy: 214, normal: 502 } : saved.best;
  const board = started ? (
    <MiniBoard puzzle={saved.puzzle} cells={saved.cells} />
  ) : (
    <MiniBoard puzzle={COVER.puzzle} cells={Array.from(COVER.filled, Number)} />
  );
  const status = won
    ? t('won')
    : started
      ? t('progress', { n: progressOf(saved) })
      : t(preview ? 'daily' : 'start');
  const dailyDone = preview || saved.lastDaily === today;

  if (cols >= 4)
    return (
      <WidgetShell glass={GLASS} className="flex items-center gap-4 p-3.5">
        <div className="aspect-square h-full shrink-0">{board}</div>
        <div className="min-w-0 flex-1">
          <div className="text-[19px] font-semibold">{t('name')}</div>
          <dl className="mt-1.5 space-y-0.5 text-[12px]">
            {LEVELS.map((k) => (
              <div key={k} className="flex justify-between gap-2">
                <dt className="text-[var(--w-muted)]">{t(k)}</dt>
                <dd className="font-medium tabular-nums">
                  {best[k] === undefined ? '—' : timeLeft(best[k] * 1000)}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-1.5 flex items-center gap-1 truncate text-[11px] text-[var(--w-muted)]">
            {dailyDone ? (
              <>
                <CalendarCheck size={12} aria-hidden />
                {t('dailyDone')}
              </>
            ) : (
              status
            )}
          </div>
        </div>
      </WidgetShell>
    );
  return (
    <WidgetShell glass={GLASS} className="flex flex-col items-center gap-1.5 px-3 pb-3 pt-2">
      <div className="flex w-full items-baseline justify-between gap-2 px-0.5">
        <span className="shrink-0 text-[12.5px] font-semibold">{t('name')}</span>
        <span className="truncate text-[11px] tabular-nums text-[var(--w-muted)]">{status}</span>
      </div>
      <div className="aspect-square min-h-0 flex-1">{board}</div>
    </WidgetShell>
  );
}
