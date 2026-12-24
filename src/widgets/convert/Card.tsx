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
      className="h-[18px] min-h-0 w-full min-w-0 truncate bg-transparent py-0 pl-0 text-[12px] text-[var(--w-muted)] outline-none focus-visible:underline [&>option]:text-black"
    >
      {unitsOf(config.type).map((x) => (
        <option key={x} value={x}>
          {t(x)}
        </option>
      ))}
    </select>
  );
  const result = n === null ? '—' : formatNumber(convert(n, config));
  // 位数多时缩小字号，尽量完整显示
  const digits = (text: string) =>
    wide
      ? text.length > 9
        ? 'text-[20px]'
        : text.length > 6
          ? 'text-[26px]'
          : 'text-[36px]'
      : text.length > 9
        ? 'text-[16px]'
        : 'text-[23px]';
  const box = cn(
    'flex min-h-0 min-w-0 flex-1 flex-col justify-center rounded-[14px]',
    wide ? 'gap-1.5 px-4' : 'px-3',
  );
  const number = cn(
    'block w-full min-w-0 font-display font-semibold',
    wide ? 'h-11 leading-[44px]' : 'h-[30px] leading-[30px]',
  );
  return (
    <WidgetShell glass={GLASS} className={cn('flex gap-1.5 p-2.5', !wide && 'flex-col')}>
      <div className={cn(box, 'bg-[var(--w-field)] ring-[var(--w-muted)] focus-within:ring-1')}>
        <input
          data-no-drag
          inputMode="decimal"
          value={value}
          readOnly={preview}
          onChange={(e) => useValue.setState({ value: e.target.value })}
          onFocus={(e) => e.target.select()}
          maxLength={20}
          aria-label={t('value')}
          className={cn(number, digits(value), 'bg-transparent tabular-nums outline-none')}
        />
        {unit('from')}
      </div>
      <button
        data-no-drag
        aria-label={t('swap')}
        title={t('swap')}
        onClick={() => !preview && set({ ...config, from: config.to, to: config.from })}
        className={cn(
          // 压在两格交界处
          'absolute z-10 grid -translate-1/2 place-items-center rounded-full bg-white text-[#0f5a55] shadow-[0_4px_12px_-3px_rgb(0_0_0/0.5)] transition active:scale-90',
          wide ? 'left-1/2 top-1/2 size-8 rotate-90' : 'left-[66%] top-1/2 size-6',
        )}
      >
        <ArrowUpDown size={wide ? 15 : 12} strokeWidth={2.4} aria-hidden />
      </button>
      <div className={cn(box, 'border border-[var(--w-line)]', wide && 'pl-6')}>
        <output
          aria-label={t('result')}
          className={cn(number, digits(result), 'truncate tabular-nums')}
        >
          {result}
        </output>
        {unit('to')}
      </div>
    </WidgetShell>
  );
}
