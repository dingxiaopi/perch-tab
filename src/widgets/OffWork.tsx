/** 下班倒计时：距下班还有多久、今天的工作进度、距周末和发薪日。 */
import { t } from '@/i18n';
import { useNow } from '@/lib/hooks';
import { fmtDuration, workStatus } from '@/lib/offwork';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';

export default function OffWork({ cols }: WidgetProps) {
  const cfg = useData((s) => s.offWork);
  const now = useNow(1000);
  const s = workStatus(cfg, now);
  const wide = cols >= 4;
  const counting = s.phase === 'before' || s.phase === 'working';

  return (
    <WidgetShell className={cn('flex p-4', wide ? 'items-center gap-5' : 'flex-col')}>
      <div className={cn('flex flex-col', wide ? 'w-[52%] shrink-0' : 'flex-1')}>
        <span className="text-[12px] font-medium text-[var(--w-muted)]">
          {counting ? t('offwork.until') : t(s.phase === 'after' ? 'offwork.done' : 'offwork.rest')}
        </span>
        <span
          className={cn(
            'mt-auto font-display font-semibold leading-none tracking-tight tabular-nums',
            counting ? 'text-[32px]' : 'text-[26px]',
          )}
        >
          {counting ? fmtDuration(s.remaining) : s.phase === 'after' ? '🎉' : '☕️'}
        </span>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--w-field)]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#34c759] to-[#30d158] transition-[width] duration-1000"
            style={{ width: `${Math.round(s.progress * 100)}%` }}
          />
        </div>
        <span className="mt-1 text-[10.5px] text-[var(--w-faint)] tabular-nums">
          {cfg.start} – {cfg.end}
        </span>
      </div>
      <div
        className={cn(
          'flex text-[12px]',
          wide
            ? 'flex-1 flex-col gap-3 border-l border-[var(--w-line)] pl-5'
            : 'mt-2 justify-between gap-2 text-[11px]',
        )}
      >
        {/* 窄布局空间小，用短标签 */}
        <Count label={t(wide ? 'offwork.weekend' : 'offwork.weekendShort')} n={s.toWeekend} />
        <Count label={t(wide ? 'offwork.payday' : 'offwork.paydayShort')} n={s.toPayday} />
      </div>
    </WidgetShell>
  );
}

function Count({ label, n }: { label: string; n: number }) {
  return (
    <div className="flex min-w-0 items-baseline gap-0.5">
      <span className="truncate text-[var(--w-muted)]">{label}</span>
      <span className="ml-auto text-[15px] font-semibold tabular-nums">{n}</span>
      <span className="text-[10.5px] text-[var(--w-muted)]">{t('countdown.days')}</span>
    </div>
  );
}
