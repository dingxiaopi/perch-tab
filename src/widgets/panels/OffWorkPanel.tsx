/** 下班倒计时设置：上下班时间、发薪日、工作日。 */
import { getLang, t } from '@/i18n';
import { fmtWeekdayShort } from '@/lib/date';
import { cn } from '@/lib/utils';
import { MAX_PAY, payConfig } from '@/lib/pay';
import { useData } from '@/store/data';
import { useWidgetConfig } from '../useWidgetConfig';
import type { PanelProps } from '../registry';

export default function OffWorkPanel({ id }: PanelProps) {
  const [pay, setPay] = useWidgetConfig(payConfig, id);
  const cfg = useData((s) => s.offWork);
  const set = useData((s) => s.setOffWork);
  // 2023-01-01 是周日：new Date(2023, 0, 1 + d) 的 getDay() 正好是 d
  const dayName = (d: number) => fmtWeekdayShort(new Date(2023, 0, 1 + d));
  const order = [1, 2, 3, 4, 5, 6, 0];

  const field =
    'h-10 rounded-[10px] bg-field px-3 text-[14px] tabular-nums outline-none focus:ring-2 focus:ring-accent/40';
  return (
    <div className="flex flex-col gap-4 px-6 pb-6">
      <div className="grid grid-cols-3 gap-3">
        <label className="flex flex-col gap-1.5 text-[12.5px] text-muted">
          {t('offwork.start')}
          <input
            type="time"
            className={field}
            value={cfg.start}
            onChange={(e) => e.target.value && set({ start: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[12.5px] text-muted">
          {t('offwork.end')}
          <input
            type="time"
            className={field}
            value={cfg.end}
            onChange={(e) => e.target.value && set({ end: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[12.5px] text-muted">
          {t('offwork.paydayField')}
          <input
            type="number"
            min={1}
            max={31}
            className={field}
            value={cfg.payday}
            onChange={(e) => {
              const n = Math.round(Number(e.target.value));
              if (n >= 1 && n <= 31) set({ payday: n });
            }}
          />
        </label>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[12.5px] text-muted">{t('offwork.workdays')}</span>
        <div className="flex gap-1.5">
          {order.map((d) => {
            const on = cfg.workdays.includes(d);
            return (
              <button
                key={d}
                aria-pressed={on}
                onClick={() =>
                  set({
                    workdays: on
                      ? cfg.workdays.filter((x) => x !== d)
                      : [...cfg.workdays, d].sort(),
                  })
                }
                className={cn(
                  'h-9 flex-1 rounded-[10px] text-[13px] font-medium transition-colors',
                  on ? 'bg-accent text-white' : 'bg-field text-muted hover:text-fg',
                )}
              >
                {dayName(d)}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-[12px] text-faint">{t('offwork.hint')}</p>
      <div className="flex flex-col gap-1.5 border-t border-line pt-4">
        <div className="grid grid-cols-[1fr_88px] gap-3">
          <label className="flex flex-col gap-1.5 text-[12.5px] text-muted">
            {t('offwork.monthly')}
            <input
              type="number"
              min={0}
              max={MAX_PAY}
              step="any"
              inputMode="decimal"
              placeholder={t('offwork.monthlyPlaceholder')}
              className={field}
              value={pay.monthly || ''}
              onChange={(e) => {
                const monthly = Number(e.target.value);
                if (monthly >= 0 && monthly <= MAX_PAY)
                  setPay((prev) => ({
                    ...prev,
                    monthly,
                    symbol: prev.symbol || (getLang() === 'zh' ? '¥' : '$'),
                  }));
              }}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-[12.5px] text-muted">
            {t('offwork.symbol')}
            <input
              maxLength={3}
              className={field}
              value={pay.symbol}
              onChange={(e) => setPay((prev) => ({ ...prev, symbol: e.target.value }))}
            />
          </label>
        </div>
        <p className="text-[12px] text-faint">{t('offwork.payHint')}</p>
      </div>
    </div>
  );
}
