/**
 * iCalendar（.ics）解析与展开，覆盖 Google / Apple / Outlook 日历导出的常见写法：
 * 时区、全天与跨天事件、每日 / 每周 / 每月 / 每年重复、例外日期、单次改期和取消。
 * 不认识的重复规则只显示第一次，不猜。
 */
import { pad, ymd } from './day';

/** 钟面时间：把年月日时分当作 UTC 存成毫秒，方便按日历加减，与真实时刻无关 */
type Wall = number;
type Zone = { kind: 'utc' } | { kind: 'local' } | { kind: 'tz'; id: string };

interface Stamp {
  wall: Wall;
  zone: Zone;
  allDay: boolean;
}

export interface IcsEvent {
  uid: string;
  title: string;
  start: Stamp;
  /** 全天事件占几天 */
  days: number;
  rule?: Record<string, string>;
  /** 已排除或被单独改期的那几次（真实时刻） */
  except: number[];
}

export interface IcsOccurrence {
  title: string;
  /** 本机时区的日期 YYYY-MM-DD */
  day: string;
  /** HH:MM；全天事件没有 */
  time?: string;
}

const DAY = 86_400_000;
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** Outlook 使用 Windows 时区名 */
const WINDOWS_ZONES: Record<string, string> = {
  'China Standard Time': 'Asia/Shanghai',
  'Taipei Standard Time': 'Asia/Taipei',
  'Singapore Standard Time': 'Asia/Singapore',
  'Tokyo Standard Time': 'Asia/Tokyo',
  'Korea Standard Time': 'Asia/Seoul',
  'India Standard Time': 'Asia/Kolkata',
  'AUS Eastern Standard Time': 'Australia/Sydney',
  'GMT Standard Time': 'Europe/London',
  'W. Europe Standard Time': 'Europe/Berlin',
  'Romance Standard Time': 'Europe/Paris',
  'Eastern Standard Time': 'America/New_York',
  'Central Standard Time': 'America/Chicago',
  'Mountain Standard Time': 'America/Denver',
  'Pacific Standard Time': 'America/Los_Angeles',
  UTC: 'UTC',
};

const formatters = new Map<string, Intl.DateTimeFormat | null>();
function formatter(id: string) {
  let f = formatters.get(id);
  if (f === undefined) {
    try {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone: id,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
      });
    } catch {
      f = null;
    }
    formatters.set(id, f);
  }
  return f;
}

function zoneOf(tzid: string | undefined): Zone {
  if (!tzid) return { kind: 'local' };
  const id = WINDOWS_ZONES[tzid] ?? tzid;
  return formatter(id) ? { kind: 'tz', id } : { kind: 'local' };
}

function offsetAt(instant: number, id: string): number {
  const p: Record<string, number> = {};
  for (const { type, value } of formatter(id)!.formatToParts(instant)) p[type] = Number(value);
  return (
    Date.UTC(p.year!, p.month! - 1, p.day, p.hour, p.minute, p.second) -
    Math.floor(instant / 1000) * 1000
  );
}

/** 钟面时间 → 真实时刻 */
function instantOf(wall: Wall, zone: Zone): number {
  if (zone.kind === 'utc') return wall;
  if (zone.kind === 'tz') {
    // 先按猜测的时刻取偏移，再用结果校正一次，处理夏令时切换前后
    const guess = wall - offsetAt(wall, zone.id);
    return wall - offsetAt(guess, zone.id);
  }
  const d = new Date(wall);
  return new Date(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
  ).getTime();
}

/* ───────── 解析 ───────── */

interface Prop {
  name: string;
  params: Record<string, string>;
  value: string;
}

/**
 * 拆出「名称;参数=值:内容」。参数值可以带引号，引号里允许出现冒号和分号。
 * 日历内容来自外部，这里只从头到尾扫一遍，不用可能反复回溯的正则。
 */
function readLine(line: string): Prop | null {
  const head: string[] = [];
  let quoted = false;
  let from = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') quoted = !quoted;
    if (quoted || (ch !== ';' && ch !== ':')) continue;
    head.push(line.slice(from, i));
    from = i + 1;
    if (ch === ':') break;
  }
  // 没有冒号、或引号没有闭合的行不完整
  if (!from || line[from - 1] !== ':' || quoted) return null;
  const [name = '', ...rest] = head;
  if (!/^[A-Za-z0-9-]+$/.test(name)) return null;
  const params: Record<string, string> = {};
  for (const part of rest) {
    const eq = part.indexOf('=');
    if (eq > 0) params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase(), params, value: line.slice(from) };
}

const unescape = (s: string) =>
  s.replace(/\\([nN\\,;])/g, (_, c: string) => (c === 'n' || c === 'N' ? ' ' : c)).trim();

function readStamp(value: string, params: Record<string, string>): Stamp | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const wall = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +(m[4] ?? 0), +(m[5] ?? 0));
  if (!m[4]) return { wall, zone: { kind: 'local' }, allDay: true };
  return { wall, zone: m[7] ? { kind: 'utc' } : zoneOf(params.TZID), allDay: false };
}

const stampInstant = (s: Stamp) => instantOf(s.wall, s.zone);

export function parseIcs(text: string): IcsEvent[] {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('not a calendar');
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const events: IcsEvent[] = [];
  const moved = new Map<string, number[]>();
  let props: Prop[] | null = null;
  let nested = 0;
  for (const line of lines) {
    if (/^BEGIN:/i.test(line)) {
      if (/^BEGIN:VEVENT\s*$/i.test(line)) {
        props = [];
        nested = 0;
      } else if (props) nested++;
      continue;
    }
    if (/^END:/i.test(line)) {
      if (props && nested) nested--;
      else if (props) {
        const event = readEvent(props, moved);
        if (event) events.push(event);
        props = null;
      }
      continue;
    }
    // 提醒（VALARM）等嵌套内容不需要
    if (!props || nested) continue;
    const prop = readLine(line);
    if (prop) props.push(prop);
  }
  for (const e of events) if (e.rule) e.except.push(...(moved.get(e.uid) ?? []));
  return events;
}

function readEvent(props: Prop[], moved: Map<string, number[]>): IcsEvent | null {
  const get = (name: string) => props.find((p) => p.name === name);
  const stamp = (name: string) => {
    const p = get(name);
    return p ? readStamp(p.value, p.params) : null;
  };
  const start = stamp('DTSTART');
  if (!start) return null;
  const uid = get('UID')?.value ?? '';
  const original = stamp('RECURRENCE-ID');
  if (original) moved.set(uid, [...(moved.get(uid) ?? []), stampInstant(original)]);
  if (get('STATUS')?.value.toUpperCase() === 'CANCELLED') return null;

  const end = stamp('DTEND');
  const duration = /^P(?:(\d+)W)?(?:(\d+)D)?$/.exec(get('DURATION')?.value ?? '');
  let days = 1;
  if (start.allDay && end) days = Math.round((end.wall - start.wall) / DAY);
  else if (start.allDay && duration) days = +(duration[1] ?? 0) * 7 + +(duration[2] ?? 0);

  const rrule = original ? undefined : get('RRULE')?.value;
  return {
    uid,
    title: unescape(get('SUMMARY')?.value ?? '') || '—',
    start,
    days: Math.min(366, Math.max(1, days)),
    rule: rrule
      ? Object.fromEntries(
          rrule.split(';').map((part) => {
            const [k = '', v = ''] = part.split('=');
            return [k.toUpperCase(), v.toUpperCase()];
          }),
        )
      : undefined,
    except: props
      .filter((p) => p.name === 'EXDATE')
      .flatMap((p) => p.value.split(',').map((v) => readStamp(v, p.params)))
      .filter((s): s is Stamp => s !== null)
      .map(stampInstant),
  };
}

/* ───────── 展开重复 ───────── */

const MAX_PERIODS = 40_000;

/** 按时间顺序给出每一次的钟面时间，直到 stop 返回 true */
function* occurrences(event: IcsEvent): Generator<Wall> {
  const first = event.start.wall;
  const rule = event.rule;
  if (!rule) return yield first;
  const interval = Math.max(1, Number(rule.INTERVAL) || 1);
  const list = (key: string) => (rule[key] ? rule[key].split(',') : []);
  const byDay = list('BYDAY').flatMap((x) => {
    const m = /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(x);
    return m ? [{ nth: Number(m[1] ?? 0), day: WEEKDAYS.indexOf(m[2]!) }] : [];
  });
  const byMonthDay = list('BYMONTHDAY').map(Number).filter(Boolean);
  const byMonth = list('BYMONTH').map(Number).filter(Boolean);
  const setPos = list('BYSETPOS').map(Number).filter(Boolean);
  const d = new Date(first);
  const [year, month, date] = [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()];
  const clock = first - Date.UTC(year, month, date);
  const monthOk = (t: Wall) => !byMonth.length || byMonth.includes(new Date(t).getUTCMonth() + 1);

  const inMonth = (y: number, m: number): Wall[] => {
    const length = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    let days: number[];
    if (byMonthDay.length) {
      days = byMonthDay.map((n) => (n < 0 ? length + n + 1 : n));
      if (byDay.length)
        days = days.filter((n) =>
          byDay.some((x) => x.day === new Date(Date.UTC(y, m, n)).getUTCDay()),
        );
    } else if (byDay.length)
      days = byDay.flatMap(({ nth, day }) => {
        const all: number[] = [];
        for (let n = 1; n <= length; n++)
          if (new Date(Date.UTC(y, m, n)).getUTCDay() === day) all.push(n);
        return nth ? all.slice(nth > 0 ? nth - 1 : nth, nth > 0 ? nth : nth + 1 || undefined) : all;
      });
    else days = [date];
    days = [...new Set(days)].filter((n) => n >= 1 && n <= length).sort((a, b) => a - b);
    if (setPos.length)
      days = days.filter((_, i) => setPos.includes(i + 1) || setPos.includes(i - days.length));
    return days.map((n) => Date.UTC(y, m, n) + clock);
  };

  for (let i = 0; i < MAX_PERIODS; i++) {
    const step = i * interval;
    let batch: Wall[];
    if (rule.FREQ === 'DAILY') {
      const t = first + step * DAY;
      const weekday = new Date(t).getUTCDay();
      batch = (!byDay.length || byDay.some((x) => x.day === weekday)) && monthOk(t) ? [t] : [];
    } else if (rule.FREQ === 'WEEKLY') {
      const wkst = Math.max(0, WEEKDAYS.indexOf(rule.WKST ?? 'MO'));
      const offset = (d.getUTCDay() - wkst + 7) % 7;
      const week = first - offset * DAY + step * 7 * DAY;
      const days = byDay.length ? byDay.map((x) => (x.day - wkst + 7) % 7) : [offset];
      batch = [...new Set(days)]
        .sort((a, b) => a - b)
        .map((n) => week + n * DAY)
        .filter(monthOk);
    } else if (rule.FREQ === 'MONTHLY') {
      const t = new Date(Date.UTC(year, month + step, 1));
      batch = inMonth(t.getUTCFullYear(), t.getUTCMonth()).filter(monthOk);
    } else if (rule.FREQ === 'YEARLY') {
      const months = byMonth.length ? byMonth.map((m) => m - 1).sort((a, b) => a - b) : [month];
      batch = months.flatMap((m) => inMonth(year + step, m));
    } else return yield first;
    yield* batch.filter((t) => t >= first);
  }
}

/** [from, to] 之间（含两端，本机日期）的所有事件，按日期和时间排序 */
export function expandIcs(events: IcsEvent[], from: Date, to: Date): IcsOccurrence[] {
  const first = ymd(from);
  const last = ymd(to);
  const out: IcsOccurrence[] = [];
  for (const event of events) {
    const { start, rule } = event;
    const except = new Set(event.except);
    const count = Number(rule?.COUNT) || Infinity;
    const until = rule?.UNTIL ? readStamp(rule.UNTIL, {}) : null;
    const limit = until ? stampInstant(until) + (until.allDay ? DAY - 1 : 0) : Infinity;
    // 时区最多相差一天多，多看两天再按本机日期过滤
    const stop = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) + 2 * DAY;
    // 重复了很多年的日程，前面的只计次数。换算时区很慢，留给可能显示出来的那几天
    const near =
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate()) - (event.days + 2) * DAY;
    let n = 0;
    for (const wall of occurrences(event)) {
      if (wall < near) {
        if (++n > count) break;
        continue;
      }
      const instant = instantOf(wall, start.zone);
      if (wall > stop || instant > limit || ++n > count) break;
      if (except.has(instant)) continue;
      const base = { title: event.title };
      if (start.allDay) {
        for (let i = 0; i < event.days; i++) {
          const d = new Date(wall + i * DAY);
          const day = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
          if (day >= first && day <= last) out.push({ ...base, day });
        }
        continue;
      }
      const d = new Date(instant);
      const day = ymd(d);
      if (day >= first && day <= last)
        out.push({ ...base, day, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` });
    }
  }
  return out.sort(
    (a, b) => a.day.localeCompare(b.day) || (a.time ?? '').localeCompare(b.time ?? ''),
  );
}

/** webcal:// 换成 https://；只接受 https，日历地址里常带私人令牌 */
export function calendarUrl(input: string): string | null {
  try {
    const url = new URL(input.trim().replace(/^webcals?:/i, 'https:'));
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
