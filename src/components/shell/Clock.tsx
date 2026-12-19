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
  const now = useNow(1000);

  let hours = now.getHours();
  const ampm = t(hours < 12 ? 'clock.am' : 'clock.pm');
  // 中文「上午 9:30」，英文「9:30 AM」
  const ampmFirst = getLang() === 'zh';
  if (h12) hours = hours % 12 || 12;
  const lunar = showLunar ? lunarInfo(now) : null;

  return (
    <div className="text-on-wall flex flex-col items-center text-white">
      <button
        onClick={() => useUI.getState().openModal({ type: 'calendar' })}
        className="group flex items-baseline gap-2 rounded-2xl px-3 font-display tabular-nums transition-colors hover:bg-white/5"
        title={t('desk.openCalendar')}
      >
        {h12 && ampmFirst && (
          <span className="text-[0.22em] font-medium opacity-80" style={{ fontSize: size * 0.22 }}>
            {ampm}
          </span>
        )}
        <span
          className="font-medium leading-none tracking-[-0.035em]"
          style={{ fontSize: `min(${size}px, 15vw)` }}
        >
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
          <span className="text-[0.22em] font-medium opacity-80" style={{ fontSize: size * 0.22 }}>
            {ampm}
          </span>
        )}
      </button>
      {showDate && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[15px] font-medium tracking-wide text-white/95 max-sm:text-[13px]">
          <span>{fmtMonthDay(now)}</span>
          <span>{fmtWeekday(now)}</span>
          {lunar && (
            <span className="flex items-center gap-2.5 text-white/85 before:size-[3px] before:rounded-full before:bg-current">
              {lunar.monthDay}
              {lunar.festivals[0]
                ? ` · ${lunar.festivals[0]}`
                : lunar.jieqi
                  ? ` · ${lunar.jieqi}`
                  : ''}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
