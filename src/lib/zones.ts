/** 世界时钟：常用城市与时区。 */
import { getLang, locale } from '@/i18n';

/** [IANA 时区, 中文名, 英文名] */
export const ZONES: Array<[string, string, string]> = [
  ['Asia/Shanghai', '北京', 'Beijing'],
  ['Asia/Hong_Kong', '香港', 'Hong Kong'],
  ['Asia/Taipei', '台北', 'Taipei'],
  ['Asia/Tokyo', '东京', 'Tokyo'],
  ['Asia/Seoul', '首尔', 'Seoul'],
  ['Asia/Singapore', '新加坡', 'Singapore'],
  ['Asia/Bangkok', '曼谷', 'Bangkok'],
  ['Asia/Kolkata', '新德里', 'New Delhi'],
  ['Asia/Dubai', '迪拜', 'Dubai'],
  ['Europe/Moscow', '莫斯科', 'Moscow'],
  ['Europe/Istanbul', '伊斯坦布尔', 'Istanbul'],
  ['Europe/Berlin', '柏林', 'Berlin'],
  ['Europe/Paris', '巴黎', 'Paris'],
  ['Europe/Amsterdam', '阿姆斯特丹', 'Amsterdam'],
  ['Europe/London', '伦敦', 'London'],
  ['America/Sao_Paulo', '圣保罗', 'São Paulo'],
  ['America/New_York', '纽约', 'New York'],
  ['America/Toronto', '多伦多', 'Toronto'],
  ['America/Chicago', '芝加哥', 'Chicago'],
  ['America/Denver', '丹佛', 'Denver'],
  ['America/Los_Angeles', '洛杉矶', 'Los Angeles'],
  ['America/Vancouver', '温哥华', 'Vancouver'],
  ['Pacific/Honolulu', '檀香山', 'Honolulu'],
  ['Australia/Sydney', '悉尼', 'Sydney'],
  ['Australia/Melbourne', '墨尔本', 'Melbourne'],
  ['Pacific/Auckland', '奥克兰', 'Auckland'],
];

export function zoneName(tz: string): string {
  const z = ZONES.find((x) => x[0] === tz);
  if (z) return getLang() === 'zh' ? z[1] : z[2];
  return tz.split('/').pop()!.replace(/_/g, ' ');
}

/** 某时区相对 UTC 的分钟偏移（处理夏令时） */
export function tzOffsetMinutes(tz: string, at = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  return Math.round((asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000);
}

/** 相对本地的时差，例如 +8 / -5.5 */
export function zoneDiffHours(tz: string, at = new Date()): number {
  return (tzOffsetMinutes(tz, at) + at.getTimezoneOffset()) / 60;
}

/** 该时区的「今天」相对本地是前一天 / 当天 / 后一天：-1 / 0 / 1 */
export function zoneDayShift(tz: string, at = new Date()): number {
  const ymdIn = (zone?: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: zone, dateStyle: 'short' }).format(at);
  const a = ymdIn(tz);
  const b = ymdIn();
  return a === b ? 0 : a > b ? 1 : -1;
}

export function zoneTime(tz: string, at: Date, h12: boolean): string {
  return new Intl.DateTimeFormat(locale(), {
    timeZone: tz,
    hour: 'numeric',
    minute: '2-digit',
    hour12: h12,
  }).format(at);
}

/** 该时区当前是否白天（6–18 点），用于卡片配色 */
export function zoneIsDay(tz: string, at = new Date()): boolean {
  const h = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(
      at,
    ),
  );
  return h >= 6 && h < 18;
}
