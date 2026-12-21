import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getLang, t } from '@/i18n';
import {
  calendarDate,
  daysBetween,
  fmtDate,
  fmtWeekdayShort,
  lunarInfo,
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
  dual = false,
  onToday,
}: {
  dual?: boolean;
  onToday?: () => void;
  value: string;
  calendar: CountdownEvent['calendar'];
  onChange: (date: string) => void;
}) {
  const monday = useSettings((s) => s.weekStartsMonday);
  const lunar = calendar === 'lunar';
  const zh = getLang() === 'zh';
  const combined = dual && zh;
  const ready = useLunarReady(lunar || combined);
  if (lunar && !ready) return <div className="h-72 animate-pulse rounded-2xl bg-field" />;
  const names = lunarLib()?.LunarUtil;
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
  const selectedDate = calendarDate(year, month, day, calendar);
  const info = combined ? lunarInfo(selectedDate) : null;
  const weekend = [0, 6].includes(selectedDate.getDay());
  const status = info?.holiday
    ? info.holiday.name + t(info.holiday.work ? 'cal.workday' : 'cal.holiday')
    : weekend
      ? t('cal.weekend')
      : '';
  const tags = info
    ? [...info.festivals.filter((name) => name !== info.holiday?.name), info.jieqi, status].filter(
        Boolean,
      )
    : [];
  return (
    <div
      role="group"
      aria-label={t('countdown.date')}
      className="shrink-0 rounded-2xl bg-card px-3 py-2.5 max-sm:px-1.5 ring-1 ring-inset ring-line"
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
            onClick={onToday ?? goToday}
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
          <span key={i} className={cn('py-1', dual && h.weekend ? 'text-[#ff453a]' : 'text-muted')}>
            {h.label}
          </span>
        ))}
        {Array.from({ length }, (_, i) => {
          const n = i + 1;
          const selected = n === Math.min(day, length);
          const isWeekend = heads[(offset + i) % 7]?.weekend;
          const label = lunar && zh ? names?.DAY[n] : n;
          if (combined) {
            const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
            const li = lunarInfo(date);
            const badge = li.holiday ? t(li.holiday.work ? 'cal.work' : 'cal.off') : '';
            const special = li.festivals.length || li.jieqi;
            const description = [
              fmtDate(date),
              fmtWeekdayShort(date),
              li.monthDay,
              ...li.festivals,
              li.jieqi,
              badge || (isWeekend && t('cal.weekend')),
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <button
                key={n}
                data-date={ymd(date)}
                aria-label={String(label)}
                aria-description={description}
                title={description}
                aria-pressed={selected}
                style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                className={cn(
                  'relative flex h-[45px] max-sm:h-[42px] max-sm:pt-1 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-[11px] transition-colors',
                  selected ? 'bg-accent text-white shadow-sm' : 'hover:bg-hover',
                  !selected && todayIndex === n && 'ring-1 ring-inset ring-accent',
                )}
                onClick={() => pick(year, month, n)}
              >
                {badge && (
                  <span
                    className={cn(
                      'absolute right-1 top-0.5 text-[9px] font-semibold leading-none max-sm:right-0.5 max-sm:top-0.5 max-sm:text-[8px]',
                      !selected && (li.holiday?.work ? 'text-muted' : 'text-[#ff453a]'),
                    )}
                  >
                    {badge}
                  </span>
                )}
                <span
                  className={cn(
                    'font-semibold leading-none',
                    lunar ? 'text-[13px] max-sm:text-[12px]' : 'text-[15px]',
                    !selected &&
                      (todayIndex === n
                        ? 'text-accent'
                        : (li.holiday ? !li.holiday.work : isWeekend) && 'text-[#ff453a]'),
                  )}
                >
                  {label}
                </span>
                <span
                  className={cn(
                    'max-w-full truncate px-0.5 text-[10.5px] leading-tight',
                    selected ? 'text-white/90' : special ? 'text-accent' : 'text-muted',
                  )}
                >
                  {lunar ? date.getMonth() + 1 + '/' + date.getDate() : li.short}
                </span>
              </button>
            );
          }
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
                    : isWeekend && 'text-muted'),
              )}
              onClick={() => pick(year, month, n)}
            >
              {label}
            </button>
          );
        })}
      </div>
      <div
        className="mt-2 flex flex-wrap items-center justify-center gap-1.5 border-t border-line pt-2 text-center text-xs text-muted"
        aria-live="polite"
      >
        <span className={combined ? 'font-medium text-fg' : undefined}>
          {lunar && !combined && t('countdown.solar') + ' · '}
          {fmtDate(selectedDate)}
        </span>
        {dual && fmtWeekdayShort(selectedDate)}
        {info && (
          <span>
            · {t('countdown.lunar')}
            {info.monthDay}
          </span>
        )}
        {tags.map((tag) => (
          <span
            key={tag}
            className={cn(
              'rounded-md px-1.5 py-0.5 text-[11px] font-medium',
              tag !== status
                ? 'bg-accent-soft text-accent'
                : info?.holiday?.work
                  ? 'bg-field text-muted'
                  : 'bg-red-500/10 text-red-500',
            )}
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}
