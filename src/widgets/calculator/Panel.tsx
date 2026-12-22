import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/controls';
import { useCopy } from '../useCopy';
import { useCalculator, reuseResult } from './data';
import { Keypad } from './Keypad';
import { t } from './messages';

export default function CalculatorPanel() {
  const { expr, done, history } = useCalculator();
  const { copied, copy } = useCopy();
  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-3 overflow-y-auto px-6 pb-6 pt-1">
      <Keypad full large />
      <Button disabled={!done} onClick={() => void copy(expr)}>
        {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
        {t(copied ? 'copied' : 'copy')}
      </Button>
      {history.length > 0 && (
        <section aria-label={t('history')}>
          <h4 className="mb-1 text-[12px] text-muted">{t('history')}</h4>
          <ul>
            {history.map((x, i) => (
              <li key={history.length - i}>
                <button
                  aria-label={t('reuse', { n: x.result })}
                  onClick={() => reuseResult(x.result)}
                  className="flex w-full items-baseline justify-between gap-3 rounded-lg px-2 py-1.5 text-[13px] tabular-nums hover:bg-hover"
                >
                  <span className="truncate text-muted">{x.expr}</span>
                  <span className="shrink-0 font-medium">{x.result}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
