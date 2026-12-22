import { ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useWidgetConfig } from '../useWidgetConfig';
import {
  convert,
  convertConfig,
  formatNumber,
  readNumber,
  unitsOf,
  useValue,
  type Unit,
} from './data';
import { t } from './messages';

const GLASS =
  'radial-gradient(ellipse at 100% 0%, #26a596a8, transparent 65%), linear-gradient(150deg, #124a49f0, #0b2226f4)';

export default function ConvertCard({ id, cols, preview }: WidgetProps) {
  const [config, set] = useWidgetConfig(convertConfig, id);
  const live = useValue((s) => s.value);
  const value = preview ? '1' : live;
  const n = readNumber(value);
  const wide = cols >= 4;
  const unit = (side: 'from' | 'to') => (
    <select
      data-no-drag
      aria-label={t(side)}
      value={config[side]}
      disabled={preview}
      onChange={(e) => set({ ...config, [side]: e.target.value as Unit })}
      className="h-[18px] min-h-0 w-full min-w-0 truncate bg-transparent py-0 pl-0 text-[11.5px] text-[var(--w-muted)] outline-none focus-visible:underline [&>option]:text-black"
    >
      {unitsOf(config.type).map((x) => (
        <option key={x} value={x}>
          {t(x)}
        </option>
      ))}
    </select>
  );
  const box = 'flex min-h-0 min-w-0 flex-1 flex-col justify-center rounded-[12px] px-2.5 py-1';
  return (
    <WidgetShell
      glass={GLASS}
      className={cn('flex p-2.5', wide ? 'items-center gap-2 px-4' : 'flex-col gap-1')}
    >
      <div className={cn(box, 'bg-[var(--w-field)]', wide && 'h-[84px]')}>
        <input
          data-no-drag
          inputMode="decimal"
          value={value}
          readOnly={preview}
          onChange={(e) => useValue.setState({ value: e.target.value })}
          onFocus={(e) => e.target.select()}
          maxLength={20}
          aria-label={t('value')}
          className="h-[26px] w-full min-w-0 bg-transparent text-[19px] font-semibold tabular-nums outline-none"
        />
        {unit('from')}
      </div>
      <button
        data-no-drag
        aria-label={t('swap')}
        title={t('swap')}
        onClick={() => !preview && set({ ...config, from: config.to, to: config.from })}
        className={cn(
          'grid shrink-0 place-items-center self-center rounded-full text-[var(--w-muted)] hover:bg-[var(--w-field)] hover:text-[var(--w-fg)]',
          wide ? 'size-8 rotate-90' : 'size-5',
        )}
      >
        <ArrowUpDown size={wide ? 16 : 12} aria-hidden />
      </button>
      <div className={cn(box, wide && 'h-[84px]')}>
        <output
          aria-label={t('result')}
          className="block truncate text-[19px] font-semibold leading-[26px] tabular-nums"
        >
          {n === null ? '—' : formatNumber(convert(n, config))}
        </output>
        {unit('to')}
      </div>
    </WidgetShell>
  );
}
