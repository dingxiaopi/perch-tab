import { Check, Copy } from 'lucide-react';
import { TextInput } from '@/components/ui/controls';
import { cn } from '@/lib/utils';
import type { PanelProps } from '../define';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import {
  convert,
  convertConfig,
  formatNumber,
  pairFor,
  readNumber,
  TYPES,
  unitsOf,
  useValue,
  type Unit,
} from './data';
import { t } from './messages';

export default function ConvertPanel({ id }: PanelProps) {
  const [config, set] = useWidgetConfig(convertConfig, id);
  const value = useValue((s) => s.value);
  const n = readNumber(value);
  const { copied, copy } = useCopy();
  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-6 pt-1">
      <div role="group" aria-label={t('type')} className="flex flex-wrap gap-1.5">
        {TYPES.map((type) => (
          <button
            key={type}
            aria-pressed={type === config.type}
            onClick={() => type !== config.type && set(pairFor(type))}
            className={cn(
              'h-8 rounded-full px-3.5 text-[13px]',
              type === config.type ? 'bg-accent text-white' : 'bg-field hover:bg-hover',
            )}
          >
            {t(type)}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <TextInput
          data-autofocus
          className="min-w-0 flex-1"
          inputMode="decimal"
          value={value}
          onChange={(e) => useValue.setState({ value: e.target.value })}
          maxLength={20}
          aria-label={t('value')}
        />
        <select
          aria-label={t('from')}
          value={config.from}
          onChange={(e) => set({ ...config, from: e.target.value as Unit })}
          className="h-10 rounded-[11px] bg-field px-3 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          {unitsOf(config.type).map((x) => (
            <option key={x} value={x}>
              {t(x)}
            </option>
          ))}
        </select>
      </div>
      <ul className="grid grid-cols-2 gap-1.5 max-sm:grid-cols-1">
        {unitsOf(config.type)
          .filter((x) => x !== config.from)
          .map((x) => {
            const text = n === null ? '—' : formatNumber(convert(n, { ...config, to: x }));
            return (
              <li key={x}>
                <button
                  disabled={n === null}
                  onClick={() => void copy(text.replaceAll(',', ''), x)}
                  className="flex w-full items-center gap-2 rounded-xl bg-card px-3 py-2 text-left text-[13.5px] hover:bg-hover"
                >
                  <span className="min-w-0 flex-1 truncate font-semibold tabular-nums">{text}</span>
                  <span className="shrink-0 text-[12px] text-muted">{t(x)}</span>
                  {copied === x ? (
                    <Check size={13} className="shrink-0 text-accent" aria-hidden />
                  ) : (
                    <Copy size={12} className="shrink-0 text-faint" aria-hidden />
                  )}
                </button>
              </li>
            );
          })}
      </ul>
    </div>
  );
}
