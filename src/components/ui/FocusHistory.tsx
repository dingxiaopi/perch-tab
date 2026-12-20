/** 专注历史：最近 16 周热力图、本周与上周合计、本周各项目用时。 */
import { useMemo, useState } from 'react';
import { t } from '@/i18n';
import { fmtDate, parseYmd, ymd } from '@/lib/date';
import { focusSummary, formatMinutes } from '@/lib/focusStats';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import { useProjects } from '@/store/projects';
import { useSettings } from '@/store/settings';

const WEEKS = 16;
const level = (minutes: number) =>
  minutes <= 0 ? 0 : minutes < 30 ? 1 : minutes < 75 ? 2 : minutes < 150 ? 3 : 4;
const OPACITY = [0, 0.3, 0.5, 0.75, 1];

export function FocusHistory() {
  const log = useData((s) => s.focusLog);
  const projects = useProjects((s) => s.items);
  const monday = useSettings((s) => s.weekStartsMonday);
  const today = ymd(useNow(60_000));
  const { cells, summary } = useMemo(() => {
    const now = parseYmd(today);
    const offset = (now.getDay() + (monday ? 6 : 0)) % 7;
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - offset - (WEEKS - 1) * 7,
    );
    return {
      summary: focusSummary(log, now, monday),
      cells: Array.from({ length: (WEEKS - 1) * 7 + offset + 1 }, (_, i) => {
        const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        return { date, day: ymd(date) };
      }),
    };
  }, [log, monday, today]);
  const [picked, setPicked] = useState<string>();
  const [hover, setHover] = useState<string>();
  const index = Math.max(
    0,
    cells.findIndex((c) => c.day === (picked ?? today)),
  );
  const selected = hover ?? cells[index]!.day;
  const named = summary.projects
    .map(([id, minutes]) => ({ id, minutes, name: projects.find((p) => p.id === id)?.name.trim() }))
    .filter((x) => x.name)
    .slice(0, 4);

  return (
    <section className="mt-4" aria-label={t('focus.history')}>
      <div className="mb-2 flex items-baseline gap-2 text-[13px]">
        <h3 className="font-semibold">{t('focus.week')}</h3>
        <span className="tabular-nums">{formatMinutes(summary.week)}</span>
        <span className="ml-auto text-xs text-muted tabular-nums">
          {t('focus.lastWeek', { time: formatMinutes(summary.lastWeek) })}
        </span>
      </div>
      <div
        onMouseLeave={() => setHover(undefined)}
        className="grid grid-flow-col grid-rows-7 grid-cols-[repeat(16,minmax(0,1fr))] gap-[3px]"
      >
        {cells.map(({ date, day }, i) => {
          const minutes = log[day]?.minutes ?? 0;
          const l = level(minutes);
          return (
            <button
              key={day}
              aria-label={`${fmtDate(date)} · ${formatMinutes(minutes)}`}
              aria-pressed={day === cells[index]!.day}
              tabIndex={i === index ? 0 : -1}
              onMouseEnter={() => setHover(day)}
              onClick={() => setPicked(day)}
              onFocus={() => {
                setPicked(day);
                setHover(undefined);
              }}
              onKeyDown={(e) => {
                const delta = {
                  ArrowLeft: -7,
                  ArrowRight: 7,
                  ArrowUp: -1,
                  ArrowDown: 1,
                  Home: -i,
                  End: cells.length - i - 1,
                }[e.key];
                if (delta === undefined) return;
                e.preventDefault();
                e.stopPropagation();
                const next = Math.min(cells.length - 1, Math.max(0, i + delta));
                (e.currentTarget.parentElement!.children[next] as HTMLButtonElement).focus();
              }}
              className={cn(
                'h-3.5 min-w-0 rounded-[4px]',
                !l && 'bg-field',
                day === selected &&
                  'ring-1 ring-accent ring-offset-1 ring-offset-[var(--panel-solid)]',
              )}
              style={l ? { background: `rgb(255 107 94 / ${OPACITY[l]})` } : undefined}
            />
          );
        })}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-[11.5px] text-muted tabular-nums">
        <span>
          {selected === today ? t('cal.today') : fmtDate(parseYmd(selected))} ·{' '}
          {formatMinutes(log[selected]?.minutes ?? 0)}
        </span>
        <span>{t('pomo.count', { n: log[selected]?.count ?? 0 })}</span>
      </div>
      {named.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-[12.5px]">
          {named.map((x) => (
            <li key={x.id} className="flex items-center gap-2">
              <span className="w-28 truncate">{x.name}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-field">
                <span
                  className="block h-full rounded-full bg-[#ff6b5e]"
                  style={{ width: `${(x.minutes / Math.max(1, named[0]!.minutes)) * 100}%` }}
                />
              </span>
              <span className="w-16 text-right text-muted tabular-nums">
                {formatMinutes(x.minutes)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
