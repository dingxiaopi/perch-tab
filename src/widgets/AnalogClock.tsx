import { useEffect, useRef } from 'react';
import { fmtMonthDay, fmtWeekday, lunarInfo, pad } from '@/lib/date';
import { useSettings } from '@/store/settings';
import { useNow, useLunarReady } from '@/lib/hooks';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { usePageActive } from '@/components/shell/pageActive';

/** 指针时钟：秒针用 rAF 平滑扫动（直接写 DOM，不触发 React 渲染） */
export default function AnalogClock({ cols }: WidgetProps) {
  const showLunar = useSettings((s) => s.clockLunar);
  useLunarReady(showLunar && cols >= 4);
  const now = useNow(1000);
  const hourRef = useRef<SVGLineElement>(null);
  const minRef = useRef<SVGLineElement>(null);
  const secRef = useRef<SVGGElement>(null);

  const active = usePageActive();

  // 只在可见时跑 rAF：不在当前分组或标签页在后台时停止
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const tick = () => {
      const d = new Date();
      const ms = d.getMilliseconds();
      const s = d.getSeconds() + ms / 1000;
      const m = d.getMinutes() + s / 60;
      const h = (d.getHours() % 12) + m / 60;
      secRef.current?.setAttribute('transform', `rotate(${s * 6} 50 50)`);
      minRef.current?.setAttribute('transform', `rotate(${m * 6} 50 50)`);
      hourRef.current?.setAttribute('transform', `rotate(${h * 30} 50 50)`);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  const face = (
    <svg
      viewBox="0 0 100 100"
      className="aspect-square h-full max-h-full text-[#172236] drop-shadow-[0_4px_6px_#09132433]"
    >
      <circle cx="50" cy="50" r="49" fill="#fffdf6" />
      {Array.from({ length: 60 }, (_, i) => {
        const major = i % 5 === 0;
        return (
          <line
            key={i}
            x1="50"
            y1="5.5"
            x2="50"
            y2={major ? 10 : 7.5}
            stroke="currentColor"
            strokeOpacity={major ? 0.9 : 0.5}
            strokeWidth={major ? 1.9 : 0.7}
            strokeLinecap="round"
            transform={`rotate(${i * 6} 50 50)`}
          />
        );
      })}
      {[12, 3, 6, 9].map((n, i) => {
        const a = (i * 90 * Math.PI) / 180;
        return (
          <text
            key={n}
            x={50 + Math.sin(a) * 30}
            y={50 - Math.cos(a) * 30 + 4}
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="currentColor"
            opacity="0.9"
          >
            {n}
          </text>
        );
      })}
      <line
        ref={hourRef}
        x1="50"
        y1="52"
        x2="50"
        y2="28"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <line
        ref={minRef}
        x1="50"
        y1="53"
        x2="50"
        y2="17"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <g ref={secRef}>
        <line
          x1="50"
          y1="58"
          x2="50"
          y2="12"
          stroke="#f44b2e"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <circle cx="50" cy="50" r="2.2" fill="#f44b2e" />
      </g>
      <circle cx="50" cy="50" r="1" fill="#fffdf6" />
    </svg>
  );

  if (cols >= 4) {
    const li = lunarInfo(now);
    return (
      <WidgetShell className="clock-card flex items-center gap-5 p-3">
        <div className="h-full">{face}</div>
        <div className="flex min-w-0 flex-col">
          <span className="font-display text-[40px] font-semibold leading-none tracking-tight tabular-nums">
            {pad(now.getHours())}:{pad(now.getMinutes())}
          </span>
          <span className="mt-2 text-[12.5px] font-medium">
            {fmtMonthDay(now)} {fmtWeekday(now)}
          </span>
          {showLunar && li.monthDay && (
            <span className="text-[12px] text-[var(--w-muted)]">
              农历{li.monthDay} · {li.zodiac}年
            </span>
          )}
        </div>
      </WidgetShell>
    );
  }

  return (
    <WidgetShell className="clock-card flex items-center justify-center p-2.5">{face}</WidgetShell>
  );
}
