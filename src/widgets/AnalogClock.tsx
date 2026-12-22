import { useEffect, useRef } from 'react';
import { fmtMonthDay, fmtWeekday, lunarInfo, pad } from '@/lib/date';
import { useSettings } from '@/store/settings';
import { useNow, useLunarReady } from '@/lib/hooks';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { usePageActive } from '@/components/shell/pageActive';

/**
 * 指针时钟。秒针单独一层，用浏览器合成的动画平滑转动，不必每帧执行脚本。
 * 表盘带阴影滤镜，秒针不能放在里面，否则每帧都要重绘整个表盘。
 */
export default function AnalogClock({ cols }: WidgetProps) {
  const showLunar = useSettings((s) => s.clockLunar);
  useLunarReady(showLunar && cols >= 4);
  // 10 秒里分针只走 1 度
  const now = useNow(10_000);
  const minutes = now.getMinutes() + now.getSeconds() / 60;
  const hours = (now.getHours() % 12) + minutes / 60;
  const secRef = useRef<SVGSVGElement>(null);
  const active = usePageActive();

  // 不在当前分组或标签页在后台时停止
  useEffect(() => {
    if (!active) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const spin = secRef.current!.animate(
      { transform: ['rotate(0deg)', 'rotate(360deg)'] },
      { duration: 60_000, iterations: Infinity, easing: reduced ? 'steps(60)' : 'linear' },
    );
    // 休眠唤醒或系统校时后，动画自己的时间会和时钟错开，定期对齐
    const align = () => (spin.currentTime = Date.now() % 60_000);
    align();
    const timer = setInterval(align, 10_000);
    return () => {
      clearInterval(timer);
      spin.cancel();
    };
  }, [active]);

  const face = (
    <div className="relative aspect-square h-full max-h-full">
      <svg
        viewBox="0 0 100 100"
        className="size-full text-[#172236] drop-shadow-[0_4px_6px_#09132433]"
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
          transform={`rotate(${hours * 30} 50 50)`}
          x1="50"
          y1="52"
          x2="50"
          y2="28"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <line
          transform={`rotate(${minutes * 6} 50 50)`}
          x1="50"
          y1="53"
          x2="50"
          y2="17"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
      <svg
        ref={secRef}
        data-second-hand
        viewBox="0 0 100 100"
        className="absolute inset-0 size-full"
      >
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
        <circle cx="50" cy="50" r="1" fill="#fffdf6" />
      </svg>
    </div>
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
