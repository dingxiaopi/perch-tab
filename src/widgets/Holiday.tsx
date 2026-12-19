/** 放假安排：下一个法定假期、还有几天、调休。 */
import { t } from '@/i18n';
import { fmtMonthDayShort, lunarLib, parseYmd } from '@/lib/date';
import { useLunarReady, useNow } from '@/lib/hooks';
import { upcomingHolidays } from '@/lib/holidays';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';

export default function Holiday({ cols }: WidgetProps) {
  const ready = useLunarReady(true);
  const now = useNow(60_000);
  const lib = lunarLib();
  if (!ready || !lib)
    return <WidgetShell plain style={{ background: `var(--w-skin, ${GRADIENT})` }} />;

  const list = upcomingHolidays(lib, now);
  const next = list[0];
  const wide = cols >= 4;

  if (!next)
    return (
      <WidgetShell
        plain
        style={{ background: `var(--w-skin, ${GRADIENT})` }}
        className="flex items-center justify-center p-4 text-center text-[12.5px] text-white/85"
      >
        {t('holiday.unpublished')}
      </WidgetShell>
    );

  const start = parseYmd(next.start);
  const end = parseYmd(next.end);
  const range =
    !wide && start.getMonth() === end.getMonth()
      ? fmtMonthDayShort(start) + ' – ' + end.getDate() + '日'
      : `${fmtMonthDayShort(start)} – ${fmtMonthDayShort(end)}`;

  return (
    <WidgetShell
      plain
      style={{ background: `var(--w-skin, ${GRADIENT})` }}
      className="flex text-white"
    >
      <svg
        aria-hidden
        className={cn(
          'pointer-events-none absolute -top-1 w-[68px]',
          wide ? 'right-[52%]' : 'right-0',
        )}
        viewBox="0 0 72 116"
      >
        <g fill="none" stroke="#ffe190" strokeLinecap="round">
          <path d="M39 0V17M39 65V83" strokeWidth="2" />
          <path d="M37 82v17m2-17v19m2-19v17" strokeWidth="1.5" />
          <path d="M8 12v10M3 17h10m46 53v12m-6-6h12M14 57v6m-3-3h6" strokeWidth="1.5" />
          <circle cx="39" cy="41" r="24" fill="#f34726" />
          <ellipse cx="39" cy="41" rx="17" ry="24" fill="#ff7b35" />
          <ellipse cx="39" cy="41" rx="7" ry="24" fill="#ffb442" />
        </g>
        <g fill="#ffe497">
          <rect x="29" y="14" width="20" height="5" rx="2" />
          <rect x="29" y="63" width="20" height="5" rx="2" />
          <circle cx="39" cy="78" r="3" />
        </g>
      </svg>
      <div className="grain pointer-events-none absolute inset-0" />
      <div
        className={cn('relative flex min-w-0 flex-col p-4', wide ? 'w-[48%] shrink-0' : 'flex-1')}
      >
        <span className="text-[12px] font-medium text-white/80">
          {next.dayIndex ? t('holiday.onNow') : t('holiday.next')}
        </span>
        <span className="truncate text-[16px] font-semibold">{next.name}</span>
        <span className="mt-auto flex items-baseline gap-1">
          {next.dayIndex ? (
            <>
              <span className="text-[13px] text-white/85">{t('holiday.dayN')}</span>
              <span className="font-display text-[48px] font-bold leading-[0.9] tabular-nums">
                {next.dayIndex}
              </span>
              <span className="text-[13px] text-white/85">/ {next.days}</span>
            </>
          ) : (
            <>
              <span className="font-display text-[49px] font-bold leading-[0.9] tracking-tight tabular-nums">
                {next.daysUntil}
              </span>
              <span className="text-[13px] font-medium text-white/85">{t('countdown.days')}</span>
            </>
          )}
        </span>
        <span className="mt-1.5 truncate text-[11px] text-white/80 tabular-nums">
          {range} · {t('holiday.offDays', { n: next.days })}
        </span>
      </div>
      {wide && (
        <div className="relative flex min-w-0 flex-1 flex-col justify-evenly gap-1 border-l border-white/20 py-3 pl-3 pr-4">
          {list.slice(1, 4).map((h) => (
            <div key={h.target} className="flex items-center gap-2 text-[12.5px]">
              <span className="truncate">{h.name}</span>
              <span className="ml-auto shrink-0 text-[11px] text-white/75 tabular-nums">
                {fmtMonthDayShort(parseYmd(h.start))}
              </span>
              <span className="w-12 shrink-0 text-right font-semibold tabular-nums">
                {h.daysUntil}
                <span className="ml-0.5 text-[10.5px] font-normal text-white/75">
                  {t('countdown.days')}
                </span>
              </span>
            </div>
          ))}
          {next.workdays.length > 0 && (
            <div className="mt-1 truncate text-[11px] text-white/75">
              {t('holiday.workdays')}{' '}
              {next.workdays.map((d) => fmtMonthDayShort(parseYmd(d))).join('、')}
            </div>
          )}
        </div>
      )}
    </WidgetShell>
  );
}

const GRADIENT =
  'radial-gradient(circle at 85% 12%,#ff8c44,transparent 52%),linear-gradient(150deg,#ee5041,#b71133)';
