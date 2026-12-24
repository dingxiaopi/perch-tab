import { toggleCountdownPin } from '@/store/widgetActions';
import { CalendarPlus, Pin } from 'lucide-react';
import { getLang, t } from '@/i18n';
import {
  fmtMonthDayShort,
  fmtWeekdayShort,
  orderedCountdowns,
  ymd,
  type CountdownEvent,
} from '@/lib/date';
import { useLunarReady, useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { countdownsFor, useData } from '@/store/data';
import { openWidget, type WidgetProps } from './registry';
import { WidgetShell } from './shell';

export default function Countdown({ id, cols, preview }: WidgetProps) {
  const now = useNow(60_000);
  const personal = useData((s) => countdownsFor(s, id));
  const list: CountdownEvent[] = preview
    ? [t('add.trip'), t('add.demoTodo2'), t('add.demoTodo3')].map((title, i) => ({
        title,
        id: String(i),
        color: ['#7862c9', '#2ec5a0', '#ffb547'][i]!,
        date: ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 12 + i * 6)),
        calendar: 'solar',
        repeat: 'none',
      }))
    : personal;
  const lunar = list.some((e) => e.calendar === 'lunar');
  const ready = useLunarReady(lunar);
  if (lunar && !ready) return <WidgetShell className="animate-pulse" />;

  const ordered = orderedCountdowns(list, now);
  const main = ordered[0];
  const color = main?.ev.color ?? '#7d91ff';
  const background = `var(--w-skin, radial-gradient(ellipse at 75% 100%, color-mix(in srgb, ${color} 65%, #222956), transparent 75%), linear-gradient(155deg, #13172f, #283660))`;
  if (!main) {
    return (
      <WidgetShell
        plain
        className="flex flex-col items-center justify-center gap-3 text-white"
        style={{ background }}
      >
        <Horizon />
        <CalendarPlus size={28} strokeWidth={1.6} className="relative text-white/90" />
        <button
          data-no-drag
          onClick={() => openWidget('countdown', id)}
          className="relative rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium hover:brightness-110"
        >
          {t('countdown.add')}
        </button>
      </WidgetShell>
    );
  }

  const wide = cols >= 4;
  const featured = wide || ordered.length === 1;
  const rows = featured ? ordered.slice(1) : ordered;
  const days = Math.abs(main.days);

  return (
    <WidgetShell plain className="flex text-white" style={{ background }}>
      <Horizon />
      {featured && (
        <div
          className={cn(
            'relative flex min-w-0 flex-col px-3.5 py-3',
            rows.length ? 'w-[46%] shrink-0' : 'flex-1',
          )}
        >
          <div className="flex items-center justify-between text-xs font-medium text-white/75">
            {t(main.days < 0 ? 'countdown.since' : 'countdown.until')}
            {rows.length > 0 && <PinButton ev={main.ev} id={id} featured />}
          </div>
          <span className="truncate text-base font-semibold" title={main.ev.title}>
            {main.ev.title}
          </span>
          <span className="mt-auto flex items-baseline gap-1">
            {days === 0 ? (
              <span className="text-[26px] font-bold">{t('countdown.today')}</span>
            ) : (
              <>
                <span
                  className="font-display font-bold leading-none tracking-tight tabular-nums"
                  style={{
                    fontSize: days >= 100000 ? 22 : days >= 10000 ? 27 : days >= 1000 ? 34 : 48,
                  }}
                >
                  {days}
                </span>
                <span className="text-xs text-white/85">
                  {t(days === 1 ? 'countdown.day' : 'countdown.days')}
                </span>
              </>
            )}
          </span>
          <span className="mt-1 truncate text-[11px] text-white/75 tabular-nums">
            {fmtMonthDayShort(main.date)} · {fmtWeekdayShort(main.date)}
          </span>
        </div>
      )}
      {!!rows.length && (
        <div
          className={cn(
            'relative min-w-0 flex-1 py-2',
            wide ? 'px-3.5' : 'px-2.5',
            featured && 'border-l border-white/15',
          )}
        >
          <ul data-scroll className="scroll-none h-full overflow-y-auto overscroll-contain">
            {rows.map(({ ev, days, date }) => (
              <li
                key={ev.id}
                style={{ height: 100 / Math.min(rows.length, 3) + '%' }}
                className="group/event flex items-center justify-between gap-1 border-b border-white/10 last:border-0"
                title={ev.title + ' · ' + fmtMonthDayShort(date)}
              >
                <PinButton ev={ev} id={id} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-medium">{ev.title}</div>
                  <div className="truncate text-[10.5px] text-white/70 tabular-nums">
                    {days < 0 ? t('countdown.elapsed') + ' · ' : ''}
                    {fmtMonthDayShort(date)}
                  </div>
                </div>
                {days === 0 ? (
                  <span className="shrink-0 text-sm font-semibold">{t('cal.today')}</span>
                ) : (
                  <span
                    className={cn(
                      'shrink-0 font-display font-bold tracking-tight tabular-nums',
                      Math.abs(days) >= 1000 ? 'text-[17px]' : wide ? 'text-[22px]' : 'text-[20px]',
                    )}
                  >
                    {days > 0 && <span className="sr-only">{t('countdown.left')}</span>}
                    {Math.abs(days)}
                    <span className="ml-0.5 text-[11px] font-normal text-white/85">
                      {t(
                        !wide && getLang() === 'en'
                          ? 'countdown.daysShort'
                          : Math.abs(days) === 1
                            ? 'countdown.day'
                            : 'countdown.days',
                      )}
                    </span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </WidgetShell>
  );
}

function PinButton({
  id,
  ev,
  featured = false,
}: {
  id: string;
  ev: CountdownEvent;
  featured?: boolean;
}) {
  const label = t(ev.pinned ? 'countdown.unpin' : 'countdown.pin');
  return (
    <button
      data-no-drag
      title={label}
      aria-label={label}
      aria-pressed={!!ev.pinned}
      onClick={() => toggleCountdownPin(id, ev.id)}
      className={cn(
        'relative grid size-5 shrink-0 place-items-center rounded-full hover:bg-white/15',
        featured ? '-my-0.5 -mr-1' : '-mx-1',
      )}
    >
      {!featured && !ev.pinned && (
        <span
          className="size-[7px] rounded-full group-hover/event:hidden"
          style={{ background: ev.color }}
        />
      )}
      <Pin
        size={12}
        fill={ev.pinned ? 'currentColor' : 'none'}
        className={cn(
          'absolute',
          !featured &&
            !ev.pinned &&
            'opacity-0 group-hover/event:opacity-100 [button:focus-visible_&]:opacity-100',
        )}
      />
    </button>
  );
}

function Horizon() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute top-[38%] -left-[24%] size-[148%] -rotate-25 rounded-[50%] border-t border-white/35 bg-linear-to-b from-[#14152d]/60 to-transparent shadow-[0_-6px_25px_-3px_#ffcbc859,inset_0_4px_12px_-6px_#ffdfccaa] [[data-skin]_&]:hidden"
      />
      <svg
        aria-hidden
        viewBox="0 0 154 154"
        className="pointer-events-none absolute right-0 top-0 h-full text-white/55 [[data-skin]_&]:hidden"
      >
        <path fill="currentColor" d="M115 9l.6 2.5 2.4.5-2.4.5-.6 2.5-.6-2.5-2.4-.5 2.4-.5z" />
        {[
          [13, 15],
          [85, 35],
          [81, 9],
          [137, 33],
          [122, 27],
          [98, 18],
          [77, 25],
          [142, 16],
          [23, 42],
          [33, 24],
          [102, 39],
          [62, 17],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i % 3 ? 0.6 : 0.95}
            opacity={i % 3 ? 0.7 : 1}
            fill="currentColor"
          />
        ))}
      </svg>
      <div className="grain pointer-events-none absolute inset-0" />
    </>
  );
}
