/** 汇率：以一种货币为基准，显示几种常用货币的参考汇率。 */
import { ArrowRightLeft, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { currencyName, flag, fmtRate, useFxSettings, useRates, type Rates } from './data';
import { t } from './messages';

const GLASS = 'linear-gradient(135deg, #086260ed, #072e37eb)';

export default function Fx({ cols, rows, preview }: WidgetProps) {
  if (preview) {
    const rates = {
      CNY: 7.1,
      EUR: 0.92,
      GBP: 0.79,
      JPY: 146.5,
      CAD: 1.36,
      HKD: 7.8,
      AUD: 1.55,
      SGD: 1.34,
    };
    return (
      <RatesFace
        cols={cols}
        rows={rows}
        fx={{ base: 'USD', quotes: Object.keys(rates) }}
        data={{ base: 'USD', date: '', rates }}
      />
    );
  }
  return <LiveRates cols={cols} rows={rows} />;
}
function LiveRates({ cols, rows }: { cols: number; rows: number }) {
  const [fx] = useFxSettings();
  const { data, error } = useRates(fx.base);
  return <RatesFace cols={cols} rows={rows} fx={fx} data={data} error={error} />;
}
function RatesFace({
  cols,
  rows,
  fx,
  data,
  error,
}: {
  cols: number;
  rows: number;
  fx: { base: string; quotes: string[] };
  data: Rates | null;
  error?: boolean;
}) {
  const wide = cols >= 4;
  const tall = rows >= 4;
  const quotes = fx.quotes.filter((q) => q !== fx.base).slice(0, wide ? 6 : rows >= 4 ? 8 : 4);

  return (
    <WidgetShell glass={GLASS} className="flex flex-col px-3.5 py-2.5">
      <div className="flex items-center gap-1.5 border-b border-[var(--w-line)] pb-1 text-[11px] text-[var(--w-muted)]">
        <span className="text-[14px]">{flag(fx.base)}</span>
        <span className="shrink-0 text-[13px] font-bold text-[var(--w-fg)]">1 {fx.base}</span>
        <span className="truncate" title={currencyName(fx.base)}>
          {currencyName(fx.base)}
        </span>
        {wide && <ArrowRightLeft size={14} className="ml-auto shrink-0" />}
      </div>
      {!data ? (
        <div className="flex flex-1 items-center justify-center text-[12px] text-[var(--w-muted)]">
          {error ? t('unavailable') : <RefreshCw size={16} className="animate-spin" />}
        </div>
      ) : (
        <>
          <div
            className={cn(
              'mt-1 grid flex-1 content-evenly gap-x-4',
              wide ? 'grid-cols-2' : 'grid-cols-1',
            )}
          >
            {quotes.map((q) => (
              <div key={q} className="flex min-w-0 items-center gap-1 text-[12px]">
                <span>{flag(q)}</span>
                <div className="min-w-0">
                  <span className="font-medium">{q}</span>
                  {tall && quotes.length <= 6 && (
                    <div className="truncate text-[10px] text-[var(--w-muted)]">
                      {currencyName(q)}
                    </div>
                  )}
                </div>
                <span className="ml-auto font-display text-[12.5px] font-semibold tracking-tight tabular-nums">
                  {data.rates[q] !== undefined ? fmtRate(data.rates[q]!) : '—'}
                </span>
              </div>
            ))}
          </div>
          {data.date && (
            <div className="text-right text-[10px] text-[var(--w-muted)]">{data.date}</div>
          )}
        </>
      )}
    </WidgetShell>
  );
}
