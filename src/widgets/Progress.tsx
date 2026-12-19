import { useId } from 'react';
import { useSettings } from '@/store/settings';
import { useNow } from '@/lib/hooks';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { t } from '@/i18n';

interface Bar {
  label: string;
  pct: number;
  detail: string;
  color: [string, string];
}

export function computeProgress(now: Date, weekStartsMonday = true): Bar[] {
  const y = now.getFullYear();
  const m = now.getMonth();
  const dayStart = new Date(y, m, now.getDate());
  const dayPct = (now.getTime() - dayStart.getTime()) / 86400000;

  const minutesLeft = 1440 - now.getHours() * 60 - now.getMinutes();
  const dow = (now.getDay() - (weekStartsMonday ? 1 : 0) + 7) % 7;
  const weekPct = (dow + dayPct) / 7;

  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const monthPct = (now.getDate() - 1 + dayPct) / daysInMonth;

  const yearStart = new Date(y, 0, 1).getTime();
  const yearEnd = new Date(y + 1, 0, 1).getTime();
  const yearPct = (now.getTime() - yearStart) / (yearEnd - yearStart);
  const dayOfYear = Math.floor((dayStart.getTime() - yearStart) / 86400000) + 1;
  const daysInYear = Math.round((yearEnd - yearStart) / 86400000);

  return [
    {
      label: t('progress.today'),
      pct: dayPct,
      detail: t('progress.left', { h: Math.floor(minutesLeft / 60), m: minutesLeft % 60 }),
      color: ['#ffb347', '#ff7152'],
    },
    {
      label: t('progress.week'),
      pct: weekPct,
      detail: t('progress.dayOf', { n: dow + 1, total: 7 }),
      color: ['#43e97b', '#2bc88f'],
    },
    {
      label: t('progress.month'),
      pct: monthPct,
      detail: t('progress.dayOf', { n: now.getDate(), total: daysInMonth }),
      color: ['#4facfe', '#548fff'],
    },
    {
      label: `${y}`,
      pct: yearPct,
      detail: t('progress.dayOf', { n: dayOfYear, total: daysInYear }),
      color: ['#c471f5', '#986eff'],
    },
  ];
}

export default function Progress({ cols }: WidgetProps) {
  const now = useNow(60_000);
  const monday = useSettings((s) => s.weekStartsMonday);
  const bars = computeProgress(now, monday);
  const wide = cols >= 4;

  if (wide) {
    return (
      <WidgetShell className="progress-card grid grid-cols-4 px-2">
        {bars.map((b) => (
          <Gauge key={b.label} bar={b} />
        ))}
      </WidgetShell>
    );
  }

  return (
    <WidgetShell className="progress-card flex flex-col justify-evenly px-3.5 py-1">
      {bars.map((b, i) => (
        <div key={b.label}>
          <div className="mb-0.5 flex items-baseline justify-between text-[11.5px]">
            <span className="font-medium">{b.label}</span>
            <span className="tabular-nums font-semibold">
              {(b.pct * 100).toFixed(i === 0 ? 0 : 1)}%
            </span>
          </div>
          <div className="h-[6px] overflow-hidden rounded-full bg-[var(--w-field)]">
            <div
              className="h-full rounded-full transition-[width] duration-700"
              style={{
                width: `${b.pct * 100}%`,
                background: `linear-gradient(90deg, ${b.color[0]}, ${b.color[1]})`,
              }}
            />
          </div>
        </div>
      ))}
    </WidgetShell>
  );
}

function Gauge({ bar }: { bar: Bar }) {
  const size = 64;
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gid = useId();
  return (
    <div className="flex flex-col items-center justify-center gap-1.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={bar.color[0]} />
              <stop offset="1" stopColor={bar.color[1]} />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--w-field)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={`url(#${gid})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - bar.pct)}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[13px] font-semibold tabular-nums">
          {Math.floor(bar.pct * 100)}%
        </span>
      </div>
      <span className="text-[11.5px] font-medium">{bar.label}</span>
      <span className="whitespace-nowrap text-[9.5px] text-[var(--w-muted)]">{bar.detail}</span>
    </div>
  );
}
