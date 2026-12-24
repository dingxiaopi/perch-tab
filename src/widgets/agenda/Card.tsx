import { CalendarClock } from 'lucide-react';
import { fmtMonthDayShort, fmtWeekday, fmtWeekdayShort, parseYmd } from '@/lib/date';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useUI } from '@/store/ui';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { completeTodo, useAgenda, type AgendaDay, type AgendaItem } from './data';
import { t } from './messages';

const GLASS =
  'radial-gradient(ellipse at 0% 0%, #5468c9b8, transparent 65%), linear-gradient(150deg, #232d5cf0, #121a36f4)';

export default function AgendaCard({ cols, rows, preview }: WidgetProps) {
  const now = useNow(60_000);
  const { agenda, hasCalendar } = useAgenda(now, preview);
  const side = cols >= 4 && rows < 4;

  const heading = side ? (
    <div className="flex w-[92px] shrink-0 flex-col justify-center border-r border-[var(--w-line)] pl-4">
      <span className="text-[12px] text-[var(--w-muted)]">{fmtWeekday(now)}</span>
      <span className="font-display text-[42px] font-semibold leading-none tabular-nums">
        {now.getDate()}
      </span>
      <span className="mt-1.5 text-[11.5px] text-[var(--w-muted)]">{fmtMonthDayShort(now)}</span>
    </div>
  ) : (
    <div className="flex items-baseline gap-1.5 px-3.5 pb-1 pt-2.5">
      <span className="font-display text-[19px] font-semibold leading-none tabular-nums">
        {now.getDate()}
      </span>
      <span className="text-[11.5px] text-[var(--w-muted)]">{fmtWeekday(now)}</span>
    </div>
  );

  return (
    <WidgetShell glass={GLASS} className={cn('flex', !side && 'flex-col')}>
      {heading}
      {agenda.length ? (
        <ul
          data-scroll
          className={cn(
            'scroll-none min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pb-2.5 [mask-image:linear-gradient(#000_calc(100%-16px),transparent)]',
            side ? 'px-3.5 pt-2.5' : 'px-3.5',
          )}
        >
          {agenda.map((x, i) => (
            <Day key={x.day} value={x} index={i} today={now} preview={preview} />
          ))}
        </ul>
      ) : (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-2 px-3 pb-2 text-center text-[12px] text-[var(--w-muted)]">
          <CalendarClock size={24} strokeWidth={1.5} aria-hidden />
          {t('empty')}
          {!hasCalendar && (
            <button
              data-no-drag
              onClick={() => useUI.getState().openModal({ type: 'calendars' })}
              className="rounded-full bg-[var(--w-field)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--w-fg)]"
            >
              {t('subscribe')}
            </button>
          )}
        </div>
      )}
    </WidgetShell>
  );
}

function Day({
  value,
  index,
  today,
  preview,
}: {
  value: AgendaDay;
  index: number;
  today: Date;
  preview?: boolean;
}) {
  const date = parseYmd(value.day);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const away = Math.round((date.getTime() - start.getTime()) / 86_400_000);
  const label =
    away === 0
      ? t('today')
      : away === 1
        ? t('tomorrow')
        : `${fmtMonthDayShort(date)} ${fmtWeekdayShort(date)}`;
  return (
    <li className={cn(index > 0 && 'mt-1.5')}>
      <h4 className="text-[10.5px] font-medium leading-[16px] text-[var(--w-muted)]">{label}</h4>
      <ul>
        {value.items.map((item) => (
          <Item key={item.key} item={item} preview={preview} />
        ))}
      </ul>
    </li>
  );
}

function Item({ item, preview }: { item: AgendaItem; preview?: boolean }) {
  return (
    <li className="flex min-w-0 items-center gap-2 text-[12.5px] leading-[21px]" title={item.title}>
      {item.todoId ? (
        <button
          data-no-drag
          aria-label={t('check', { name: item.title })}
          onClick={() => !preview && completeTodo(item.todoId!)}
          className="size-[13px] shrink-0 rounded-full border-[1.5px] border-[var(--w-muted)] hover:bg-[var(--w-field)]"
        />
      ) : (
        <span className="flex w-[13px] shrink-0 justify-center" aria-hidden>
          <i className="h-[14px] w-[3px] rounded-full" style={{ background: item.color }} />
        </span>
      )}
      <span className="min-w-0 flex-1 truncate">{item.title}</span>
      {(item.overdue || item.time) && (
        <span
          className={cn(
            'shrink-0 text-[11px] tabular-nums',
            item.overdue
              ? 'rounded bg-red-500/85 px-1 leading-[16px] text-white'
              : 'text-[var(--w-muted)]',
          )}
        >
          {item.overdue ? t('overdue') : item.time}
        </span>
      )}
    </li>
  );
}
