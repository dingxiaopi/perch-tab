/** 下班倒计时的计算（纯函数）。 */
import type { OffWork } from '@/store/data';
import { daysBetween, startOfDay } from './date';

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

export type WorkPhase = 'before' | 'working' | 'after' | 'rest';

export interface WorkStatus {
  phase: WorkPhase;
  /** 距下班的毫秒（before / working） */
  remaining: number;
  /** 今天工作时间已过去的比例 0–1 */
  progress: number;
  /** 距下一个休息日的天数（今天休息为 0） */
  toWeekend: number;
  /** 距发薪日的天数（今天发薪为 0） */
  toPayday: number;
}

/** 某月的发薪日（大于当月天数时按月末） */
function paydayOf(year: number, month: number, payday: number): Date {
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(payday, last));
}

export function workStatus(cfg: OffWork, now: Date): WorkStatus {
  const today = startOfDay(now);
  const workday = cfg.workdays.includes(now.getDay());
  const start = toMin(cfg.start);
  let end = toMin(cfg.end);
  if (end <= start) end += 24 * 60; // 跨夜班
  const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const endAt = today.getTime() + end * 60_000;

  let phase: WorkPhase = 'rest';
  if (workday) phase = nowMin < start ? 'before' : nowMin < end ? 'working' : 'after';
  const progress =
    phase === 'working' ? (nowMin - start) / (end - start) : phase === 'after' ? 1 : 0;

  let toWeekend = 0;
  if (cfg.workdays.length < 7) {
    while (cfg.workdays.includes((now.getDay() + toWeekend) % 7)) toWeekend++;
  }

  let pay = paydayOf(now.getFullYear(), now.getMonth(), cfg.payday);
  if (pay < today) pay = paydayOf(now.getFullYear(), now.getMonth() + 1, cfg.payday);

  return {
    phase,
    remaining: phase === 'before' || phase === 'working' ? endAt - now.getTime() : 0,
    progress,
    toWeekend,
    toPayday: daysBetween(today, pay),
  };
}

/** 毫秒 → H:MM:SS */
export function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
