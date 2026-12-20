import { onlineWeather } from '@/lib/weatherApi';
/**
 * 待机模式：全屏大时钟。新标签页常常一开就是一整天，闲置时变成一块安静的桌面时钟。
 * - 任意按键 / 点击 / 滚轮 / 明显移动鼠标即退出；
 * - 时钟每分钟缓慢漂移一点位置，避免 OLED 屏长时间显示同一画面烧屏。
 */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { fmtMonthDay, fmtWeekday, lunarInfo, pad } from '@/lib/date';
import { useLunarReady, useNow } from '@/lib/hooks';
import { classify, iconFor, useForecast } from '@/lib/weather';
import { getLang, t } from '@/i18n';
import { isDragging } from './drag';
import { useData } from '@/store/data';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';

/** 鼠标移动超过这个距离才算「有人回来了」（避免桌面轻微震动、无线鼠标漂移误触发） */
const MOVE_THRESHOLD = 24;

export function Standby() {
  const on = useUI((s) => s.standby);
  useIdleStandby();
  return <AnimatePresence>{on && <StandbyScreen key="standby" />}</AnimatePresence>;
}

function StandbyScreen() {
  const now = useNow(1000);
  const h12 = useSettings((s) => s.clock12h);
  const lunarOn = useSettings((s) => s.clockLunar);
  useLunarReady(lunarOn);
  const lunar = lunarOn ? lunarInfo(now) : null;
  const drift = useDrift(now);
  const exit = () => useUI.getState().setStandby(false);

  // 退出监听：稍等一下再挂，避免进入时的那次按键 / 点击立刻把它关掉
  useEffect(() => {
    let start: { x: number; y: number } | null = null;
    const onMove = (e: PointerEvent) => {
      start ??= { x: e.clientX, y: e.clientY };
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_THRESHOLD) exit();
    };
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      exit();
    };
    const timer = setTimeout(() => {
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerdown', exit);
      window.addEventListener('wheel', exit, { passive: true });
      window.addEventListener('keydown', onKey, true);
    }, 400);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', exit);
      window.removeEventListener('wheel', exit);
      window.removeEventListener('keydown', onKey, true);
    };
  }, []);

  let hours = now.getHours();
  const ampm = t(hours < 12 ? 'clock.am' : 'clock.pm');
  if (h12) hours = hours % 12 || 12;

  return (
    <motion.div
      role="dialog"
      aria-label={t('standby.title')}
      className="fixed inset-0 z-[80] flex cursor-none select-none items-center justify-center text-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6 }}
    >
      {/* 压暗壁纸：夜里不刺眼 */}
      <div className="absolute inset-0 bg-black/55 backdrop-blur-[18px]" />
      <div
        className="relative flex flex-col items-center transition-transform duration-[3000ms] ease-in-out"
        style={{ transform: `translate(${drift.x}px, ${drift.y}px)` }}
      >
        <div className="flex items-baseline font-display font-extralight leading-none tabular-nums tracking-[-0.04em]">
          {h12 && getLang() === 'zh' && <span className="mr-4 text-[3vw] font-light">{ampm}</span>}
          <span className="text-[min(22vw,38vh)]">
            {h12 ? hours : pad(hours)}
            <span className="animate-[blink_2s_steps(1)_infinite] opacity-80">:</span>
            {pad(now.getMinutes())}
          </span>
          {h12 && getLang() !== 'zh' && <span className="ml-4 text-[3vw] font-light">{ampm}</span>}
        </div>
        <div className="mt-[2vh] flex items-center gap-4 text-[min(2.2vw,3.6vh)] font-light text-white/80">
          <span>{fmtMonthDay(now)}</span>
          <span>{fmtWeekday(now)}</span>
          {lunar?.monthDay && <span className="text-white/60">{lunar.monthDay}</span>}
          {onlineWeather && <WeatherLine />}
        </div>
      </div>
      <p className="absolute bottom-8 text-[12px] text-white/35">{t('standby.hint')}</p>
    </motion.div>
  );
}

function WeatherLine() {
  const city = useData((s) => s.city);
  const { data } = useForecast(city);
  if (!data) return null;
  const { kind, text } = classify(data.current.weather_code);
  const Icon = iconFor(kind, data.current.is_day === 1);
  return (
    <span className="flex items-center gap-2 text-white/70">
      <Icon className="size-[1.1em]" strokeWidth={1.5} />
      {Math.round(data.current.temperature_2m)}° {text}
    </span>
  );
}

/** 每分钟换一个小偏移（±3% 视口），配合 3 秒过渡，几乎察觉不到 */
function useDrift(now: Date) {
  const minute = Math.floor(now.getTime() / 60_000);
  const [drift, setDrift] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const r = (n: number) => (Math.random() * 2 - 1) * n;
    setDrift({ x: r(window.innerWidth * 0.03), y: r(window.innerHeight * 0.03) });
  }, [minute]);
  return drift;
}

/** 闲置检测：开启自动待机后，N 分钟没有任何操作就进入 */
function useIdleStandby() {
  const auto = useSettings((s) => s.standbyAuto);
  const minutes = useSettings((s) => s.standbyMinutes);
  const last = useRef(Date.now());

  useEffect(() => {
    if (!auto) return;
    const touch = () => (last.current = Date.now());
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focusin'] as const;
    for (const ev of events) window.addEventListener(ev, touch, { passive: true });
    // 回到这个标签页也算一次操作
    const onVisible = () => document.visibilityState === 'visible' && touch();
    document.addEventListener('visibilitychange', onVisible);
    touch();
    const timer = setInterval(() => {
      const ui = useUI.getState();
      const busy =
        ui.standby ||
        ui.modal ||
        ui.menu ||
        ui.folderId ||
        ui.editing ||
        isDragging() ||
        ui.searchFocused;
      if (busy) return touch();
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - last.current >= minutes * 60_000) ui.setStandby(true);
    }, 5000);
    return () => {
      clearInterval(timer);
      for (const ev of events) window.removeEventListener(ev, touch);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [auto, minutes]);
}
