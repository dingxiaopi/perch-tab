import { useMemo } from 'react';
import { Flame } from 'lucide-react';
import { parseYmd, ymd } from '@/lib/date';
import { focusStreaks, focusSummary, formatMinutes, heatColor, heatDays } from '@/lib/focusStats';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useFocusLog } from './data';
import { t } from './messages';

const GLASS =
  'radial-gradient(ellipse at 0% 100%, #b8442fa8, transparent 65%), linear-gradient(150deg, #2b2234f0, #1a1420f4)';

export default function FocusCard({ cols, preview }: WidgetProps) {
  const day = ymd(useNow(60_000));
  const today = useMemo(() => parseYmd(day), [day]);
  const monday = useSettings((s) => s.weekStartsMonday);
  const log = useFocusLog(today, preview);
  const wide = cols >= 4;
  // 按格子的固定大小算出正好放得下的周数，格子才是正方形
  const weeks = wide ? 12 : 9;
  const { cells, week, streak } = useMemo(
    () => ({
      cells: heatDays(today, weeks, monday),
      week: focusSummary(log, today, monday).week,
      streak: focusStreaks(log, today).current,
    }),
    [log, monday, today, weeks],
  );
  const minutes = formatMinutes(log[day]?.minutes ?? 0);

  // 每天的明细在详情里可以用键盘查看，这里只作图示
  const map = (
    <div
      aria-hidden
      className={cn(
        'grid min-h-0 flex-1 grid-flow-col content-between justify-between',
        wide
          ? 'auto-cols-[14px] grid-rows-[repeat(7,14px)]'
          : 'auto-cols-[12px] grid-rows-[repeat(7,12px)]',
      )}
    >
      {cells.map((x) => (
        <span
          key={x.day}
          className="rounded-[3.5px] bg-[var(--w-field)]"
          style={{ background: heatColor(log[x.day]?.minutes ?? 0) }}
        />
      ))}
    </div>
  );

  if (!wide)
    return (
      <WidgetShell glass={GLASS} className="flex flex-col gap-2 p-3">
        <div className="flex shrink-0 items-center justify-between gap-2 text-[12.5px]">
          <span className="truncate font-semibold tabular-nums">
            <span className="sr-only">{t('today')} </span>
            {minutes}
          </span>
          <span
            title={t('streak')}
            className="flex shrink-0 items-center gap-0.5 text-[11.5px] text-[var(--w-muted)] tabular-nums"
          >
            <Flame size={12} className="text-[#ff8a6e]" aria-hidden />
            <span className="sr-only">{t('streak')} </span>
            {t('days', { n: streak })}
          </span>
        </div>
        {map}
      </WidgetShell>
    );
  return (
    <WidgetShell glass={GLASS} className="flex items-stretch gap-4 p-4">
      <dl className="flex w-[92px] shrink-0 flex-col justify-between">
        {[
          [t('today'), minutes],
          [t('week'), formatMinutes(week)],
          [t('streak'), t('days', { n: streak })],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px] leading-tight text-[var(--w-muted)]">{label}</dt>
            <dd className="truncate text-[14px] font-semibold leading-snug tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {map}
    </WidgetShell>
  );
}
