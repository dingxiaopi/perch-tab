import { useNow, useLunarReady } from '@/lib/hooks';
import { fmtMonthDay, fmtWeekday, lunarInfo, pad } from '@/lib/date';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';
import { getLang, t } from '@/i18n';

export function Clock() {
  const h12 = useSettings((s) => s.clock12h);
  const seconds = useSettings((s) => s.clockSeconds);
  const showDate = useSettings((s) => s.clockDate);
  const showLunar = useSettings((s) => s.clockLunar);
  const size = useSettings((s) => s.clockSize);
  useLunarReady(showLunar && showDate);
  const now = useNow(seconds ? 1000 : 60_000);

  let hours = now.getHours();
  const ampm = t(hours < 12 ? 'clock.am' : 'clock.pm');
  // 中文「上午 9:30」，英文「9:30 AM」
  const ampmFirst = getLang() === 'zh';
  if (h12) hours = hours % 12 || 12;
  const lunar = showLunar ? lunarInfo(now) : null;

  return (
    <div className="text-on-wall max-w-full text-white">
      <button
        onClick={() => useUI.getState().openModal({ type: 'calendar' })}
        className="flex max-w-full flex-col items-center rounded-2xl px-3 transition-colors hover:bg-white/5 max-sm:px-1"
        title={t('desk.openCalendar')}
      >
        <span
          className="flex items-baseline gap-2 whitespace-nowrap font-display tabular-nums max-sm:gap-1"
          style={{ fontSize: `min(${size}px, 15vw)` }}
        >
          {h12 && ampmFirst && (
            <span className="text-[max(12px,0.22em)] font-medium opacity-80">{ampm}</span>
          )}
          <span className="font-medium leading-none tracking-[-0.035em]">
            {h12 ? hours : pad(hours)}
            <span className="relative -top-[0.06em] mx-[0.04em] motion-safe:animate-[blink_3s_ease-in-out_infinite]">
              :
            </span>
            {pad(now.getMinutes())}
            {seconds && (
              <span className="ml-1 text-[0.4em] font-normal opacity-70">
                {pad(now.getSeconds())}
              </span>
            )}
          </span>
          {h12 && !ampmFirst && (
            <span className="text-[max(12px,0.22em)] font-medium opacity-80">{ampm}</span>
          )}
        </span>
        {showDate && (
          <span className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm font-medium tracking-wide text-white/95 max-sm:gap-x-2 max-sm:text-[13px]">
            <span>{fmtMonthDay(now)}</span>
            <span>{fmtWeekday(now)}</span>
            {lunar?.monthDay && (
              <span className="flex items-center gap-2.5 text-white/85 before:size-[3px] before:rounded-full before:bg-current">
                {lunar.monthDay}
                {lunar.festivals[0]
                  ? ` · ${lunar.festivals[0]}`
                  : lunar.jieqi
                    ? ` · ${lunar.jieqi}`
                    : ''}
              </span>
            )}
          </span>
        )}
      </button>
    </div>
  );
}
