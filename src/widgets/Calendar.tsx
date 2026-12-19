import { useMemo } from 'react';
import { useCalendarEvents } from './useCalendarEvents';
import {
  daysBetween,
  fmtYearMonth,
  fmtWeekday,
  lunarInfo,
  monthMatrix,
  solarFestival,
  weekdayHeads,
  ymd,
} from '@/lib/date';
import { useNow, useLunarReady } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import { useUI } from '@/store/ui';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { getLang, t } from '@/i18n';

export default function Calendar({ cols, preview }: WidgetProps) {
  const lunarOn = useSettings((s) => s.clockLunar);
  useLunarReady(lunarOn);
  const now = useNow(60_000);
  const todos = useData((s) => s.todos);
  const due = preview ? [] : todos.filter((x) => x.due && !x.done);
  const todayCount = due.filter((x) => x.due === ymd(now)).length;
  const info = lunarInfo(now);
  const wide = cols >= 4;
  const tag = lunarOn ? (info.festivals[0] ?? info.jieqi ?? '') : solarFestival(now);

  const monday = useSettings((s) => s.weekStartsMonday);
  const first = new Date(now.getFullYear(), 0, 1);
  const day = daysBetween(first, now) + 1;
  // 元旦所在周为第一周，换周与右侧月历的首列一致。
  const offset = (first.getDay() + (monday ? 6 : 0)) % 7;
  const week = Math.ceil((day + offset) / 7);
  const detail = todayCount
    ? t('cal.pending', { n: todayCount })
    : tag || t('cal.dayWeek', { day, week });
  const off = lunarOn && info.holiday && !info.holiday.work;

  return (
    <WidgetShell className="calendar-card flex">
      <div
        className={cn('flex min-w-0 flex-col text-center', wide ? 'w-[42%] shrink-0' : 'flex-1')}
      >
        <div className="calendar-month flex h-[24%] shrink-0 items-center justify-center text-[14px] font-semibold gap-2">
          {getLang() === 'zh' ? (
            <>
              <span className="font-medium">{now.getFullYear()} 年</span>
              <span>{now.getMonth() + 1} 月</span>
            </>
          ) : (
            fmtYearMonth(now)
          )}
        </div>
        <div className="relative flex flex-1 items-center justify-center font-display text-[56px] font-semibold leading-none tracking-[-0.045em]">
          {now.getDate()}
          {off && (
            <span className="absolute top-2 right-3 rounded bg-[#ed464a] px-1 py-0.5 text-[10px] text-white">
              {t('cal.off')}
            </span>
          )}
        </div>
        <div
          className={cn(
            'truncate px-2 text-[11px] font-medium',
            todayCount || tag ? 'text-[var(--cal-accent)]' : 'text-[var(--w-muted)]',
          )}
          title={detail}
        >
          {detail}
        </div>
        <div className="mt-0.5 flex items-center justify-center gap-1.5 px-2 pb-3 text-[12px] font-medium">
          <span className="shrink-0">{fmtWeekday(now)}</span>
          {lunarOn && info.monthDay && <span className="truncate">{info.monthDay}</span>}
          {!!todayCount && tag && (
            <span className="truncate text-[var(--cal-accent)]" title={tag}>
              {tag}
            </span>
          )}
        </div>
      </div>
      {wide && <MiniMonth preview={preview} now={now} pending={new Set(due.map((x) => x.due!))} />}
    </WidgetShell>
  );
}

function MiniMonth({
  now,
  pending,
  preview,
}: {
  now: Date;
  pending: Set<string>;
  preview?: boolean;
}) {
  const monday = useSettings((s) => s.weekStartsMonday);
  const year = now.getFullYear(),
    month = now.getMonth();
  const days = useMemo(() => monthMatrix(year, month, monday), [year, month, monday]);
  const { eventsByDay } = useCalendarEvents(days, !preview, false);
  const heads = weekdayHeads(monday);
  // 不显示整行都在下个月的第 6 行
  const rows = days[35]!.getMonth() !== now.getMonth() ? days.slice(0, 35) : days;
  const today = ymd(now);
  return (
    <div className="grid min-w-0 flex-1 grid-cols-7 content-between border-l border-[var(--w-line)] px-2.5 py-2.5 text-center text-[10.5px] tabular-nums">
      {heads.map((h, i) => (
        <div
          key={i}
          className={cn(
            'font-medium',
            h.weekend ? 'text-[var(--cal-accent)]' : 'text-[var(--w-muted)]',
          )}
        >
          {h.label}
        </div>
      ))}
      {rows.map((d) => {
        const inMonth = d.getMonth() === now.getMonth();
        const isToday = ymd(d) === today;
        return (
          <button
            key={ymd(d)}
            title={ymd(d)}
            aria-label={ymd(d)}
            onClick={() => useUI.getState().openModal({ type: 'calendar', date: ymd(d) })}
            className="relative flex items-center justify-center rounded-lg hover:bg-[var(--w-field)]"
          >
            {pending.has(ymd(d)) && (
              <span
                data-pending
                className="absolute right-0 top-0 size-1 rounded-full bg-sky-400"
              />
            )}
            {eventsByDay.has(ymd(d)) && (
              <span
                data-countdown
                className="absolute right-0 bottom-0 size-1 rounded-full bg-orange-400"
              />
            )}
            <span
              className={cn(
                'flex size-[18px] items-center justify-center rounded-full',
                isToday && 'bg-[#ff453a] font-semibold text-white',
                !inMonth && 'opacity-30',
              )}
            >
              {d.getDate()}
            </span>
          </button>
        );
      })}
    </div>
  );
}
