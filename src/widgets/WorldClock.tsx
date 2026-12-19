/** 世界时钟：多个城市的当前时间、时差，白天 / 夜晚一眼可见。 */
import { Earth, Moon, Sun } from 'lucide-react';
import { getLang, t } from '@/i18n';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { zoneDayShift, zoneDiffHours, zoneIsDay, zoneName, zoneTime } from '@/lib/zones';
import { useData } from '@/store/data';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';

export function diffLabel(
  tz: string,
  now: Date,
  layout: 'inline' | 'stacked' | 'compact' = 'inline',
): string {
  const diff = zoneDiffHours(tz, now);
  const shift = zoneDayShift(tz, now);
  const hours = `${diff > 0 ? '+' : ''}${diff}h`;
  if (layout === 'compact') return shift ? `${shift > 0 ? '+' : ''}${shift}d ${hours}` : hours;
  const separator = layout === 'stacked' ? '\n' : ' · ';
  const h = diff === 0 ? t('world.same') : hours;
  return shift === 0 ? h : `${t(shift > 0 ? 'world.tomorrow' : 'world.yesterday')}${separator}${h}`;
}

export default function WorldClock({ cols, rows }: WidgetProps) {
  const zones = useData((s) => s.zones);
  const h12 = useSettings((s) => s.clock12h);
  const now = useNow(30_000);
  const wide = cols >= 4;
  const shown = zones.slice(0, wide ? 4 : rows >= 4 ? 6 : 3);

  if (!shown.length)
    return (
      <WidgetShell className="world-card flex flex-col items-center justify-center gap-2 text-[12.5px]">
        <Earth size={32} strokeWidth={1.3} />
        {t('world.empty')}
      </WidgetShell>
    );

  if (rows >= 4 && shown.length <= 4)
    return (
      <WidgetShell className="world-card flex flex-col justify-evenly px-4 py-2">
        {shown.map((tz) => (
          <div
            key={tz}
            className="flex flex-col gap-0.5 border-b border-[var(--w-line)] py-1 last:border-0"
          >
            <div className="flex items-center gap-1 text-xs font-medium">
              <DayIcon day={zoneIsDay(tz, now)} />
              <span className="truncate">{zoneName(tz)}</span>
            </div>
            <span className="font-display text-[22px] font-semibold leading-tight tracking-tight tabular-nums">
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
        className="world-card grid gap-1.5 p-2.5"
        style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}
      >
        {shown.map((tz) => {
          const day = zoneIsDay(tz, now);
          return (
            <div
              key={tz}
              className={cn(
                'relative flex flex-col items-center overflow-hidden rounded-[14px] px-1 pt-2 text-white',
                day
                  ? 'bg-linear-to-b from-[#2267b9] to-[#78d4ff]'
                  : 'bg-linear-to-b from-[#121936] to-[#52589e]',
              )}
            >
              <svg
                aria-hidden
                viewBox="0 0 100 39"
                preserveAspectRatio="none"
                className="absolute inset-x-0 bottom-0 h-[30px] w-full"
              >
                <path
                  fill="#12254b"
                  opacity=".36"
                  d="M0 12H9V5H21V19H33V10H48V23H57V9H72V20H80V5H95V15H100V39H0Z"
                />
                <path
                  fill="#12254b"
                  opacity=".66"
                  d="M0 18H8V28H20V15H31V27H40V34H49V24H61V14H66V5H68V14H73V29H84V22H94V17H100V39H0Z"
                />
                <path
                  d="M23 19v4M27 19v4M64 18v7M69 18v3M87 26v4M91 26v4"
                  stroke={day ? '#afdaf8' : '#ffcf80'}
                  strokeWidth="1.5"
                />
              </svg>
              <DayIcon day={day} />
              <span
                className={cn(
                  'mt-1 max-w-full truncate font-medium',
                  shown.length === 4 ? 'text-[11px] tracking-tight' : 'text-[12px]',
                )}
                title={zoneName(tz)}
              >
                {zoneName(tz)}
              </span>
              <span
                className={cn(
                  'font-display font-semibold tracking-tight tabular-nums leading-snug whitespace-nowrap',
                  h12
                    ? shown.length === 4
                      ? 'text-[12px]'
                      : 'text-[16px]'
                    : shown.length === 4
                      ? 'text-[19px]'
                      : 'text-[23px]',
                )}
              >
                {zoneTime(tz, now, h12)}
              </span>
              <span className="max-w-full text-center text-[10.5px] leading-tight whitespace-pre-line text-white/95">
                {diffLabel(tz, now, getLang() === 'en' ? 'stacked' : 'inline')}
              </span>
            </div>
          );
        })}
      </WidgetShell>
    );

  return (
    <WidgetShell className="world-card flex flex-col justify-evenly px-3 py-1.5">
      {shown.map((tz) => (
        <div
          key={tz}
          className="flex max-h-[52px] flex-1 items-center gap-1.5 border-b border-[var(--w-line)] last:border-0"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 text-[12px] font-semibold">
              {!h12 && <DayIcon day={zoneIsDay(tz, now)} />}
              <span className="truncate" title={zoneName(tz)}>
                {zoneName(tz)}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[10.5px] text-[var(--w-muted)]">
              {h12 && <DayIcon day={zoneIsDay(tz, now)} />}
              <span className="truncate" title={diffLabel(tz, now)}>
                {diffLabel(tz, now, h12 || getLang() === 'en' ? 'compact' : 'inline')}
              </span>
            </div>
          </div>
          <span
            className={cn(
              'shrink-0 font-display font-semibold tracking-tight tabular-nums',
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

function DayIcon({ day }: { day: boolean }) {
  return day ? (
    <Sun size={14} fill="currentColor" className="shrink-0 text-[#ffbd38]" />
  ) : (
    <Moon size={13} fill="currentColor" className="shrink-0 text-[#acbfff]" />
  );
}
