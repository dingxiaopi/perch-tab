import { t } from './messages';

export interface Bar {
  label: string;
  pct: number;
  detail: string;
  color: [string, string];
}

/** 一律向下取整，没过完就不会显示成 100%，大小卡片也一致 */
export const fmtPct = (pct: number, digits = 1) => {
  const unit = 10 ** digits;
  return (Math.floor(pct * 100 * unit) / unit).toFixed(digits) + '%';
};

export function computeProgress(now: Date, weekStartsMonday = true): Bar[] {
  const y = now.getFullYear();
  const m = now.getMonth();
  const dayStart = new Date(y, m, now.getDate());
  const dayPct = (now.getTime() - dayStart.getTime()) / 86400000;

  const minutesLeft = 1440 - now.getHours() * 60 - now.getMinutes();
  const dow = (now.getDay() - (weekStartsMonday ? 1 : 0) + 7) % 7;
  const weekPct = (dow + dayPct) / 7;

  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const monthPct = (now.getDate() - 1 + dayPct) / daysInMonth;

  const yearStart = new Date(y, 0, 1).getTime();
  const yearEnd = new Date(y + 1, 0, 1).getTime();
  const yearPct = (now.getTime() - yearStart) / (yearEnd - yearStart);
  const dayOfYear = Math.floor((dayStart.getTime() - yearStart) / 86400000) + 1;
  const daysInYear = Math.round((yearEnd - yearStart) / 86400000);

  return [
    {
      label: t('today'),
      pct: dayPct,
      detail: t('left', { h: Math.floor(minutesLeft / 60), m: minutesLeft % 60 }),
      color: ['#ffb347', '#ff7152'],
    },
    {
      label: t('week'),
      pct: weekPct,
      detail: t('dayOf', { n: dow + 1, total: 7 }),
      color: ['#43e97b', '#2bc88f'],
    },
    {
      label: t('month'),
      pct: monthPct,
      detail: t('dayOf', { n: now.getDate(), total: daysInMonth }),
      color: ['#4facfe', '#548fff'],
    },
    {
      label: `${y}`,
      pct: yearPct,
      detail: t('dayOf', { n: dayOfYear, total: daysInYear }),
      color: ['#c471f5', '#986eff'],
    },
  ];
}
