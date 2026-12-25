import { useState, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, CornerDownRight } from 'lucide-react';
import { dueLabel } from '@/components/ui/TodoDue';
import { Button, IconButton } from '@/components/ui/controls';
import { fmtDate, fmtMonthDayShort, fmtWeekdayShort, ymd } from '@/lib/date';
import { formatMinutes } from '@/lib/focusStats';
import { cn } from '@/lib/utils';
import { useUI } from '@/store/ui';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import type { PanelProps } from '../define';
import {
  buildReview,
  forgetCleared,
  MAX_NOTE,
  moveToNextWeek,
  noteKey,
  openThisWeek,
  reviewConfig,
  reviewReport,
  useReview,
  weekDates,
  weekRange,
  weeksBack,
} from './data';
import { t } from './messages';
import { cellColor, reviewRows } from './rows';

export default function ReviewPanel({ id }: PanelProps) {
  const [offset, setOffset] = useState(0);
  const { review, week, source, today } = useReview(offset);
  const [{ notes }, setConfig] = useWidgetConfig(reviewConfig, id);
  const { copied, copy } = useCopy();

  const key = noteKey(week);
  const note = notes[key] ?? '';
  const start = week[0]!;
  const back = offset + weeksBack(start, source, Object.keys(notes));
  const previous = buildReview(weekDates(start, start.getDay() === 1, 1), source);
  const open = offset === 0 ? openThisWeek(week, source.todos) : [];
  const nextWeek = ymd(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7));
  const rows = reviewRows(review);
  const active = review.days.filter((d) => d.tasks.length);

  const writeNote = (text: string) =>
    setConfig(({ notes: { [key]: _old, ...rest } }) => ({
      notes: text.trim() ? { ...rest, [key]: text } : rest,
    }));

  return (
    // 先看后写：打开时焦点在内容上，方向键可以滚动，手机不会弹出键盘
    <div
      data-autofocus
      tabIndex={-1}
      className="scroll-thin min-h-0 overflow-y-auto overscroll-contain px-6 pb-6 pt-1 outline-none max-sm:px-4"
    >
      <div className="flex items-center gap-1">
        <IconButton
          label={t('prev')}
          disabled={offset >= back}
          onClick={() => setOffset(offset + 1)}
          className="disabled:opacity-30"
        >
          <ChevronLeft size={18} />
        </IconButton>
        <div className="min-w-0 text-center" aria-live="polite">
          <h3 className="min-w-[150px] text-[14px] font-semibold leading-tight">
            {offset === 0
              ? t('thisWeek')
              : offset === 1
                ? t('lastWeek')
                : t('weeksAgo', { n: offset })}
          </h3>
          <p className="text-[11.5px] text-muted tabular-nums">{weekRange(week)}</p>
        </div>
        <IconButton
          label={t('next')}
          disabled={!offset}
          onClick={() => setOffset(offset - 1)}
          className="disabled:opacity-30"
        >
          <ChevronRight size={18} />
        </IconButton>
        <Button
          size="sm"
          className="ml-auto"
          onClick={() => copy(reviewReport(week, review, note))}
        >
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
          {t(copied ? 'copied' : 'copy')}
        </Button>
      </div>

      <dl
        className={cn(
          'mt-3 grid gap-2',
          rows.length > 2 ? 'grid-cols-[1fr_1.45fr_1fr] sm:grid-cols-3' : 'grid-cols-2',
        )}
      >
        {rows.map((row) => (
          <div key={row.key} className="min-w-0 rounded-2xl bg-card px-3 py-2.5 max-sm:px-2.5">
            <dt className="truncate text-[11.5px] text-muted">{row.label}</dt>
            <dd className="mt-0.5 truncate text-[17px] font-semibold tabular-nums max-sm:whitespace-normal max-sm:text-[15px] max-sm:leading-tight">
              {row.total(review)}
            </dd>
            <dd className="truncate text-[11px] text-muted tabular-nums max-sm:text-[10.5px] max-sm:tracking-tight max-sm:whitespace-normal">
              {t('before', { value: row.total(previous) })}
            </dd>
          </div>
        ))}
      </dl>

      <table className="mt-3 w-full table-fixed border-separate border-spacing-1 text-center text-[12px] tabular-nums">
        <caption className="sr-only">{t('byDay')}</caption>
        <thead>
          <tr className="text-[11px] text-muted">
            <td className="w-[76px] max-sm:w-[52px]" />
            {review.days.map((d) => (
              <th
                key={d.day}
                scope="col"
                title={fmtDate(d.date)}
                aria-current={d.day === today ? 'date' : undefined}
                className={cn('font-medium', d.day === today && 'text-accent')}
              >
                {fmtWeekdayShort(d.date)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className="truncate text-left text-[11.5px] font-normal text-muted">
                {row.label}
              </th>
              {review.days.map((d) => {
                const n = row.value(d);
                return (
                  <td
                    key={d.day}
                    className={cn(
                      'h-8 rounded-[8px]',
                      d.day > today ? 'opacity-50' : '',
                      'bg-field',
                    )}
                    style={{ background: cellColor(row, review, d) }}
                  >
                    {n > 0 ? row.short(n) : <span className="sr-only">0</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <Section title={t('note')}>
        <textarea
          key={key}
          value={note}
          maxLength={MAX_NOTE}
          rows={3}
          onChange={(e) => writeNote(e.target.value)}
          aria-label={t('note')}
          placeholder={t('notePlaceholder')}
          className="block w-full resize-y rounded-[12px] bg-field px-3 py-2.5 text-[13.5px] leading-relaxed outline-none placeholder:text-faint focus:ring-2 focus:ring-accent/40"
        />
      </Section>

      {open.length > 0 && (
        <Section
          title={t('open')}
          count={open.length}
          action={
            open.length > 1 && (
              <button
                onClick={() =>
                  moveToNextWeek(
                    open.map((x) => x.id),
                    nextWeek,
                  )
                }
                className="text-xs text-muted hover:text-fg"
              >
                {t('allToNext')}
              </button>
            )
          }
        >
          <ul>
            {open.map((x) => (
              <li
                key={x.id}
                className="flex items-center gap-2 rounded-[10px] px-1.5 py-1 text-[13.5px] hover:bg-hover"
              >
                <button
                  onClick={() =>
                    useUI.getState().openModal({ type: 'widget', kind: 'todo', id: x.id })
                  }
                  title={x.text}
                  className="min-w-0 flex-1 truncate text-left"
                >
                  {x.text}
                </button>
                <span
                  className={cn(
                    'shrink-0 text-xs tabular-nums',
                    x.due! < today ? 'text-red-500' : 'text-muted',
                  )}
                >
                  {dueLabel(x, today)}
                </span>
                <button
                  onClick={() => moveToNextWeek([x.id], nextWeek)}
                  aria-label={t('toNextOne', { name: x.text })}
                  className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted hover:bg-hover hover:text-fg"
                >
                  <CornerDownRight size={13} aria-hidden />
                  {t('toNext')}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-1 px-1.5 text-[11.5px] text-faint">{t('openHint')}</p>
        </Section>
      )}

      <Section title={t('tasks')} count={review.done}>
        {!active.length && <p className="px-1.5 text-[13px] text-muted">{t('noTasks')}</p>}
        <ul className="space-y-1.5">
          {active.map((d) => (
            <li key={d.day} className="flex gap-3 px-1.5 text-[13.5px]">
              <span className="w-[92px] shrink-0 whitespace-nowrap pt-px text-[12px] text-muted">
                {fmtMonthDayShort(d.date)} {fmtWeekdayShort(d.date)}
              </span>
              <ul className="min-w-0 flex-1 space-y-0.5">
                {d.tasks.map((x) => (
                  <li key={x.id} className="[overflow-wrap:anywhere]">
                    {x.text}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Section>

      {review.projects.length > 0 && (
        <Section title={t('projects')}>
          <ul className="space-y-1.5 px-1.5 text-[13px]">
            {review.projects.map((p) => (
              <Bar
                key={p.id}
                name={p.name}
                value={formatMinutes(p.minutes)}
                part={p.minutes / review.projects[0]!.minutes}
                color="#ff6b5e"
              />
            ))}
          </ul>
        </Section>
      )}

      {review.progress.length > 0 && (
        <Section title={t('progress')}>
          <ul className="space-y-1 px-1.5 text-[13.5px]">
            {review.progress.map((p) => (
              <li key={p.key} className="[overflow-wrap:anywhere]">
                <span className="text-muted">{p.name}</span> {p.text}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {review.habits.length > 0 && (
        <Section title={t('habits')}>
          <ul className="space-y-1.5 px-1.5 text-[13px]">
            {review.habits.map((h) => (
              <Bar
                key={h.id}
                name={h.name}
                value={t('days', { n: h.count })}
                part={h.count / 7}
                color={h.color}
              />
            ))}
          </ul>
        </Section>
      )}

      <p className="mt-5 text-[11.5px] leading-relaxed text-faint">{t('hint')}</p>
      {source.cleared.length > 0 && (
        <button
          onClick={forgetCleared}
          className="mt-1 text-[11.5px] text-muted underline-offset-2 hover:text-fg hover:underline"
        >
          {t('forget', { n: source.cleared.length })}
        </button>
      )}
    </div>
  );
}

function Section({
  title,
  count,
  action,
  children,
}: {
  title: string;
  count?: number;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mt-5" aria-label={title}>
      <div className="mb-1.5 flex items-center gap-1.5 px-1.5">
        <h3 className="text-[13px] font-semibold">{title}</h3>
        {!!count && <span className="text-xs text-muted tabular-nums">{count}</span>}
        <span className="ml-auto">{action}</span>
      </div>
      {children}
    </section>
  );
}

function Bar({
  name,
  value,
  part,
  color,
}: {
  name: string;
  value: string;
  part: number;
  color: string;
}) {
  return (
    <li className="flex items-center gap-2">
      <span className="w-32 truncate max-sm:w-24" title={name}>
        {name}
      </span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-field" aria-hidden>
        <span
          className="block h-full rounded-full"
          style={{ width: `${part * 100}%`, background: color }}
        />
      </span>
      <span className="w-20 shrink-0 text-right text-[12px] text-muted tabular-nums">{value}</span>
    </li>
  );
}
