/** 放假安排详情：今年和明年的全部假期与调休。 */
import { t } from '@/i18n';
import { fmtMonthDayShort, fmtWeekdayShort, lunarLib, parseYmd, ymd } from '@/lib/date';
import { useLunarReady } from '@/lib/hooks';
import { holidayPeriods } from '@/lib/holidays';
import { cn } from '@/lib/utils';

export default function HolidayPanel() {
  useLunarReady(true);
  const lib = lunarLib();
  if (!lib) return <div className="h-60" />;
  const year = new Date().getFullYear();
  const today = ymd(new Date());
  const all = holidayPeriods(lib, [year, year + 1]);
  const day = (d: string) => `${fmtMonthDayShort(parseYmd(d))} ${fmtWeekdayShort(parseYmd(d))}`;

  return (
    <div className="scroll-thin max-h-[64vh] overflow-y-auto px-6 pb-6">
      {/* 整年都已过去的不显示（例如 12 月时只看明年） */}
      {[year, year + 1]
        .filter((y) => y > year || all.some((p) => p.start.startsWith(String(y)) && p.end >= today))
        .map((y) => {
          const list = all.filter((p) => p.start.startsWith(String(y)));
          return (
            <section key={y} className="mb-4">
              <h4 className="mb-2 px-1 text-[12.5px] font-medium text-muted">{y}</h4>
              {list.length ? (
                <ul className="divide-y divide-[var(--panel-line)] overflow-hidden rounded-[14px] bg-card shadow-[inset_0_0_0_0.5px_var(--panel-line)]">
                  {list.map((p) => {
                    const past = p.end < today;
                    return (
                      <li
                        key={p.target}
                        className={cn('flex items-center gap-3 px-4 py-2.5', past && 'opacity-45')}
                      >
                        <span className="w-16 shrink-0 text-[14px] font-medium">{p.name}</span>
                        <div className="min-w-0 flex-1 text-[12.5px]">
                          <div className="tabular-nums">
                            {day(p.start)} – {day(p.end)}
                          </div>
                          {p.workdays.length > 0 && (
                            <div className="truncate text-[11.5px] text-muted">
                              {t('holiday.workdays')} {p.workdays.map(day).join('、')}
                            </div>
                          )}
                        </div>
                        <span className="shrink-0 rounded-full bg-[#ff453a]/10 px-2 py-0.5 text-[12px] font-medium text-[#ff453a]">
                          {t('holiday.offDays', { n: p.days })}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-[14px] bg-card px-4 py-6 text-center text-[12.5px] text-muted">
                  {t('holiday.unpublished')}
                </p>
              )}
            </section>
          );
        })}
    </div>
  );
}
