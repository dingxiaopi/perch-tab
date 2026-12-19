import { t } from '@/i18n';
import type { FocusDay } from '@/store/data';
import { ymd } from './date';

export function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return t('focus.minutes', { m });
  return m ? t('focus.hoursMinutes', { h, m }) : t('focus.hours', { h });
}

/** 一个项目的累计专注分钟数 */
export const projectMinutes = (log: Record<string, FocusDay>, id: string) =>
  Object.values(log).reduce((sum, day) => sum + (day.projects?.[id] ?? 0), 0);

/** 本周、上周的总分钟数，以及本周各项目用时（从多到少） */
export function focusSummary(log: Record<string, FocusDay>, now: Date, mondayFirst: boolean) {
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
