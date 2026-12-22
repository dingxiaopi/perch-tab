import { Timer } from 'lucide-react';
import { Button } from '@/components/ui/controls';
import { FocusHistory } from '@/components/ui/FocusHistory';
import { parseYmd, ymd } from '@/lib/date';
import { focusStreaks, focusTotals, formatMinutes } from '@/lib/focusStats';
import { useNow } from '@/lib/hooks';
import { useUI } from '@/store/ui';
import type { PanelProps } from '../define';
import { useFocusLog } from './data';
import { t } from './messages';

export default function FocusPanel({ id }: PanelProps) {
  const today = parseYmd(ymd(useNow(60_000)));
  const log = useFocusLog(today);
  const { current, best } = focusStreaks(log, today);
  const { active, minutes } = focusTotals(log, today);
  const days = (n: number) => t('days', { n });
  return (
    <div className="scroll-thin min-h-0 overflow-y-auto overscroll-contain px-6 pb-6 pt-1">
      <dl className="grid grid-cols-4 gap-2 max-sm:grid-cols-2">
        {[
          [t('streak'), days(current)],
          [t('best'), days(best)],
          [t('active'), days(active)],
          [t('total'), formatMinutes(minutes)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-card px-3 py-2.5">
            <dt className="truncate text-[11.5px] text-muted">{label}</dt>
            <dd className="mt-0.5 truncate text-[16px] font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {!minutes && <p className="mt-4 text-center text-[13px] text-muted">{t('empty')}</p>}
      <FocusHistory />
      <div className="mt-4 flex items-center gap-3">
        <p className="flex-1 text-[11.5px] leading-relaxed text-muted">{t('hint')}</p>
        <Button
          className="shrink-0"
          onClick={() => useUI.getState().openModal({ type: 'widget', kind: 'pomodoro', id })}
        >
          <Timer size={14} aria-hidden />
          {t('start')}
        </Button>
      </div>
    </div>
  );
}
