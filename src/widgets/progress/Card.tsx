import { useId } from 'react';
import { useSettings } from '@/store/settings';
import { useNow } from '@/lib/hooks';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { computeProgress, fmtPct, type Bar } from './data';

const GLASS = 'linear-gradient(140deg, #172843e8, #0d1528ef)';

export default function Progress({ cols }: WidgetProps) {
  const now = useNow(60_000);
  const monday = useSettings((s) => s.weekStartsMonday);
  const bars = computeProgress(now, monday);
  const wide = cols >= 4;

  if (wide) {
    return (
      <WidgetShell glass={GLASS} className="grid grid-cols-4 px-2">
        {bars.map((b, i) => (
          <Gauge key={b.label} bar={b} digits={i === 0 ? 0 : 1} />
        ))}
      </WidgetShell>
    );
  }

  return (
    <WidgetShell glass={GLASS} className="flex flex-col justify-evenly px-3.5 py-1">
      {bars.map((b, i) => (
        <div key={b.label}>
          <div className="mb-0.5 flex items-baseline justify-between text-[11.5px]">
            <span className="font-medium">{b.label}</span>
            <span className="tabular-nums font-semibold">{fmtPct(b.pct, i === 0 ? 0 : 1)}</span>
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

function Gauge({ bar, digits }: { bar: Bar; digits: number }) {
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
          {fmtPct(bar.pct, digits)}
        </span>
      </div>
      <span className="text-[11.5px] font-medium">{bar.label}</span>
      <span className="whitespace-nowrap text-[9.5px] text-[var(--w-muted)]">{bar.detail}</span>
    </div>
  );
}
