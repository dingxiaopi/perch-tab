/** 「今天已赚」的设置与计算。工资只存本机：不同步，也不进明文备份。 */
import { defineConfig } from '@/widgets/define';
import type { OffWork } from '@/store/data';

export interface Pay {
  /** 月薪，0 表示不显示 */
  monthly: number;
  symbol: string;
  /** 在卡片上遮住金额 */
  hidden?: boolean;
}

export const MAX_PAY = 99_999_999;

export const payConfig = defineConfig<Pay>({
  kind: 'offwork',
  scope: 'shared',
  initial: () => ({ monthly: 0, symbol: '' }),
  read: (raw) => {
    const x = raw as Partial<Pay> | null;
    const monthly = x?.monthly;
    if (typeof monthly !== 'number' || !(monthly >= 0 && monthly <= MAX_PAY)) return null;
    return {
      monthly,
      symbol: typeof x!.symbol === 'string' ? x!.symbol.trim().slice(0, 3) : '',
      ...(x!.hidden === true && { hidden: true }),
    };
  },
});

/** 当月有几个工作日。只看每周的工作日设置，不扣法定节假日 */
export function workdaysInMonth(workdays: OffWork['workdays'], now: Date): number {
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let n = 0;
  for (let d = 1; d <= last; d++)
    if (workdays.includes(new Date(now.getFullYear(), now.getMonth(), d).getDay())) n++;
  return n;
}

/** 月薪平摊到当月工作日，再按今天的工作进度计算 */
export function earnedToday(monthly: number, cfg: OffWork, progress: number, now: Date): number {
  const days = workdaysInMonth(cfg.workdays, now);
  return days ? (monthly / days) * progress : 0;
}
