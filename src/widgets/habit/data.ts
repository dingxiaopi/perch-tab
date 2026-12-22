import { parseYmd, ymd } from '@/lib/day';
import { defineConfig } from '../define';

export interface Habit {
  id: string;
  name: string;
  /** 完成的日期 YYYY-MM-DD，升序、不重复 */
  days: string[];
}
export interface HabitConfig {
  items: Habit[];
}

/** 每张卡片最多添加的数量。两台设备合并后可能超出，读入时不截断，以免丢记录 */
export const MAX_HABITS = 8;
export const MAX_NAME = 40;
const KEEP_DAYS = 400;
export const COLORS = ['#34c98e', '#4f9dff', '#ff9f45', '#b07cff', '#ff6f91', '#22b8c9'] as const;

const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(v) && ymd(parseYmd(v)) === v;

const tidy = (days: Iterable<string>) => [...new Set(days)].sort().slice(-KEEP_DAYS);

function readHabit(raw: unknown): Habit[] {
  const h = raw as Partial<Habit> | null;
  if (!h || typeof h.id !== 'string' || !h.id || typeof h.name !== 'string' || !h.name.trim())
    return [];
  const days = Array.isArray(h.days) ? tidy(h.days.filter(isDay)) : [];
  return [{ id: h.id, name: h.name.trim().slice(0, MAX_NAME), days }];
}

export const habitConfig = defineConfig<HabitConfig>({
  kind: 'habit',
  scope: 'instance',
  sync: true,
  initial: () => ({ items: [] }),
  read: (raw) => {
    const items = (raw as Partial<HabitConfig> | null)?.items;
    if (!Array.isArray(items)) return null;
    const byId = new Map(items.flatMap(readHabit).map((h) => [h.id, h]));
    return { items: [...byId.values()] };
  },
});

export function toggleDay(config: HabitConfig, id: string, day: string): HabitConfig {
  return {
    items: config.items.map((h) =>
      h.id === id
        ? {
            ...h,
            days: h.days.includes(day) ? h.days.filter((d) => d !== day) : tidy([...h.days, day]),
          }
        : h,
    ),
  };
}

/** 截至 today 的最近 n 天，从早到晚。按日历日推算，不受夏令时影响 */
export function recentDays(today: Date, n: number): string[] {
  return Array.from({ length: n }, (_, i) =>
    ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (n - 1 - i))),
  );
}

/** 连续天数。今天还没做时从昨天算起，不会一早就显示中断 */
export function streak(days: string[], today: Date): number {
  const done = new Set(days);
  let offset = done.has(ymd(today)) ? 0 : 1;
  let n = 0;
  while (done.has(ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset)))) {
    n++;
    offset++;
  }
  return n;
}
