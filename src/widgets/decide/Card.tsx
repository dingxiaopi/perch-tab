import { Dices } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { t } from './messages';
import { useDecide } from './useDecide';

const GLASS =
  'radial-gradient(ellipse at 100% 0%, #f0975ab0, transparent 65%), linear-gradient(150deg, #6b2f3af0, #2c1424f4)';

export default function DecideCard({ id, cols, preview }: WidgetProps) {
  const { config, roll, rolling } = useDecide(id);
  const wide = cols >= 4;
  const ready = config.items.length >= 2;
  const shown = rolling ?? config.last;
  return (
    <WidgetShell glass={GLASS} className={cn('flex p-3.5', wide ? 'gap-4' : 'flex-col')}>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[12px] font-medium text-[var(--w-muted)]">
          {config.title || t('name')}
        </span>
        <span
          // 翻动时不逐个朗读，停下来再读结果
          aria-live={rolling === undefined ? 'polite' : 'off'}
          className={cn(
            'my-auto line-clamp-2 font-semibold leading-tight [overflow-wrap:anywhere]',
            shown ? (wide ? 'text-[24px]' : 'text-[20px]') : 'text-[14px]',
            rolling !== undefined && 'opacity-60',
          )}
        >
          {ready ? (shown ?? t('ready')) : t('few')}
        </span>
        <button
          data-no-drag
          disabled={!ready || rolling !== undefined}
          onClick={preview ? undefined : roll}
          className={cn(
            'flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--w-field)] text-[12.5px] font-medium transition-colors hover:bg-[var(--w-line)] disabled:opacity-60',
            wide && 'w-[132px]',
          )}
        >
          <Dices size={15} aria-hidden />
          {t(rolling !== undefined ? 'choosing' : shown ? 'again' : 'pick')}
        </button>
      </div>
      {wide && (
        <ul
          data-scroll
          className="scroll-none flex w-[46%] shrink-0 flex-wrap content-start gap-1 overflow-y-auto overscroll-contain"
        >
          {config.items.map((x) => (
            <li
              key={x}
              className={cn(
                'max-w-full truncate rounded-full px-2 py-0.5 text-[11.5px]',
                x === shown
                  ? 'bg-[var(--w-line)] font-semibold'
                  : 'bg-[var(--w-soft)] text-[var(--w-muted)]',
              )}
            >
              {x}
            </li>
          ))}
        </ul>
      )}
    </WidgetShell>
  );
}
