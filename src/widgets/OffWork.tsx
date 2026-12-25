/** 下班倒计时：距下班还有多久、今天的工作进度、距周末和发薪日。 */
import { getLang, locale, t } from '@/i18n';
import { useNow } from '@/lib/hooks';
import { fmtDuration, workStatus } from '@/lib/offwork';
import { earnedToday, payConfig } from '@/lib/pay';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { useWidgetConfig } from './useWidgetConfig';

export default function OffWork({ id, cols, preview }: WidgetProps) {
  const [pay, setPay] = useWidgetConfig(payConfig, id);
  const cfg = useData((s) => s.offWork);
  const now = useNow(1000);
  const s = workStatus(cfg, now);
  const wide = cols >= 4;
  const counting = s.phase === 'before' || s.phase === 'working';
  const showPay = !preview && pay.monthly > 0 && s.phase !== 'rest';

  return (
    <WidgetShell
      className={cn(
        'paper-card offwork-card flex p-3.5',
        wide ? 'items-center gap-3' : 'flex-col justify-between',
      )}
    >
      <div className={cn('flex flex-col', wide && 'w-[43%] shrink-0')}>
        <span
          className={cn(
            'font-semibold',
            counting
              ? 'text-[12px]'
              : wide
                ? 'text-[21px]'
                : 'max-w-[72px] text-[16px] leading-tight',
          )}
        >
          {counting ? t('offwork.until') : t(s.phase === 'after' ? 'offwork.done' : 'offwork.rest')}
        </span>
        {counting && (
          <span className="mt-1 font-display text-[28px] font-bold leading-tight tracking-[-0.04em] tabular-nums">
            {fmtDuration(s.remaining)}
          </span>
        )}
        <div
          className={cn(
            'mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--w-field)]',
            ((!counting && !wide) || s.phase === 'rest') && 'hidden',
          )}
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-[#f9a331] to-[#e85d32] transition-[width] duration-1000"
            style={{ width: `${Math.round(s.progress * 100)}%` }}
          />
        </div>
        <span
          className={cn(
            'text-[11px] text-[var(--w-muted)] tabular-nums',
            !wide && !counting ? 'absolute bottom-[47px] left-3.5' : 'mt-1',
          )}
        >
          {showPay ? (
            <button
              data-no-drag
              title={t(pay.hidden ? 'offwork.showPay' : 'offwork.hidePay')}
              aria-label={t(pay.hidden ? 'offwork.showPay' : 'offwork.hidePay')}
              onClick={() => setPay((prev) => ({ ...prev, hidden: !prev.hidden }))}
              className="max-w-full truncate rounded-md hover:text-[var(--w-fg)]"
            >
              {t('offwork.earned')}{' '}
              <strong className="font-semibold text-[var(--w-fg)]">
                {pay.symbol}
                {pay.hidden
                  ? '••••'
                  : earnedToday(pay.monthly, cfg, s.progress, now).toLocaleString(locale(), {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
              </strong>
            </button>
          ) : (
            `${cfg.start} – ${cfg.end}`
          )}
        </span>
      </div>
      {(wide || !counting) && <PerchedBird resting={!counting} wide={wide} />}
      <div
        className={cn(
          'flex',
          wide ? 'flex-1 flex-col gap-3' : 'justify-between border-t border-[var(--w-line)] pt-1.5',
        )}
      >
        <Count
          wide={wide}
          label={t(wide ? 'offwork.weekend' : 'offwork.weekendShort')}
          n={s.toWeekend}
        />
        <Count
          wide={wide}
          label={t(wide ? 'offwork.payday' : 'offwork.paydayShort')}
          n={s.toPayday}
        />
      </div>
    </WidgetShell>
  );
}

function Count({ label, n, wide }: { label: string; n: number; wide: boolean }) {
  const compact = !wide && getLang() === 'en';
  return (
    <div
      className={cn(
        'flex items-baseline whitespace-nowrap',
        compact ? 'text-[10px]' : 'text-[11px]',
        wide && 'flex-col',
      )}
    >
      <span className="text-[var(--w-muted)]">{label}</span>
      <span
        className={cn(
          'font-bold tabular-nums',
          wide ? 'text-[18px]' : compact ? 'ml-0.5 text-[12px]' : 'ml-1 text-[14px]',
        )}
      >
        {n}
        <span className="ml-0.5 text-[10px] font-medium">
          {t(compact ? 'countdown.daysShort' : n === 1 ? 'countdown.day' : 'countdown.days')}
        </span>
      </span>
    </div>
  );
}

// 栖点的小鸟，收工后合眼歇一会儿。
function PerchedBird({ resting, wide }: { resting: boolean; wide: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 108"
      className={cn(
        'pointer-events-none',
        wide ? 'order-last w-[84px]' : 'absolute right-1 top-2 w-[73px]',
      )}
    >
      <path d="M5 87Q38 77 94 84L94 88Q42 82 5 90Z" fill="#975339" />
      <path d="M81 83Q72 74 76 65Q87 69 81 83M81 83Q85 69 96 70Q92 81 81 83" fill="#48977c" />
      <path
        d="M42 75v8m11-8v8"
        fill="none"
        stroke="#7a412d"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M31 51 5 83l22-6-9 9 28-13Z" fill="#283d5c" />
      <path d="M16 70Q17 12 52 15Q77 16 77 50Q81 88 36 78Q23 75 16 70" fill="#21314c" />
      <path d="M38 46Q42 31 66 35L77 42Q88 80 51 79Q32 73 38 46" fill="#fff6d8" />
      <path d="M38 45Q46 29 70 35L77 42Q77 58 61 59Q46 59 38 45" fill="#ffaf48" />
      <path d="M12 75Q21 34 46 42C67 49 46 75 12 75" fill="#496488" />
      <path
        d="M19 71q12-2 20-14m-11 14q13-3 19-12"
        fill="none"
        stroke="#8fa8c2"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="m72 37 15 4-14 6Z" fill="#e57329" />
      <circle cx="58" cy="46" r="4.5" fill="#ff7950" />
      {resting ? (
        <path
          d="M58 37q4 6 9 0"
          stroke="#142538"
          strokeLinecap="round"
          strokeWidth="2.7"
          fill="none"
        />
      ) : (
        <>
          <circle cx="63" cy="37" r="4.5" fill="#142538" />
          <circle cx="64" cy="35.5" r="1.5" fill="white" />
        </>
      )}
      <path
        d="M18 9v12M12 15h12M8 27v6m-3-3h6"
        stroke="#f6aa30"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
