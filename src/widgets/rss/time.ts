import { locale } from '@/i18n';
import { closedAgo } from '@/lib/closedTabs';
import { fmtMonthDayShort } from '@/lib/date';

/** 7 天内显示「3小时前」，更早显示日期 */
export const ago = (at: number, now: number) =>
  now - at < 7 * 24 * 3600_000 ? closedAgo(at, now, locale()) : fmtMonthDayShort(new Date(at));
