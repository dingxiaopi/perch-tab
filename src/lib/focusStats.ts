import { t } from '@/i18n';
import type { FocusDay } from '@/store/data';
import { daysBetween, parseYmd, ymd } from './date';

/** YYYY-MM-DD → 当天的专注记录 */
export type FocusLog = Record<string, FocusDay>;

export function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return t('focus.minutes', { m });
  return m ? t('focus.hoursMinutes', { h, m }) : t('focus.hours', { h });
}

/** 一个项目的累计专注分钟数 */
export const projectMinutes = (log: FocusLog, id: string) =>
  Object.values(log).reduce((sum, day) => sum + (day.projects?.[id] ?? 0), 0);

/** 本周、上周的总分钟数，以及本周各项目用时（从多到少） */
export function focusSummary(log: FocusLog, now: Date, mondayFirst: boolean) {
  const offset = (now.getDay() + (mondayFirst ? 6 : 0)) % 7;
  const day = (back: number) =>
    log[ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back))];
  let week = 0;
  let lastWeek = 0;
  const projects = new Map<string, number>();
  for (let i = 0; i <= offset; i++) {
    const d = day(i);
    week += d?.minutes ?? 0;
    for (const [id, n] of Object.entries(d?.projects ?? {}))
      projects.set(id, (projects.get(id) ?? 0) + n);
  }
  for (let i = offset + 1; i <= offset + 7; i++) lastWeek += day(i)?.minutes ?? 0;
  return { week, lastWeek, projects: [...projects].sort((a, b) => b[1] - a[1]) };
}

/** 热力图的日期：每列一周，最后一格是今天 */
export function heatDays(today: Date, weeks: number, mondayFirst: boolean) {
  const offset = (today.getDay() + (mondayFirst ? 6 : 0)) % 7;
  const length = (weeks - 1) * 7 + offset + 1;
  return Array.from({ length }, (_, i) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - (length - 1 - i),
    );
    return { date, day: ymd(date) };
  });
}

/** 当天专注越久颜色越深；没有专注时返回 undefined */
export function heatColor(minutes: number): string | undefined {
  if (minutes <= 0) return;
  const opacity = minutes < 30 ? 0.3 : minutes < 75 ? 0.5 : minutes < 150 ? 0.75 : 1;
  return `rgb(255 107 94 / ${opacity})`;
}

const activeDays = (log: FocusLog) =>
  Object.keys(log)
    .filter((day) => log[day]!.minutes > 0)
    .sort();

/** 连续专注的天数。今天还没专注时，从昨天算起 */
export function focusStreaks(log: FocusLog, today: Date) {
  let best = 0;
  let run = 0;
  let last: Date | undefined;
  for (const day of activeDays(log)) {
    const date = parseYmd(day);
    run = last && daysBetween(last, date) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    last = date;
  }
  return { best, current: last && daysBetween(last, today) <= 1 ? run : 0 };
}

/** 近 30 天里有专注的天数，以及全部记录的总分钟数 */
export function focusTotals(log: FocusLog, today: Date) {
  const days = activeDays(log);
  return {
    active: days.filter((day) => daysBetween(parseYmd(day), today) < 30).length,
    minutes: days.reduce((sum, day) => sum + log[day]!.minutes, 0),
  };
}
