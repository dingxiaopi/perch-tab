import { Trophy } from 'lucide-react';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useWidgetConfig } from '../useWidgetConfig';
import { snakeConfig } from './data';
import { t } from './messages';

const GLASS =
  'radial-gradient(ellipse at 90% 100%, #3fa35acc, transparent 72%), linear-gradient(150deg, #1c5a3af0, #0e2c22f5)';

export default function SnakeCard({ id, cols, preview }: WidgetProps) {
  const [saved] = useWidgetConfig(snakeConfig, id);
  const best = preview ? 36 : saved.best;
  const wide = cols >= 4;
  return (
    <WidgetShell glass={GLASS} className="p-3.5">
      <svg
        aria-hidden
        viewBox="0 0 154 154"
        className="pointer-events-none absolute bottom-0 right-0 h-full"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 130H76V96H114V58H134" stroke="#0b2a1c" strokeOpacity=".28" strokeWidth="21" />
        <path d="M22 127H76V93H114V55H134" stroke="#8be38f" strokeWidth="19" />
        <path
          d="M22 127H76V93H114V55H122"
          stroke="#5cc56d"
          strokeWidth="7"
          strokeDasharray="1 15"
        />
        <circle cx="133" cy="50.5" r="2.7" fill="#0d3020" />
        <circle cx="133" cy="59.5" r="2.7" fill="#0d3020" />
        <circle cx="36" cy="92" r="9" fill="#ff6b5e" />
        <path d="M36 83q1-6 6-7" stroke="#b9f0b0" strokeWidth="2.6" />
      </svg>
      <div className="relative">
        <div className={wide ? 'text-[19px] font-semibold' : 'text-[13px] font-semibold'}>
          {t('name')}
        </div>
        <div className="mt-0.5 flex items-center gap-1 text-[11.5px] tabular-nums text-[var(--w-muted)]">
          {best ? (
            <>
              <Trophy size={12} aria-hidden />
              {t('best')} {best}
            </>
          ) : (
            t('open')
          )}
        </div>
        {wide && (
          <p className="mt-2 line-clamp-3 max-w-[46%] text-[11.5px] text-[var(--w-muted)]">
            {t('desc')}
          </p>
        )}
      </div>
    </WidgetShell>
  );
}
