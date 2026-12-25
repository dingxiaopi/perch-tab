import { formatMinutes } from '@/lib/focusStats';
import type { Review, ReviewDay } from './data';
import { t } from './messages';

export interface ReviewRow {
  key: 'done' | 'focus' | 'habit';
  label: string;
  rgb: string;
  value: (d: ReviewDay) => number;
  /** 格子里的短文字 */
  short: (n: number) => string;
  total: (r: Review) => string;
}

const ROWS: ReviewRow[] = [
  {
    key: 'done',
    get label() {
      return t('done');
    },
    rgb: '32 178 148',
    value: (d) => d.tasks.length,
    short: String,
    total: (r) => t('items', { n: r.done }),
  },
  {
    key: 'focus',
    get label() {
      return t('focus');
    },
    rgb: '255 107 94',
    value: (d) => d.minutes,
    short: (n) => (n < 60 ? `${Math.round(n)}m` : `${Math.round(n / 6) / 10}h`),
    total: (r) => formatMinutes(r.minutes),
  },
  {
    key: 'habit',
    get label() {
      return t('habit');
    },
    rgb: '96 150 255',
    value: (d) => d.checks,
    short: String,
    total: (r) => t('times', { n: r.checks }),
  },
];

/** 没有习惯的人不显示打卡这一行 */
export const reviewRows = (r: Review) => ROWS.filter((x) => x.key !== 'habit' || r.habits.length);

/** 每一行各自比较：这一周里最多的那天最深 */
export function cellColor(row: ReviewRow, review: Review, day: ReviewDay) {
  const n = row.value(day);
  if (n <= 0) return;
  const max = Math.max(...review.days.map(row.value));
  return `rgb(${row.rgb} / ${(0.25 + 0.4 * (n / max)).toFixed(2)})`;
}
