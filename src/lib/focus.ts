import { useEffect } from 'react';
import { t } from '@/i18n';
import { useData, type PomodoroState, type PomodoroMode } from '@/store/data';
import { useUI } from '@/store/ui';
import { pad, ymd } from './date';
import { notifyFromPage, suggestNotify } from './notify';

export function timeLeft(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60);
}

export function isTimerPaused(p: PomodoroState) {
  return p.endAt === null && (!!p.sessionMs || p.remaining < p.durations[p.mode] * 60000);
}

// 卡片、详情和扩展工具栏都按同一结束时间暂停，避免读取上一帧的剩余时间。
export function toggleTimer() {
  const { pomodoro: p, setPomodoro } = useData.getState();
  const now = Date.now();
  if (p.endAt !== null) {
    if (p.endAt <= now) return;
    setPomodoro({ endAt: null, remaining: p.endAt - now });
    return;
  }
  const ms = p.remaining || p.durations[p.mode] * 60000;
  setPomodoro({
    endAt: now + ms,
    remaining: ms,
    sessionMs: p.sessionMs ?? p.durations[p.mode] * 60000,
  });
  suggestNotify();
}

export function startFocus(minutes: number, projectId?: string) {
  const { pomodoro: p, setPomodoro } = useData.getState();
  if (p.endAt !== null || !Number.isInteger(minutes) || minutes < 1 || minutes > 180) return false;
  const ms = minutes * 60000;
  setPomodoro({ mode: 'focus', projectId, sessionMs: ms, endAt: Date.now() + ms, remaining: ms });
  suggestNotify();
  return true;
}

/** 专注开始或停止（暂停、结束、转入休息）时回调 */
export function watchFocus(run: (focusing: boolean) => void) {
  const focusing = (p: PomodoroState) => p.mode === 'focus' && p.endAt !== null;
  return useData.subscribe((s, p) => {
    const now = focusing(s.pomodoro);
    if (now !== focusing(p.pomodoro)) run(now);
  });
}

// Keep one clock per page even when no timer tile is mounted (minimal mode, new layouts).
export function useFocusClock() {
  const endAt = useData((s) => s.pomodoro.endAt);
  const mode = useData((s) => s.pomodoro.mode);
  useEffect(() => {
    if (endAt === null) return;
    const prev = document.title;
    const tick = () => {
      const ms = endAt - Date.now();
      if (ms <= 0) {
        complete(endAt);
        return;
      }
      document.title = timeLeft(ms) + ' · ' + t(`pomo.${mode}`);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      clearInterval(timer);
      document.title = prev;
    };
  }, [endAt, mode]);
}

function complete(endAt: number) {
  const lock = `lifetab:pomo-done:${endAt}`;
  try {
    if (localStorage.getItem(lock)) return;
    localStorage.setItem(lock, '1');
    setTimeout(() => localStorage.removeItem(lock), 60_000);
  } catch {
    /* noop */
  }
  const st = useData.getState();
  const p = st.pomodoro;
  if (p.endAt !== endAt) return;
  // 页面可能在计时结束很久之后才打开，按实际结束的那天记录
  const today = ymd(new Date(endAt));
  const doneToday = (p.doneDay === today ? p.doneToday : 0) + (p.mode === 'focus' ? 1 : 0);
  const next: PomodoroMode =
    p.mode === 'focus' ? (doneToday % 4 === 0 ? 'long' : 'short') : 'focus';
  st.setPomodoro({
    mode: next,
    projectId: undefined,
    sessionMs: undefined,
    endAt: null,
    remaining: p.durations[next] * 60_000,
    doneToday,
    doneDay: today,
  });
  if (p.mode === 'focus')
    st.logFocus(
      today,
      Math.round((p.sessionMs ?? p.durations.focus * 60_000) / 60_000),
      p.projectId,
    );
  if (Date.now() - endAt < 60_000) chime();
  const msg = t(p.mode === 'focus' ? 'pomo.focusDone' : 'pomo.breakDone');
  useUI.getState().toast(msg);
  void notifyFromPage(t('pomo.notifyTitle'), msg);
}

/** 柔和的两声提示音（WebAudio 合成，无需音频文件） */
function chime() {
  try {
    const ctx = new AudioContext();
    [0, 0.22].forEach((delay, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = i ? 1046.5 : 784;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + delay);
      o.stop(ctx.currentTime + delay + 0.65);
    });
    setTimeout(() => void ctx.close(), 1200);
  } catch {
    /* noop */
  }
}
