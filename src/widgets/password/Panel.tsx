import { Check, Copy, RefreshCw } from 'lucide-react';
import { Button, Slider, Switch } from '@/components/ui/controls';
import { cn } from '@/lib/utils';
import type { PanelProps } from '../define';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import { MAX, MIN, passwordConfig, renew, strength } from './data';
import { t } from './messages';
import { usePasswordValue } from './usePasswordValue';

const COLOR = { weak: 'bg-red-500', fair: 'bg-amber-500', strong: 'bg-emerald-500' };

export default function PasswordPanel({ id }: PanelProps) {
  const [config, set] = useWidgetConfig(passwordConfig, id);
  const value = usePasswordValue(config);
  const { copied, copy } = useCopy();
  const level = strength(config);
  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-6 pt-1">
      <div className="rounded-2xl bg-card p-4">
        <output
          aria-label={t('value')}
          className="block min-h-14 select-all content-center break-all text-center font-mono text-[18px] font-medium leading-7"
        >
          {value}
        </output>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-[12px] text-muted">
          <span className={cn('size-2 rounded-full', COLOR[level])} aria-hidden />
          {t(level)}
        </p>
      </div>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => renew(config)}>
          <RefreshCw size={14} aria-hidden />
          {t('again')}
        </Button>
        <Button
          data-autofocus
          variant="primary"
          className="flex-1"
          onClick={() => void copy(value)}
        >
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
          {t(copied ? 'copied' : 'copy')}
        </Button>
      </div>
      <div className="divide-y divide-line rounded-2xl bg-card px-4 text-[13.5px]">
        <div className="flex items-center gap-4 py-3">
          <span className="shrink-0">{t('length')}</span>
          <Slider
            label={t('length')}
            min={MIN}
            max={MAX}
            value={config.length}
            onChange={(length) => set({ ...config, length })}
          />
        </div>
        {(['upper', 'digits', 'symbols', 'easy'] as const).map((key) => (
          <div key={key} className="flex items-center justify-between gap-3 py-2.5">
            <span>{t(key)}</span>
            <Switch
              label={t(key)}
              checked={config[key]}
              onChange={(on) => set({ ...config, [key]: on })}
            />
          </div>
        ))}
      </div>
      <p className="text-[11.5px] leading-relaxed text-muted">{t('hint')}</p>
    </div>
  );
}
