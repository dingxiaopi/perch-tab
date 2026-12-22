import { Check, Copy, KeyRound, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import { passwordConfig, renew } from './data';
import { t } from './messages';
import { usePasswordValue } from './usePasswordValue';

const GLASS =
  'radial-gradient(ellipse at 100% 100%, #8a5bd8a8, transparent 65%), linear-gradient(150deg, #3a2765f0, #1a1230f4)';

export default function PasswordCard({ id, cols, preview }: WidgetProps) {
  const [config] = useWidgetConfig(passwordConfig, id);
  const live = usePasswordValue(config, !preview);
  const value = preview ? 'k7Rm-t4Wq?x9Pd2v' : live;
  const { copied, copy } = useCopy();
  return (
    <WidgetShell glass={GLASS} className="flex flex-col gap-2 p-3">
      <div className="flex shrink-0 items-center gap-1.5 text-[13px] font-semibold">
        <KeyRound size={14} className="shrink-0 text-[#d2b3ff]" aria-hidden />
        <span className="truncate">{t('name')}</span>
      </div>
      <output
        aria-label={t('value')}
        className={cn(
          'line-clamp-3 min-h-0 flex-1 content-center break-all text-center font-mono font-medium',
          cols >= 4 ? 'text-[17px] leading-6' : 'text-[13px] leading-[18px]',
        )}
      >
        {value}
      </output>
      <div className="flex shrink-0 gap-1.5">
        <button
          data-no-drag
          onClick={() => !preview && void copy(value)}
          aria-label={t('copy')}
          className="flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--w-field)] text-[12.5px] font-medium hover:bg-[var(--w-line)]"
        >
          {copied ? (
            <Check size={13} strokeWidth={3} aria-hidden />
          ) : (
            <Copy size={13} aria-hidden />
          )}
          <span className="truncate">{t(copied ? 'copied' : 'copy')}</span>
        </button>
        <button
          data-no-drag
          onClick={() => !preview && renew(config)}
          aria-label={t('again')}
          title={t('again')}
          className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--w-field)] hover:bg-[var(--w-line)]"
        >
          <RefreshCw size={13} aria-hidden />
        </button>
      </div>
    </WidgetShell>
  );
}
