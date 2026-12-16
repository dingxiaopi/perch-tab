/** 汇率：Frankfurter（欧洲央行参考汇率，工作日更新，免费、无需 key、支持 CORS）。 */
import { useEffect, useState } from 'react';
import { locale } from '@/i18n';
import { readCache, readStale, writeCache } from './hooks';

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
  const [data, setData] = useState<Rates | null>(
    () => readCache<Rates>(key, TTL) ?? readStale<Rates>(key),
  );
  const [error, setError] = useState(false);
  useEffect(() => {
    setData(readCache<Rates>(key, TTL) ?? readStale<Rates>(key));
    if (readCache<Rates>(key, TTL)) return;
    const ctrl = new AbortController();
    fetch(`https://api.frankfurter.dev/v1/latest?base=${base}`, { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<Rates>;
      })
      .then((json) => {
        writeCache(key, json);
        setData(json);
        setError(false);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setError(true);
      });
    return () => ctrl.abort();
  }, [key, base]);
  return { data, error };
}
