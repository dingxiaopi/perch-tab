import { CalendarPlus } from 'lucide-react';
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
          <span className="text-xs font-medium text-white/75">
            {t(main.days < 0 ? 'countdown.since' : 'countdown.until')}
          </span>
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
            'relative min-w-0 flex-1 px-3.5 py-2',
            featured && 'border-l border-white/15',
          )}
        >
          <ul data-scroll className="scroll-none h-full overflow-y-auto overscroll-contain">
            {rows.map(({ ev, days, date }) => (
              <li
                key={ev.id}
                style={{ height: 100 / Math.min(rows.length, 3) + '%' }}
                className="flex items-center justify-between gap-1.5 border-b border-white/10 last:border-0"
                title={ev.title + ' · ' + fmtMonthDayShort(date)}
              >
                <span className="size-1.5 shrink-0 rounded-full" style={{ background: ev.color }} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium">{ev.title}</div>
                  {days < 0 && (
                    <div className="text-[10px] text-white/75">{t('countdown.elapsed')}</div>
                  )}
                </div>
                {days === 0 ? (
                  <span className="shrink-0 text-sm font-semibold">{t('cal.today')}</span>
                ) : (
                  <span
                    className={cn(
                      'shrink-0 font-display font-bold tracking-tight tabular-nums',
                      Math.abs(days) >= 1000 ? 'text-[17px]' : 'text-[22px]',
                    )}
                  >
                    {days > 0 && <span className="sr-only">{t('countdown.left')}</span>}
                    {Math.abs(days)}
                    <span className="ml-1 text-[11px] font-normal text-white/85">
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

function Horizon() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute top-[38%] -left-[24%] size-[148%] -rotate-25 rounded-[50%] border-t border-white/35 bg-linear-to-b from-[#14152d]/60 to-transparent shadow-[0_-6px_25px_-3px_#ffcbc859,inset_0_4px_12px_-6px_#ffdfccaa] [[data-skin]_&]:hidden"
      />
      <div className="grain pointer-events-none absolute inset-0" />
    </>
  );
}
