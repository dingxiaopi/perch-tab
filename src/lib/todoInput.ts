/**
 * 快速待办：从一句话里识别日期、时间和重复规则。
 *
 *   周五交稿            → 交稿 · 本周五（今天就是周五时为今天）
 *   明天下午3点 开会     → 开会 · 明天 15:00
 *   每周一 写周报        → 写周报 · 下一个周一，每周重复
 *   pay rent tomorrow   → pay rent · tomorrow
 *
 * 只识别开头或结尾的日期，句子中间的（「准备周五的材料」）视为内容。
 * 识别后没有剩余文字、日期不存在时，原样返回。
 */
import { daysBetween, pad, parseYmd, startOfDay, ymd } from './day';

export const TODO_REPEATS = ['daily', 'weekdays', 'weekly', 'monthly'] as const;
export type TodoRepeat = (typeof TODO_REPEATS)[number];

export interface ParsedTodo {
  text: string;
  /** YYYY-MM-DD */
  due?: string;
  /** HH:MM */
  time?: string;
  repeat?: TodoRepeat;
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const ZH_DAY: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 0, 天: 0 };
const EN_DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const EN_DAY_RE =
  '(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?)';
const EN_MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];
const enDay = (s: string) => EN_DAYS.indexOf(s.slice(0, 3).toLowerCase());

const ZH_NUM: Record<string, number> = {
  一: 1,
  两: 2,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
  十一: 11,
  十二: 12,
};
const NUM = '(\\d{1,3}|十[一二]?|[一二两三四五六七八九])';
const num = (s: string) => ZH_NUM[s] ?? Number(s);

/** 从今天（含）起的下一个星期几 */
const upcoming = (now: Date, day: number) => addDays(now, (day - now.getDay() + 7) % 7);

/** 第 offset 周（0 为本周）的星期几，一周从周一开始 */
const inWeek = (now: Date, day: number, offset: number) =>
  addDays(now, ((day + 6) % 7) - ((now.getDay() + 6) % 7) + offset * 7);

/** 指定年月日；日期不存在（2月30日）时返回 null */
function exact(y: number, m: number, d: number): Date | null {
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 && date.getDate() === d ? date : null;
}

/** 没写年份：取今年，已过去则取明年 */
function monthDay(now: Date, m: number, d: number): Date | null {
  const date = exact(now.getFullYear(), m, d);
  return date && date >= startOfDay(now) ? date : exact(now.getFullYear() + 1, m, d);
}

/** 从今天（含）起第一个有 d 号的月份；31 号会跳过小月 */
function dayOfMonth(now: Date, d: number): Date | null {
  for (let i = 0; i < 12; i++) {
    const first = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const date = exact(first.getFullYear(), first.getMonth() + 1, d);
    if (date && date >= startOfDay(now)) return date;
  }
  return null;
}

const nextWeekday = (now: Date) => {
  let d = now;
  while (d.getDay() === 0 || d.getDay() === 6) d = addDays(d, 1);
  return d;
};

interface DateHit {
  date: Date;
  repeat?: TodoRepeat;
}
type Rule = [pattern: string, read: (m: RegExpMatchArray, now: Date) => DateHit | Date | null];

// 顺序有意义：长的、具体的在前
const DATE_RULES: Rule[] = [
  ['每(?:个)?工作日', (_, n) => ({ date: nextWeekday(n), repeat: 'weekdays' })],
  [
    '每(?:周|个?星期|个?礼拜)([一二三四五六日天])',
    (m, n) => ({ date: upcoming(n, ZH_DAY[m[1]!]!), repeat: 'weekly' }),
  ],
  [
    '每(?:个)?月(\\d{1,2})[号日]',
    (m, n) => {
      const date = dayOfMonth(n, Number(m[1]));
      return date && { date, repeat: 'monthly' };
    },
  ],
  ['每(?:天|日)', (_, n) => ({ date: n, repeat: 'daily' })],
  ['大后天', (_, n) => addDays(n, 3)],
  ['后天', (_, n) => addDays(n, 2)],
  ['明[天日早晚]', (_, n) => addDays(n, 1)],
  ['今[天早晚]', (_, n) => n],
  ['下(?:个)?(?:周|星期|礼拜)([一二三四五六日天])', (m, n) => inWeek(n, ZH_DAY[m[1]!]!, 1)],
  ['[这本](?:个)?(?:周|星期|礼拜)([一二三四五六日天])', (m, n) => inWeek(n, ZH_DAY[m[1]!]!, 0)],
  // 「周一到周五」是一段时间，不是截止日
  ['(?:周|星期|礼拜)([一二三四五六日天])(?![到至\\-~—])', (m, n) => upcoming(n, ZH_DAY[m[1]!]!)],
  ['(?:这个?|本)?周末', (_, n) => upcoming(n, 6)],
  [NUM + '\\s*天(?:之?后|以后)', (m, n) => addDays(n, num(m[1]!))],
  [NUM + '\\s*(?:周|个?星期)(?:之?后|以后)', (m, n) => addDays(n, num(m[1]!) * 7)],
  ['(\\d{4})[-/.年](\\d{1,2})[-/.月](\\d{1,2})日?(?!\\d)', (m) => exact(+m[1]!, +m[2]!, +m[3]!)],
  ['(\\d{1,2})月(\\d{1,2})[日号]?(?!\\d)', (m, n) => monthDay(n, +m[1]!, +m[2]!)],
  ['(\\d{1,2})号(?![楼院线门店])', (m, n) => dayOfMonth(n, +m[1]!)],

  ['every\\s+weekday\\b', (_, n) => ({ date: nextWeekday(n), repeat: 'weekdays' })],
  ['(?:every\\s+day|daily)\\b', (_, n) => ({ date: n, repeat: 'daily' })],
  [
    'every\\s+' + EN_DAY_RE + '\\b',
    (m, n) => ({ date: upcoming(n, enDay(m[1]!)), repeat: 'weekly' }),
  ],
  ['(?:today|tonight)\\b', (_, n) => n],
  ['tomorrow\\b', (_, n) => addDays(n, 1)],
  ['next\\s+' + EN_DAY_RE + '\\b', (m, n) => inWeek(n, enDay(m[1]!), 1)],
  // 缩写 sat / sun / mon 容易是普通单词，单独出现时要求写全或带 on / by
  [
    '(?:(?:on|by|this)\\s+' + EN_DAY_RE + '|((?:sun|mon|tues|wednes|thurs|fri|satur)day))\\b',
    (m, n) => upcoming(n, enDay(m[1] ?? m[2]!)),
  ],
  [
    'in\\s+(\\d{1,3})\\s+(day|week)s?\\b',
    (m, n) => addDays(n, +m[1]! * (m[2]!.toLowerCase() === 'week' ? 7 : 1)),
  ],
  [
    '(?:(?:on|by)\\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)',
    (m, n) => monthDay(n, EN_MONTHS.indexOf(m[1]!.toLowerCase()) + 1, +m[2]!),
  ],
];

const PERIOD = '(凌晨|早上|早晨|上午|中午|下午|傍晚|晚上|今晚|晚)';

function clock(h: number, min: number): string | null {
  return h >= 0 && h < 24 && min >= 0 && min < 60 ? `${pad(h)}:${pad(min)}` : null;
}

type TimeRule = [
  pattern: string,
  read: (m: RegExpMatchArray) => string | null,
  needsDate?: boolean,
];

function zhHour(period: string | undefined, h: number): number {
  if (period === '下午' || period === '傍晚' || period?.endsWith('晚') || period === '晚上')
    return h < 12 ? h + 12 : h === 12 && period !== '下午' ? 24 : h;
  if (period === '中午') return h < 11 ? h + 12 : h;
  // 没写上午下午的「3点」按日常说法是下午
  if (!period && h >= 1 && h <= 6) return h + 12;
  return h;
}

const zhTime = (m: RegExpMatchArray) =>
  clock(
    zhHour(m[1], num(m[2]!)),
    m[3] === '半'
      ? 30
      : m[3]?.startsWith('一刻')
        ? 15
        : m[3] === '三刻'
          ? 45
          : parseInt(m[3] ?? '0', 10) || 0,
  );
const ZH_MIN = '[点时](?!间)(?:(半|一刻|三刻|\\d{1,2})分?)?钟?(?:整)?';

const TIME_RULES: TimeRule[] = [
  [
    PERIOD + '?\\s*([01]?\\d|2[0-3])[:：]([0-5]\\d)(?!\\d)\\s*(am|pm)?',
    (m) => {
      const h = Number(m[2]);
      const half = m[4]?.toLowerCase();
      if (half)
        return h >= 1 && h <= 12 ? clock((h % 12) + (half === 'pm' ? 12 : 0), +m[3]!) : null;
      return clock(m[1] ? zhHour(m[1], h) : h, +m[3]!);
    },
  ],
  [PERIOD + '\\s*' + NUM + ZH_MIN, zhTime],
  // 「3点建议」更像内容，单独的「N点」只在同时写了日期时识别
  [
    '()' + NUM + ZH_MIN,
    (m) => zhTime(Object.assign([...m], { 1: undefined }) as unknown as RegExpMatchArray),
    true,
  ],
  [
    '(?:at\\s+)?(\\d{1,2})\\s*(am|pm)\\b',
    (m) => {
      const h = Number(m[1]);
      return h >= 1 && h <= 12
        ? clock((h % 12) + (m[2]!.toLowerCase() === 'pm' ? 12 : 0), 0)
        : null;
    },
  ],
];

const SEP = '[\\s,，:：、。;；]*';

/** 在开头或结尾找一条规则，返回剩余文字 */
function strip(text: string, pattern: string): { m: RegExpMatchArray; rest: string } | null {
  const head = new RegExp('^' + SEP + '(?:' + pattern + ')', 'i').exec(text);
  if (head) return { m: head, rest: text.slice(head[0].length) };
  // 结尾的英文单词要有边界，避免把 "birthday" 里的片段当日期
  const tail = new RegExp('(?:' + pattern + ')' + SEP + '$', 'i').exec(text);
  if (!tail) return null;
  if (/^[a-z\d]/i.test(tail[0]) && /[a-z\d]$/i.test(text.slice(0, tail.index))) return null;
  return { m: tail, rest: text.slice(0, tail.index) };
}

const clean = (s: string) =>
  s
    .replace(/^[\s,，:：、;；]+|[\s,，:：、;；]+$/g, '')
    .replace(/^(?:之前|以前|前)(?=\s|[，,])/, '')
    .trim();

export function parseTodoInput(raw: string, now = new Date()): ParsedTodo {
  const original = raw.trim();
  let rest = original;
  let due: Date | undefined;
  let repeat: TodoRepeat | undefined;
  let time: string | undefined;

  const readTime = () => {
    for (const [pattern, read, needsDate] of TIME_RULES) {
      if (needsDate && !due) continue;
      const hit = strip(rest, pattern);
      const value = hit && read(hit.m);
      if (!value) continue;
      time = value;
      rest = hit.rest;
      return;
    }
  };
  const readDate = () => {
    for (const [pattern, read] of DATE_RULES) {
      const hit = strip(rest, pattern);
      const value = hit && read(hit.m, startOfDay(now));
      if (!value) continue;
      const d = value instanceof Date ? { date: value } : value;
      due = d.date;
      repeat = d.repeat;
      // 「明晚8点」「今早9点」：把时段留给时间规则
      const period = /[明今]([早晚])$/.exec(hit.m[0].trim())?.[1];
      const after = period && /^\s*(?:\d|[一二两三四五六七八九十])/.test(hit.rest);
      rest = after ? (period === '晚' ? '晚上' : '早上') + hit.rest.trimStart() : hit.rest;
      return;
    }
  };

  // 日期和时间谁在外侧都行：「3pm tomorrow」「tomorrow 3pm」
  readDate();
  readTime();
  if (!due) readDate();

  if (time && !due) {
    // 只写了时间：今天还没到就是今天，否则明天
    const [h, m] = time.split(':').map(Number) as [number, number];
    due = h * 60 + m > now.getHours() * 60 + now.getMinutes() ? now : addDays(now, 1);
  }
  const text = clean(rest);
  if (!due || !text) return { text: original };
  return {
    text,
    due: ymd(due),
    ...(time && { time }),
    ...(repeat && { repeat }),
  };
}

/** 完成一次重复任务后的下一个日期：从原日期往后推，且一定晚于今天 */
export function nextDue(due: string, repeat: TodoRepeat, now = new Date()): string {
  const base = parseYmd(due);
  const today = startOfDay(now);
  if (repeat === 'monthly') {
    for (let i = 1; ; i++) {
      const first = new Date(base.getFullYear(), base.getMonth() + i, 1);
      const date = exact(first.getFullYear(), first.getMonth() + 1, base.getDate());
      if (date && date > today) return ymd(date);
    }
  }
  if (repeat === 'weekly') {
    const weeks = Math.max(1, Math.floor(daysBetween(base, today) / 7) + 1);
    return ymd(addDays(base, weeks * 7));
  }
  const next = addDays(base > today ? base : today, 1);
  return ymd(repeat === 'weekdays' ? nextWeekday(next) : next);
}

/** 待办的提醒时刻；没有写时间的任务不提醒 */
export function dueAt(todo: { due?: string; time?: string }): number | null {
  if (!todo.due || !todo.time) return null;
  const [h, m] = todo.time.split(':').map(Number) as [number, number];
  return parseYmd(todo.due).setHours(h, m);
}
