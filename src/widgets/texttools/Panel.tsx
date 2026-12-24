import { Check, Copy, CornerLeftUp, X } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/controls';
import { cn } from '@/lib/utils';
import type { PanelProps } from '../define';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import { MAX_TEXT, setText, textConfig, useText } from './data';
import { t } from './messages';
import { OPS } from './transform';
import { errorText, useResult } from './useResult';

export default function TextPanel({ id }: PanelProps) {
  const [{ op }, set] = useWidgetConfig(textConfig, id);
  const text = useText((s) => s.text);
  const result = useResult(op, text);
  const { copied, copy } = useCopy();
  const output = result && 'text' in result ? result.text : undefined;
  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-3 overflow-y-auto px-6 pb-6 pt-1">
      <div role="group" aria-label={t('tool')} className="flex flex-wrap gap-1.5">
        {OPS.map((x) => (
          <button
            key={x}
            aria-pressed={x === op}
            onClick={() => set({ op: x })}
            className={cn(
              'h-8 rounded-full px-3 text-[12.5px]',
              x === op ? 'bg-accent text-white' : 'bg-field hover:bg-hover',
            )}
          >
            {t(x)}
          </button>
        ))}
      </div>
      <div className="relative">
        <textarea
          data-autofocus
          rows={op === 'time' ? 1 : 6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_TEXT}
          spellCheck={false}
          placeholder={t(op === 'time' ? 'inputTime' : 'input')}
          aria-label={t('input')}
          className="scroll-thin block w-full resize-y break-all rounded-2xl bg-card p-3.5 pr-10 font-mono text-[13px] leading-relaxed outline-none placeholder:font-sans placeholder:text-faint focus:ring-2 focus:ring-accent/40"
        />
        {text && (
          <span className="absolute right-1.5 top-1.5">
            <IconButton label={t('clear')} onClick={() => setText('')}>
              <X size={15} />
            </IconButton>
          </span>
        )}
      </div>
      {result && 'rows' in result ? (
        <ul aria-label={t('result')} className="divide-y divide-line rounded-2xl bg-card px-1">
          {result.rows.map(({ key, value }) => (
            <li key={key} className="py-1">
              <button
                aria-label={t('copyRow', { name: t(key) })}
                onClick={() => void copy(value, key)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] hover:bg-hover"
              >
                <span className="text-muted">{t(key)}</span>
                <span className="ml-auto truncate font-medium tabular-nums">{value}</span>
                {copied === key ? (
                  <Check size={14} className="shrink-0 text-accent" aria-hidden />
                ) : (
                  <Copy size={13} className="shrink-0 text-faint" aria-hidden />
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <textarea
            readOnly
            rows={8}
            value={output ?? ''}
            placeholder={result && 'error' in result ? errorText(result) : t('result')}
            aria-label={t('result')}
            className={cn(
              'scroll-thin block w-full resize-y break-all rounded-2xl bg-accent-soft p-3.5 font-mono text-[13px] leading-relaxed outline-none placeholder:font-sans focus-visible:ring-2 focus-visible:ring-accent/40',
              result && 'error' in result ? 'placeholder:text-red-500' : 'placeholder:text-muted',
            )}
          />
          {result && 'error' in result && (
            <span role="alert" className="sr-only">
              {errorText(result)}
            </span>
          )}
          <div className="flex justify-end gap-2">
            <Button disabled={!output} onClick={() => setText(output!.slice(0, MAX_TEXT))}>
              <CornerLeftUp size={14} aria-hidden />
              {t('reuse')}
            </Button>
            <Button variant="primary" disabled={!output} onClick={() => void copy(output!)}>
              {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
              {t(copied ? 'copied' : 'copy')}
            </Button>
          </div>
        </>
      )}
      <p className="text-[11.5px] leading-relaxed text-muted">{t('hint')}</p>
    </div>
  );
}
