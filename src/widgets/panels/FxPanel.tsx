/** 汇率换算：输入金额即时换算，可选择基准货币和要显示的货币。 */
import { useState } from 'react';
import { CURRENCIES, currencyName, flag, fmtRate, useRates } from '@/lib/fx';
import { locale, t } from '@/i18n';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';

export default function FxPanel() {
  const fx = useData((s) => s.fx);
  const setFx = useData((s) => s.setFx);
  const { data, error } = useRates(fx.base);
  const [amount, setAmount] = useState('100');
  const n = Number(amount.replace(/,/g, '')) || 0;
  const quotes = fx.quotes.filter((q) => q !== fx.base);
  const money = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 2 });

  return (
    <div className="flex flex-col gap-4 px-6 pb-6">
      <div className="flex items-center gap-2">
        <input
          data-autofocus
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="h-12 min-w-0 flex-1 rounded-[12px] bg-field px-4 text-[22px] font-semibold tabular-nums outline-none focus:ring-2 focus:ring-accent/40"
          aria-label={t('fx.amount')}
        />
        <select
          value={fx.base}
          onChange={(e) => setFx({ base: e.target.value })}
          className="h-12 rounded-[12px] bg-field px-3 text-[15px] font-medium outline-none"
          aria-label={t('fx.base')}
        >
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {flag(c)} {c}
            </option>
          ))}
        </select>
      </div>

      <ul className="divide-y divide-[var(--panel-line)] overflow-hidden rounded-[14px] bg-card shadow-[inset_0_0_0_0.5px_var(--panel-line)]">
        {quotes.map((q) => {
          const rate = data?.rates[q];
          return (
            <li key={q} className="flex items-center gap-3 px-4 py-2.5">
              <span className="text-[20px]">{flag(q)}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-medium">{q}</div>
                <div className="truncate text-[11.5px] text-muted">{currencyName(q)}</div>
              </div>
              <div className="text-right">
                <div className="text-[16px] font-semibold tabular-nums">
                  {rate !== undefined ? money(n * rate) : '—'}
                </div>
                {rate !== undefined && (
                  <div className="text-[11px] text-faint tabular-nums">
                    1 {fx.base} = {fmtRate(rate)}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {error && !data && <p className="text-[12.5px] text-muted">{t('fx.unavailable')}</p>}

      <div>
        <h4 className="mb-2 text-[12.5px] font-medium text-muted">{t('fx.pick')}</h4>
        <div className="flex flex-wrap gap-1.5">
          {CURRENCIES.filter((c) => c !== fx.base).map((c) => {
            const on = fx.quotes.includes(c);
            return (
              <button
                key={c}
                aria-pressed={on}
                title={currencyName(c)}
                onClick={() =>
                  setFx({ quotes: on ? fx.quotes.filter((x) => x !== c) : [...fx.quotes, c] })
                }
                className={cn(
                  'h-7 rounded-full px-2.5 text-[12px] font-medium transition-colors',
                  on ? 'bg-accent text-white' : 'bg-field text-muted hover:text-fg',
                )}
              >
                {flag(c)} {c}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-[11.5px] text-faint">
        {t('fx.source')}
        {data && ` · ${data.date}`}
      </p>
    </div>
  );
}
