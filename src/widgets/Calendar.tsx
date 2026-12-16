import {
  fmtMonthName,
  fmtWeekday,
  lunarInfo,
  monthMatrix,
  solarFestival,
  weekdayHeads,
  ymd,
} from '@/lib/date';
import { CalendarDays } from 'lucide-react';
import { useNow, useLunarReady } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { t } from '@/i18n';

export default function Calendar({ cols }: WidgetProps) {
  const light = useSettings((s) => s.widgetStyle === 'light');
  const lunarOn = useSettings((s) => s.clockLunar);
  useLunarReady(lunarOn);
  const now = useNow(60_000);
  const info = lunarInfo(now);
  const wide = cols >= 4;
  const tag = lunarOn ? (info.festivals[0] ?? info.jieqi ?? '') : solarFestival(now);

  return (
    <WidgetShell className={cn('flex', wide ? 'p-4' : 'flex-col p-4')}>
      <div className={cn('flex flex-col', wide ? 'w-[38%] shrink-0 pr-3' : 'flex-1')}>
        <div
          className={cn(
            'flex items-center gap-1.5 text-[13px] font-semibold',
            light ? 'text-[#d62e32]' : 'text-[var(--w-fg)]',
          )}
        >
          {!wide && <CalendarDays size={16} className="ml-auto order-last opacity-90" />}
          {fmtWeekday(now)}
          {lunarOn && info.holiday && !info.holiday.work && (
            <span className="rounded bg-[#ff453a] px-1 text-[10px] text-white">{t('cal.off')}</span>
          )}
        </div>
        <div className="text-[12px] font-medium text-[var(--w-muted)]">{fmtMonthName(now)}</div>
        <div className="mt-auto font-display text-[56px] font-semibold leading-[0.95] tracking-[-0.04em] tabular-nums">
          {now.getDate()}
        </div>
        <div className="mt-1.5 truncate text-[12px] text-[var(--w-muted)]">
          {lunarOn && info.monthDay}
          {tag && <span className={cn(lunarOn && 'ml-1', 'text-[#ff6b5e]')}>{tag}</span>}
        </div>
      </div>
      {wide && <MiniMonth now={now} />}
    </WidgetShell>
  );
}

function MiniMonth({ now }: { now: Date }) {
  const monday = useSettings((s) => s.weekStartsMonday);
  const days = monthMatrix(now.getFullYear(), now.getMonth(), monday);
  const heads = weekdayHeads(monday);
  // 不显示整行都在下个月的第 6 行
  const rows = days[35]!.getMonth() !== now.getMonth() ? days.slice(0, 35) : days;
  const today = ymd(now);
  return (
    <div className="grid min-w-0 flex-1 grid-cols-7 content-between border-l border-[var(--w-line)] pl-3 text-center text-[10.5px] tabular-nums">
      {heads.map((h, i) => (
        <div key={i} className="font-medium text-[var(--w-faint)]">
          {h.label}
        </div>
      ))}
      {rows.map((d) => {
        const inMonth = d.getMonth() === now.getMonth();
        const isToday = ymd(d) === today;
        return (
          <div key={ymd(d)} className="flex items-center justify-center">
            <span
              className={cn(
                'flex size-[18px] items-center justify-center rounded-full',
                isToday && 'bg-[#ff453a] font-semibold text-white',
                !inMonth && 'opacity-30',
              )}
            >
              {d.getDate()}
            </span>
          </div>
        );
      })}
    </div>
  );
}
