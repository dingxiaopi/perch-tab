import { fmtMonthDayShort, weekdayHeads } from '@/lib/date';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useReview, weekRange } from './data';
import { t } from './messages';
import { cellColor, reviewRows } from './rows';

const GLASS =
  'radial-gradient(ellipse at 0% 0%, #2b9385b0, transparent 65%), linear-gradient(150deg, #1d3d40f0, #10222cf4)';

/** 左边是标签和合计，右边七天，各行对齐 */
const ROW = 'grid grid-cols-[92px_repeat(7,minmax(0,1fr))] gap-x-1.5';

export default function ReviewCard({ cols, preview }: WidgetProps) {
  const { review, week, today } = useReview(0, preview);
  const monday = useSettings((s) => s.weekStartsMonday);
  const wide = cols >= 4;
  const rows = reviewRows(review);
  const range = `${fmtMonthDayShort(week[0]!)} – ${week[6]!.getDate()}`;

  if (!wide)
    return (
      <WidgetShell glass={GLASS} className="flex flex-col p-3.5">
        <div className="truncate text-[13.5px] font-semibold leading-tight">{t('thisWeek')}</div>
        <div className="truncate text-[11px] text-[var(--w-muted)]" title={weekRange(week)}>
          {range}
        </div>
        <dl className="mt-auto space-y-1">
          {rows.map((row) => (
            <div key={row.key} className="flex min-w-0 items-baseline justify-between gap-2">
              <dt className="shrink-0 text-[11px] text-[var(--w-muted)]">{row.label}</dt>
              <dd className="truncate text-[13px] font-semibold tabular-nums">
                {row.total(review)}
              </dd>
            </div>
          ))}
        </dl>
      </WidgetShell>
    );
  return (
    <WidgetShell glass={GLASS} className="flex flex-col gap-1.5 p-3.5">
      <div className={ROW}>
        <span className="truncate text-[12px] font-semibold leading-none" title={weekRange(week)}>
          <span className="sr-only">{t('thisWeek')} </span>
          {range}
        </span>
        {weekdayHeads(monday).map(({ label }, i) => (
          <span
            key={i}
            aria-hidden
            className={cn(
              'text-center text-[10.5px] leading-none',
              review.days[i]!.day === today ? 'font-bold' : 'text-[var(--w-muted)]',
            )}
          >
            {label}
          </span>
        ))}
      </div>
      {rows.map((row) => (
        <div key={row.key} className={cn(ROW, 'min-h-0 flex-1')}>
          <div className="flex min-w-0 flex-col justify-center">
            <div className="truncate text-[10.5px] leading-[13px] text-[var(--w-muted)]">
              {row.label}
            </div>
            <div className="truncate text-[13px] font-semibold leading-[16px] tabular-nums">
              {row.total(review)}
            </div>
          </div>
          {/* 每天的数字在详情里有表格，这里只作图示 */}
          {review.days.map((d) => (
            <span
              key={d.day}
              aria-hidden
              className="rounded-[6px] bg-[var(--w-field)]"
              style={{ background: cellColor(row, review, d) }}
            />
          ))}
        </div>
      ))}
    </WidgetShell>
  );
}
