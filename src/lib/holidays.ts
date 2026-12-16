/** 法定节假日安排（数据来自农历库，随国务院每年公布更新）。 */
import type * as LunarLib from 'lunar-javascript';
import { parseYmd, startOfDay, ymd } from './date';

export interface HolidayPeriod {
  name: string;
  /** 节日当天，例如春节 2027-02-06 */
  target: string;
  /** 放假首日 / 末日（YYYY-MM-DD） */
  start: string;
  end: string;
  /** 放假天数 */
  days: number;
  /** 调休上班日 */
  workdays: string[];
}

/** 把逐日记录合并成一个个假期（同名同节日为一段） */
export function holidayPeriods(lib: typeof LunarLib, years: number[]): HolidayPeriod[] {
  const map = new Map<string, HolidayPeriod>();
  for (const year of years) {
    for (const h of lib.HolidayUtil.getHolidays(year)) {
      const key = `${h.getName()}|${h.getTarget()}`;
      let p = map.get(key);
      if (!p) {
        p = { name: h.getName(), target: h.getTarget(), start: '', end: '', days: 0, workdays: [] };
        map.set(key, p);
      }
      const day = h.getDay();
      if (h.isWork()) {
        p.workdays.push(day);
        continue;
      }
      p.days++;
      if (!p.start || day < p.start) p.start = day;
      if (!p.end || day > p.end) p.end = day;
    }
  }
  return [...map.values()]
    .filter((p) => p.days > 0)
    .map((p) => ({ ...p, workdays: p.workdays.sort() }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

export interface UpcomingHoliday extends HolidayPeriod {
  /** 距放假首日的天数；放假中为 0 */
  daysUntil: number;
  /** 放假中：今天是第几天 */
  dayIndex?: number;
}

/** 今天及以后的假期（含正在放的） */
export function upcomingHolidays(lib: typeof LunarLib, today = new Date()): UpcomingHoliday[] {
  const t0 = startOfDay(today);
  const y = t0.getFullYear();
  const todayStr = ymd(t0);
  return holidayPeriods(lib, [y, y + 1])
    .filter((p) => p.end >= todayStr)
    .map((p) => {
      const start = parseYmd(p.start);
      const diff = Math.round((start.getTime() - t0.getTime()) / 86400000);
      return diff <= 0 ? { ...p, daysUntil: 0, dayIndex: 1 - diff } : { ...p, daysUntil: diff };
    });
}
