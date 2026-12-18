import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getLang, t } from '@/i18n';
import {
  calendarDate,
  daysBetween,
  fmtDate,
  lunarLib,
  monthLength,
  pad,
  weekdayHeads,
  ymd,
  type CountdownEvent,
} from '@/lib/date';
import { useLunarReady } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import { IconButton } from './controls';

/** 公历和农历都以各自的年月日保存，星期和选中日期摘要按对应公历日显示。 */
export function DatePicker({
  value,
  calendar,
  onChange,
}: {
  value: string;
  calendar: CountdownEvent['calendar'];
  onChange: (date: string) => void;
}) {
  const monday = useSettings((s) => s.weekStartsMonday);
  const lunar = calendar === 'lunar';
  const ready = useLunarReady(lunar);
  if (lunar && !ready) return <div className="h-72 animate-pulse rounded-2xl bg-field" />;
  const names = lunarLib()?.LunarUtil;
  const zh = getLang() === 'zh';
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const first = calendarDate(year, month, 1, calendar);
  const offset = (first.getDay() + (monday ? 6 : 0)) % 7;
  const length = monthLength(year, month, calendar);
  const today = new Date();
  const todayIndex = daysBetween(first, today) + 1;
  const min = Math.min(1900, year);
  const max = Math.max(2100, year);
  const pick = (y: number, m: number, d = day) => {
    const last = monthLength(y, m, calendar);
    onChange(`${y}-${pad(m)}-${pad(Math.min(d, last))}`);
  };
  const goToday = () => {
    if (!lunar) return onChange(ymd(today));
    const date = lunarLib()!.Solar.fromDate(today).getLunar();
    pick(date.getYear(), Math.abs(date.getMonth()), date.getDay());
  };
  const heads = weekdayHeads(monday);
  return (
    <div
      role="group"
      aria-label={t('countdown.date')}
      className="rounded-2xl bg-card px-3 py-2.5 ring-1 ring-inset ring-line"
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          <select
            aria-label={t('countdown.year')}
            value={year}
            onChange={(e) => pick(Number(e.target.value), month)}
            className="h-8 rounded-lg bg-field px-2 text-[13px] font-semibold tabular-nums hover:bg-hover"
          >
            {Array.from({ length: max - min + 1 }, (_, i) => (
              <option value={min + i} key={i}>
                {min + i}
                {zh && '年'}
              </option>
            ))}
          </select>
          <select
            aria-label={t('countdown.month')}
            value={month}
            onChange={(e) => pick(year, Number(e.target.value))}
            className="h-8 rounded-lg bg-field px-2 text-[13px] font-semibold hover:bg-hover"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option value={i + 1} key={i}>
                {zh
                  ? (lunar ? names?.MONTH[i + 1] : i + 1) + '月'
                  : lunar
                    ? i + 1
                    : new Date(2024, i, 1).toLocaleString('en', { month: 'short' })}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center">
          <IconButton
            label={t('cal.prev')}
            disabled={year === min && month === 1}
            onClick={() => (month === 1 ? pick(year - 1, 12) : pick(year, month - 1))}
          >
            <ChevronLeft size={16} />
          </IconButton>
          <button
            onClick={goToday}
            className="rounded-lg px-1.5 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
          >
            {t('cal.today')}
          </button>
          <IconButton
            label={t('cal.next')}
            disabled={year === max && month === 12}
            onClick={() => (month === 12 ? pick(year + 1, 1) : pick(year, month + 1))}
          >
            <ChevronRight size={16} />
          </IconButton>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-7 place-items-center gap-y-0.5 text-center text-xs tabular-nums">
        {heads.map((h, i) => (
          <span key={i} className="py-1 text-muted">
            {h.label}
          </span>
        ))}
        {Array.from({ length }, (_, i) => {
          const n = i + 1;
          const selected = n === Math.min(day, length);
          return (
            <button
              key={n}
              aria-pressed={selected}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              className={cn(
                'size-8 rounded-[10px] text-[13px] transition-colors',
                selected ? 'bg-accent font-semibold text-white shadow-sm' : 'hover:bg-hover',
                !selected &&
                  (todayIndex === n
                    ? 'font-semibold text-accent ring-1 ring-inset ring-accent'
                    : heads[(offset + i) % 7]?.weekend && 'text-muted'),
              )}
              onClick={() => pick(year, month, n)}
            >
              {lunar && zh ? names?.DAY[n] : n}
            </button>
          );
        })}
      </div>
      <div
        className="mt-2 border-t border-line pt-2 text-center text-xs text-muted"
        aria-live="polite"
      >
        {lunar && t('countdown.solar') + ' · '}
        {fmtDate(calendarDate(year, month, day, calendar))}
      </div>
    </div>
  );
}
