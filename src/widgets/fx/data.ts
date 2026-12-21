/** 汇率：Frankfurter（欧洲央行参考汇率，工作日更新，免费、无需 key、支持 CORS）。 */
import { useFeed } from '@/lib/feed';
import { locale } from '@/i18n';
import { useData } from '@/store/data';

/** Frankfurter 支持的货币 */
export const CURRENCIES = [
  'USD',
  'EUR',
  'CNY',
  'JPY',
  'GBP',
  'HKD',
  'KRW',
  'AUD',
  'CAD',
  'CHF',
  'SGD',
  'NZD',
  'SEK',
  'NOK',
  'DKK',
  'INR',
  'THB',
  'MYR',
  'IDR',
  'PHP',
  'MXN',
  'BRL',
  'ZAR',
  'TRY',
  'PLN',
  'CZK',
  'HUF',
  'ILS',
  'ISK',
  'RON',
  'BGN',
] as const;

const FLAGS: Record<string, string> = {
  USD: '🇺🇸',
  EUR: '🇪🇺',
  CNY: '🇨🇳',
  JPY: '🇯🇵',
  GBP: '🇬🇧',
  HKD: '🇭🇰',
  KRW: '🇰🇷',
  AUD: '🇦🇺',
  CAD: '🇨🇦',
  CHF: '🇨🇭',
  SGD: '🇸🇬',
  NZD: '🇳🇿',
  SEK: '🇸🇪',
  NOK: '🇳🇴',
  DKK: '🇩🇰',
  INR: '🇮🇳',
  THB: '🇹🇭',
  MYR: '🇲🇾',
  IDR: '🇮🇩',
  PHP: '🇵🇭',
  MXN: '🇲🇽',
  BRL: '🇧🇷',
  ZAR: '🇿🇦',
  TRY: '🇹🇷',
  PLN: '🇵🇱',
  CZK: '🇨🇿',
  HUF: '🇭🇺',
  ILS: '🇮🇱',
  ISK: '🇮🇸',
  RON: '🇷🇴',
  BGN: '🇧🇬',
};

export const flag = (code: string) => FLAGS[code] ?? '💱';

/** 本地化的货币名：美元 / US Dollar */
export function currencyName(code: string): string {
  try {
    return new Intl.DisplayNames([locale()], { type: 'currency' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** 按数量级保留合适的小数位 */
export function fmtRate(v: number): string {
  const digits = v >= 100 ? 2 : v >= 1 ? 4 : 5;
  return v.toLocaleString(locale(), { maximumFractionDigits: digits, minimumFractionDigits: 2 });
}

export interface Rates {
  base: string;
  date: string;
  rates: Record<string, number>;
}

const TTL = 6 * 3600_000;

/** 以 base 为基准的全部汇率（一次取全，切换显示的货币不用重新请求） */
export function useRates(base: string) {
  const key = `lifetab:fx:${base}`;
  return useFeed<Rates>(
    key,
    async (signal) => {
      const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${base}`, { signal });
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as Rates;
      if (!json.rates || json.base !== base) throw new Error('Incomplete rates');
      return json;
    },
    TTL,
  );
}

/** 沿用旧版的存储字段和同步行为，已有用户不需要迁移 */
export function useFxSettings() {
  return [useData((s) => s.fx), useData((s) => s.setFx)] as const;
}
