import { Check, Copy, KeyRound, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import { passwordConfig, renew, strength } from './data';
import { t } from './messages';
import { usePasswordValue } from './usePasswordValue';

const GLASS =
  'radial-gradient(ellipse at 100% 100%, #8a5bd8a8, transparent 65%), linear-gradient(150deg, #3a2765f0, #1a1230f4)';

export default function PasswordCard({ id, cols, preview }: WidgetProps) {
  const [config] = useWidgetConfig(passwordConfig, id);
  const live = usePasswordValue(config, !preview);
  const value = preview ? 'k7Rm-t4Wq?x9Pd2v' : live;
  const { copied, copy } = useCopy();
  const level = ['weak', 'fair', 'strong'].indexOf(strength(config)) + 1;
  const wide = cols >= 4;
  return (
    <WidgetShell glass={GLASS} className="flex flex-col gap-2 p-3">
      <div className="flex shrink-0 items-center gap-1.5 text-[13px] font-semibold">
        <KeyRound size={14} className="shrink-0 text-[#d2b3ff]" aria-hidden />
        <span className="truncate">{t('name')}</span>
        <span
          role="img"
          aria-label={t(strength(config))}
          title={t(strength(config))}
          className="ml-auto flex shrink-0 gap-[3px]"
        >
          {[1, 2, 3].map((x) => (
            <i
              key={x}
              className="h-[5px] w-3 rounded-full bg-[var(--w-line)]"
              style={
                x <= level
                  ? { background: ['#ff7a6e', '#ffc46b', '#5fdca4'][level - 1] }
                  : undefined
              }
            />
          ))}
        </span>
      </div>
      <output
        aria-label={t('value')}
        className={cn(
          'line-clamp-3 min-h-0 flex-1 content-center text-balance break-all text-center font-mono font-medium',
          wide
            ? value.length > 20
              ? 'text-[16px] leading-6'
              : 'text-[23px] leading-8'
            : value.length > 20
              ? 'text-[12px] leading-[17px]'
              : 'text-[17px] leading-6',
        )}
      >
        {/* 数字和符号用不同颜色，抄写时不容易看错 */}
        {(value.match(/[a-z]+|\d+|[^a-z\d]+/gi) ?? []).map((part, i) => (
          <span
            key={i}
            className={
              /\d/.test(part)
                ? 'text-[color-mix(in_srgb,#f59300_72%,var(--w-fg))]'
                : /[a-z]/i.test(part)
                  ? ''
                  : 'text-[color-mix(in_srgb,#f0389b_62%,var(--w-fg))]'
            }
          >
            {part}
          </span>
        ))}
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
