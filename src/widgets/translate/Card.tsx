import { ArrowRight, ArrowRightLeft, Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import { langName, translate, translateConfig, useTranslation } from './data';
import { LangSelect } from './LangSelect';
import { t } from './messages';
import { SourceInput } from './SourceInput';
import { statusText } from './status';

const GLASS =
  'radial-gradient(ellipse at 0% 0%, #6aa8ffb0, transparent 60%), radial-gradient(ellipse at 100% 100%, #7a5cf0a0, transparent 60%), linear-gradient(135deg, #2f62c8f0, #3543a0f2)';
const SELECT =
  'h-[24px] min-w-0 flex-1 truncate rounded-full bg-[var(--w-field)] px-2.5 py-0 text-[11.5px] font-medium outline-none hover:bg-[var(--w-line)] [&>option]:text-black';

export default function TranslateCard({ id, cols, preview }: WidgetProps) {
  const [config, set] = useWidgetConfig(translateConfig, id);
  const live = useTranslation();
  const { copied, copy } = useCopy();
  const state = preview
    ? { text: t('sample'), result: t('sampleResult'), status: 'idle' as const, target: undefined }
    : live;
  const wide = cols >= 4;
  const ready = !!state.text.trim();
  const busy = state.status === 'working';
  const change = (next: typeof config) => {
    set(next);
    if (!preview && ready) void translate(next);
  };
  const pane = 'relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-[14px]';
  const message = statusText(state) || t('result');
  return (
    <WidgetShell glass={GLASS} className="flex flex-col gap-2 p-2.5">
      {wide && (
        <div className="flex shrink-0 items-center gap-1.5">
          <LangSelect
            side="from"
            config={config}
            onChange={change}
            disabled={preview}
            className={SELECT}
          />
          <button
            data-no-drag
            aria-label={t('swap')}
            title={t('swap')}
            disabled={config.from === 'auto'}
            onClick={() =>
              !preview && config.from !== 'auto' && change({ from: config.to, to: config.from })
            }
            className="grid size-6 shrink-0 place-items-center rounded-full text-[var(--w-muted)] enabled:hover:bg-[var(--w-field)] enabled:hover:text-[var(--w-fg)] disabled:opacity-60"
          >
            {config.from === 'auto' ? <ArrowRight size={13} /> : <ArrowRightLeft size={13} />}
          </button>
          <LangSelect
            side="to"
            config={config}
            onChange={change}
            disabled={preview}
            className={SELECT}
          />
        </div>
      )}
      <div className={cn('flex min-h-0 flex-1 gap-2', !wide && 'flex-col gap-1.5')}>
        <div className={cn(pane, 'bg-[var(--w-field)] focus-within:ring-1 ring-[var(--w-muted)]')}>
          <SourceInput
            config={config}
            label={t('input')}
            sample={preview ? state.text : undefined}
            className="scroll-none size-full resize-none bg-transparent px-3 py-2 pb-7 text-[13px] leading-[18px] outline-none placeholder:text-[var(--w-muted)]"
          />
          {(ready || busy) && (
            <button
              data-no-drag
              aria-label={t('run')}
              title={t('run')}
              disabled={busy}
              onClick={() => !preview && void translate(config)}
              className="absolute bottom-1.5 right-1.5 grid size-[22px] place-items-center rounded-full bg-white text-[#2f62c8] shadow-sm transition hover:scale-105 disabled:animate-pulse"
            >
              <ArrowRight size={13} strokeWidth={2.5} aria-hidden />
            </button>
          )}
        </div>
        <div className={cn(pane, 'border border-[var(--w-line)]')}>
          <p
            role="status"
            aria-label={t('result')}
            className={cn(
              'scroll-none size-full overflow-y-auto whitespace-pre-wrap break-words px-3 py-2 leading-[18px]',
              state.result ? 'pb-7 text-[13px] font-medium' : 'text-[12px] text-[var(--w-muted)]',
            )}
          >
            {state.result || message}
          </p>
          {state.result && (
            <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex items-center justify-end gap-1">
              {state.target && state.target !== config.to && (
                <span className="mr-auto truncate rounded-full px-1.5 text-[10.5px] text-[var(--w-muted)]">
                  {t('into', { lang: langName(state.target) })}
                </span>
              )}
              <button
                data-no-drag
                aria-label={t('copy')}
                title={t('copy')}
                onClick={() => !preview && void copy(state.result)}
                className="pointer-events-auto grid size-[22px] place-items-center rounded-full bg-[var(--w-field)] hover:bg-[var(--w-line)]"
              >
                {copied ? <Check size={12} strokeWidth={3} /> : <Copy size={11} />}
              </button>
            </div>
          )}
        </div>
      </div>
    </WidgetShell>
  );
}
