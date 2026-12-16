/** 世界时钟：多个城市的当前时间、时差，白天 / 夜晚一眼可见。 */
import { Moon, Sun } from 'lucide-react';
import { t } from '@/i18n';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { zoneDayShift, zoneDiffHours, zoneIsDay, zoneName, zoneTime } from '@/lib/zones';
import { useData } from '@/store/data';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';

export function diffLabel(tz: string, now: Date): string {
  const diff = zoneDiffHours(tz, now);
  const shift = zoneDayShift(tz, now);
  const h = diff === 0 ? t('world.same') : `${diff > 0 ? '+' : ''}${diff}h`;
  return shift === 0 ? h : `${t(shift > 0 ? 'world.tomorrow' : 'world.yesterday')} · ${h}`;
}

export default function WorldClock({ cols, rows }: WidgetProps) {
  const zones = useData((s) => s.zones);
  const h12 = useSettings((s) => s.clock12h);
  const now = useNow(30_000);
  const wide = cols >= 4;
  const shown = zones.slice(0, wide ? 4 : rows >= 4 ? 6 : 3);

  if (!shown.length)
    return (
      <WidgetShell className="flex items-center justify-center text-[12.5px] text-[var(--w-muted)]">
        {t('world.empty')}
      </WidgetShell>
    );

  if (rows >= 4 && shown.length <= 4)
    return (
      <WidgetShell className="flex flex-col justify-evenly px-4 py-2">
        {shown.map((tz) => (
          <div
            key={tz}
            className="flex flex-col gap-0.5 border-b border-[var(--w-line)] py-1 last:border-0"
          >
            <div className="flex items-center gap-1 text-xs font-medium">
              {zoneIsDay(tz, now) ? <Sun size={13} color="#ffa520" /> : <Moon size={13} />}
              <span className="truncate">{zoneName(tz)}</span>
            </div>
            <span className="font-display text-[23px] font-semibold leading-tight tabular-nums">
              {zoneTime(tz, now, h12)}
            </span>
            <span className="truncate text-[11px] text-[var(--w-muted)]">{diffLabel(tz, now)}</span>
          </div>
        ))}
      </WidgetShell>
    );
  if (wide)
    return (
      <WidgetShell
        className="grid gap-2 p-3"
        style={{ gridTemplateColumns: `repeat(${Math.max(2, shown.length)}, minmax(0, 1fr))` }}
      >
        {shown.map((tz) => {
          const day = zoneIsDay(tz, now);
          return (
            <div
              key={tz}
              className={cn(
                'flex min-w-0 flex-col rounded-[14px] p-2.5',
                day ? 'bg-[#4a9bff]/15' : 'bg-[#1b2a58]/25',
              )}
            >
              <span className="flex items-center gap-1 text-[11.5px] font-medium">
                {day ? (
                  <Sun size={11} className="text-[#ff9f0a]" />
                ) : (
                  <Moon size={11} className="text-[#8fa6ff]" />
                )}
                <span className="truncate">{zoneName(tz)}</span>
              </span>
              <span
                className={cn(
                  'mt-auto font-display font-semibold tabular-nums leading-tight',
                  h12 ? 'text-[15px]' : shown.length === 4 ? 'text-[18px]' : 'text-[22px]',
                )}
              >
                {zoneTime(tz, now, h12)}
              </span>
              <span className="truncate text-[10.5px] text-[var(--w-muted)]">
                {diffLabel(tz, now)}
              </span>
            </div>
          );
        })}
      </WidgetShell>
    );

  return (
    <WidgetShell className="flex flex-col justify-center gap-2 px-4 py-3">
      {shown.map((tz) => (
        <div key={tz} className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 truncate text-[13px] font-medium">
              {zoneIsDay(tz, now) ? (
                <Sun size={11} className="shrink-0 text-[#ff9f0a]" />
              ) : (
                <Moon size={11} className="shrink-0 text-[#8fa6ff]" />
              )}
              <span className="truncate">{zoneName(tz)}</span>
            </div>
            <div className="truncate text-[10.5px] text-[var(--w-muted)]">{diffLabel(tz, now)}</div>
          </div>
          <span
            className={cn(
              'shrink-0 font-display font-semibold tabular-nums',
              h12 ? 'text-[14px]' : 'text-[20px]',
            )}
          >
            {zoneTime(tz, now, h12)}
          </span>
        </div>
      ))}
    </WidgetShell>
  );
}
