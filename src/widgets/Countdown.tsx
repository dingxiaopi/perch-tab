import { CalendarPlus } from 'lucide-react';
import {
  ymd,
  type CountdownEvent,
  daysUntil,
  fmtMonthDayShort,
  fmtWeekdayShort,
  nextOccurrence,
} from '@/lib/date';
import { useLunarReady, useNow } from '@/lib/hooks';
import { useData } from '@/store/data';
import { useUI } from '@/store/ui';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { t } from '@/i18n';

export default function Countdown({ cols, preview }: WidgetProps) {
  const now = useNow(60_000);
  const personal = useData((s) => s.countdowns);
  const list: CountdownEvent[] = preview
    ? [t('add.trip'), t('add.demoTodo2'), t('add.demoTodo3')].map((title, i) => ({
        title,
        id: String(i),
        color: '#7665b9',
        date: ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 12 + i * 6)),
        calendar: 'solar',
        repeat: 'none',
      }))
    : personal;
  const ready = useLunarReady(list.some((e) => e.calendar === 'lunar'));
  const open = () => useUI.getState().openModal({ type: 'countdowns' });

  const upcoming = list
    .map((ev) => ({ ev, days: daysUntil(ev, now), date: nextOccurrence(ev, now) }))
    .filter((x) => x.days >= 0)
    .sort((a, b) => a.days - b.days);
  const main = upcoming.find((x) => x.ev.pinned) ?? upcoming[0];

  // 农历事件需要等农历库就绪，否则日期会算错
  if (!ready && list.some((e) => e.calendar === 'lunar'))
    return <WidgetShell plain style={{ background: 'rgb(255 255 255 / 0.12)' }} />;

  if (!main) {
    return (
      <WidgetShell className="flex flex-col items-center justify-center gap-2">
        <CalendarPlus size={26} className="text-[var(--w-muted)]" />
        <button
          data-no-drag
          onClick={open}
          className="rounded-full bg-[var(--w-field)] px-3 py-1 text-[12px]"
        >
          {t('countdown.add')}
        </button>
      </WidgetShell>
    );
  }

  const wide = cols >= 4;
  const others = upcoming.filter((x) => x !== main).slice(0, 3);

  return (
    <WidgetShell
      plain
      className="flex text-white"
      style={{ background: `linear-gradient(150deg, ${main.ev.color}, ${shade(main.ev.color)})` }}
    >
      <div className="grain pointer-events-none absolute inset-0" />
      <button
        onClick={open}
        className={`relative flex flex-col p-4 text-left ${wide ? 'w-[46%] shrink-0' : 'flex-1'}`}
      >
        <span className="text-[12px] font-medium text-white/80">{t('countdown.until')}</span>
        <span className="truncate text-[16px] font-semibold">{main.ev.title}</span>
        <span className="mt-auto flex items-baseline gap-1">
          {main.days === 0 ? (
            <span className="font-display text-[40px] font-bold leading-none">
              {t('countdown.today')}
            </span>
          ) : (
            <>
              <span className="font-display text-[54px] font-bold leading-[0.9] tracking-tight tabular-nums">
                {main.days}
              </span>
              <span className="text-[13px] font-medium text-white/85">{t('countdown.days')}</span>
            </>
          )}
        </span>
        <span className="mt-1.5 text-[11px] text-white/75 tabular-nums">
          {fmtMonthDayShort(main.date)} · {fmtWeekdayShort(main.date)}
        </span>
      </button>
      {wide && (
        <div className="relative flex min-w-0 flex-1 flex-col justify-center gap-1 border-l border-white/20 py-3 pl-3 pr-4">
          {others.map(({ ev, days }) => (
            <div
              key={ev.id}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px]"
            >
              <span className="size-2 shrink-0 rounded-full bg-white/80" />
              <span className="truncate">{ev.title}</span>
              <span className="ml-auto shrink-0 font-semibold tabular-nums">
                {days}
                <span className="ml-0.5 text-[10.5px] font-normal text-white/75">
                  {t('countdown.days')}
                </span>
              </span>
            </div>
          ))}
          {!others.length && (
            <span className="text-[12px] text-white/70">{t('countdown.noOthers')}</span>
          )}
        </div>
      )}
    </WidgetShell>
  );
}

/** 把颜色压暗一些做渐变终点 */
function shade(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1]!, 16);
  const f = (v: number) => Math.max(0, Math.round(v * 0.72));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `rgb(${r} ${g} ${b})`;
}
