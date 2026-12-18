/** 日期、农历、倒数日计算。 */
import type * as LunarLib from 'lunar-javascript';
import { getLang, locale, t, type MessageKey } from '@/i18n';

/*
 * 农历库体积较大（约 300KB，含节假日数据），只在真正需要时才加载：
 * 开启了农历显示，或有按农历计算的倒数日。
 * 加载完成前 lunarInfo() 返回空信息；组件用 useLunarReady(needed) 触发加载并在完成后重新渲染。
 */
let lib: typeof LunarLib | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function ensureLunar(): Promise<void> {
  loading ??= import('lunar-javascript').then((m) => {
    const mod = (m as { Solar?: unknown }).Solar
      ? m
      : (m as unknown as { default: typeof LunarLib }).default;
    lib = mod as typeof LunarLib;
    cache.clear();
    listeners.forEach((fn) => fn());
  });
  return loading;
}

export const isLunarLoaded = () => lib !== null;
/** 已加载的农历库（未加载时为 null），给放假安排、黄历等直接使用 */
export const lunarLib = () => lib;
export function subscribeLunar(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* ───────── 本地化日期格式（Intl：zh-CN 输出「12月14日」「星期一」，en-US 输出「December 14」「Monday」） ───────── */

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(d: Date, o: Intl.DateTimeFormatOptions): string {
  const key = `${locale()}|${JSON.stringify(o)}`;
  let f = fmtCache.get(key);
  if (!f) fmtCache.set(key, (f = new Intl.DateTimeFormat(locale(), o)));
  return f.format(d);
}

/** 星期一 / Monday */
export const fmtWeekday = (d: Date) => fmt(d, { weekday: 'long' });
/** 周一 / Mon */
export const fmtWeekdayShort = (d: Date) => fmt(d, { weekday: 'short' });
/** 12月14日 / December 14 */
export const fmtMonthDay = (d: Date) => fmt(d, { month: 'long', day: 'numeric' });
/** 12月14日 / Dec 14 */
export const fmtMonthDayShort = (d: Date) => fmt(d, { month: 'short', day: 'numeric' });
/** 2026年12月 / December 2026 */
export const fmtYearMonth = (d: Date) => fmt(d, { year: 'numeric', month: 'long' });
/** 十二月 / December */
export const fmtMonthName = (d: Date) => fmt(d, { month: 'long' });
/** 2026年12月14日 / December 14, 2026 */
export const fmtDate = (d: Date) => fmt(d, { year: 'numeric', month: 'long', day: 'numeric' });
/** 14时 / 2 PM（逐小时预报） */
export const fmtHour = (d: Date) => fmt(d, { hour: 'numeric' });

/** 月历表头：一 二 … 日 / M T … S；weekend 用于标红 */
export function weekdayHeads(mondayFirst: boolean): Array<{ label: string; weekend: boolean }> {
  // 2023-01-01 是周日
  const days = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i));
  const ordered = mondayFirst ? [...days.slice(1), days[0]!] : days;
  return ordered.map((d) => ({
    label: fmt(d, { weekday: 'narrow' }),
    weekend: d.getDay() === 0 || d.getDay() === 6,
  }));
}

export function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function ymd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000);
}

export interface LunarInfo {
  /** 冬月初五 */
  monthDay: string;
  /** 日历格里显示的短文本：节日 > 节气 > 初一显示月份 > 日 */
  short: string;
  ganzhiYear: string;
  zodiac: string;
  ganzhiMonth: string;
  ganzhiDay: string;
  jieqi: string;
  festivals: string[];
  yi: string[];
  ji: string[];
  /** 法定节假日：休 / 班 */
  holiday?: { name: string; work: boolean };
}

const SOLAR_FESTIVAL_DAYS = new Set([
  '1-1',
  '2-14',
  '3-8',
  '3-12',
  '4-1',
  '5-1',
  '5-4',
  '6-1',
  '7-1',
  '8-1',
  '9-10',
  '10-1',
  '10-31',
  '12-24',
  '12-25',
]);

/** 公历节日（按当前语言；该语言下不过的节日返回空） */
export function solarFestival(d: Date): string {
  const key = `${d.getMonth() + 1}-${d.getDate()}`;
  return SOLAR_FESTIVAL_DAYS.has(key) ? t(`fest.${key}` as MessageKey) : '';
}

const cache = new Map<string, LunarInfo>();

const EMPTY: LunarInfo = {
  monthDay: '',
  short: '',
  ganzhiYear: '',
  zodiac: '',
  ganzhiMonth: '',
  ganzhiDay: '',
  jieqi: '',
  festivals: [],
  yi: [],
  ji: [],
};

export function lunarInfo(d: Date): LunarInfo {
  if (!lib) return EMPTY;
  const { Solar, HolidayUtil } = lib;
  const key = `${getLang()}${ymd(d)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const solar = Solar.fromYmd(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const lunar = solar.getLunar();
  const solarFest = solarFestival(d);
  const festivals = [...lunar.getFestivals(), ...(solarFest ? [solarFest] : [])];
  const jieqi = lunar.getJieQi();
  const dayCn = lunar.getDayInChinese();
  const monthCn = `${lunar.getMonthInChinese()}月`;
  const h = HolidayUtil.getHoliday(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const info: LunarInfo = {
    monthDay: `${monthCn}${dayCn}`,
    short: festivals[0] ?? (jieqi || (dayCn === '初一' ? monthCn : dayCn)),
    ganzhiYear: lunar.getYearInGanZhi(),
    zodiac: lunar.getYearShengXiao(),
    ganzhiMonth: lunar.getMonthInGanZhi(),
    ganzhiDay: lunar.getDayInGanZhi(),
    jieqi,
    festivals,
    yi: lunar.getDayYi(),
    ji: lunar.getDayJi(),
    holiday: h ? { name: h.getName(), work: h.isWork() } : undefined,
  };
  if (cache.size > 800) cache.clear();
  cache.set(key, info);
  return info;
}

/** 月历：返回 6 周 × 7 天，周一开头或周日开头 */
export function monthMatrix(year: number, month: number, weekStartsMonday = true): Date[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() - (weekStartsMonday ? 1 : 0) + 7) % 7;
  const start = new Date(year, month, 1 - offset);
  return Array.from(
    { length: 42 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  );
}

export interface CountdownEvent {
  id: string;
  title: string;
  /** 公历 YYYY-MM-DD；lunar 时为农历 YYYY-MM-DD（常规月） */
  date: string;
  calendar: 'solar' | 'lunar';
  repeat: 'none' | 'yearly';
  color: string;
  pinned?: boolean;
}

export function monthLength(year: number, month: number, calendar: CountdownEvent['calendar']) {
  if (calendar === 'lunar' && lib) return lib.LunarMonth.fromYm(year, month).getDayCount();
  return new Date(year, month, 0).getDate();
}

/** 兼容旧版公历选择框保存的农历三十、三十一，短月按月末计算。 */
export function calendarDate(
  year: number,
  month: number,
  day: number,
  calendar: CountdownEvent['calendar'],
) {
  if (calendar === 'lunar' && lib) {
    const last = monthLength(year, month, calendar);
    const solar = lib.Lunar.fromYmd(year, month, Math.min(day, last)).getSolar();
    return new Date(solar.getYear(), solar.getMonth() - 1, solar.getDay());
  }
  return new Date(year, month - 1, day);
}

/** 下一次发生的公历日期（不重复的事件直接返回原日期，可能在过去） */
export function nextOccurrence(ev: CountdownEvent, today = new Date()): Date {
  const t = startOfDay(today);
  const [y, m, d] = ev.date.split('-').map(Number) as [number, number, number];
  const solarOf = (year: number) => calendarDate(year, m, d, ev.calendar);
  if (ev.repeat === 'none') return solarOf(y);
  // 农历年和公历年有错位：从去年的农历年开始找
  for (let year = t.getFullYear() - 1; year <= t.getFullYear() + 1; year++) {
    const s = solarOf(year);
    if (s.getTime() >= t.getTime()) return s;
  }
  return solarOf(t.getFullYear() + 1);
}

export function daysUntil(ev: CountdownEvent, today = new Date()): number {
  return daysBetween(today, nextOccurrence(ev, today));
}

/** 置顶优先，其次是即将到来的日期和最近过去的纪念日。 */
export function orderedCountdowns(events: CountdownEvent[], today = new Date()) {
  return events
    .map((ev) => {
      const date = nextOccurrence(ev, today);
      return { ev, date, days: daysBetween(today, date) };
    })
    .sort(
      (a, b) =>
        Number(!!b.ev.pinned) - Number(!!a.ev.pinned) ||
        Number(a.days < 0) - Number(b.days < 0) ||
        Math.abs(a.days) - Math.abs(b.days),
    );
}
