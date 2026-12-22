import { useMemo } from 'react';
import { Check, Copy, Download, QrCode } from 'lucide-react';
import { Button, Segmented, TextInput } from '@/components/ui/controls';
import { cn } from '@/lib/utils';
import type { PanelProps } from '../define';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import {
  COLOR_NAMES,
  COLORS,
  cutCenter,
  MAX_TEXT,
  qrConfig,
  qrPng,
  qrSvg,
  SHAPES,
  svgUrl,
  type QrConfig,
} from './data';
import { t } from './messages';

async function download(svg: string) {
  const url = URL.createObjectURL(await qrPng(svg));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'qrcode.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function QrPanel({ id }: PanelProps) {
  const [config, set] = useWidgetConfig(qrConfig, id);
  const { shape, color, center } = config;
  const text = config.text.trim();
  const svg = useMemo(
    () => (text ? qrSvg(text, { shape, color, center }) : undefined),
    [text, shape, color, center],
  );
  const { copied, copy } = useCopy();
  const change = (next: Partial<QrConfig>) => set((c) => ({ ...c, ...next }));
  return (
    <div className="scroll-thin flex min-h-0 gap-5 overflow-y-auto px-6 pb-6 pt-1 max-sm:flex-col">
      <div className="flex shrink-0 flex-col items-center gap-3 sm:w-[248px]">
        <div
          className="grid aspect-square w-[248px] place-items-center overflow-hidden rounded-3xl shadow-[0_8px_24px_-12px_rgb(0_0_0/0.3)]"
          style={{ background: COLORS[color][2], color: COLORS[color][0] }}
        >
          {svg ? (
            <img
              src={svgUrl(svg)}
              alt={t('image', { text: text.slice(0, 100) })}
              className="size-full"
            />
          ) : (
            <span
              role="status"
              className="flex flex-col items-center gap-2 px-6 text-center text-[13px] opacity-70"
            >
              <QrCode size={40} strokeWidth={1.3} aria-hidden />
              {t(svg === null ? 'tooLong' : 'empty')}
            </span>
          )}
        </div>
        <div className="flex w-full gap-2">
          <Button
            className="flex-1 px-2"
            disabled={!svg}
            onClick={() => void copy(new ClipboardItem({ 'image/png': qrPng(svg!) }))}
          >
            {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
            {t(copied ? 'copied' : 'copy')}
          </Button>
          <Button
            variant="primary"
            className="flex-1 px-2"
            disabled={!svg}
            onClick={() => void download(svg!)}
          >
            <Download size={14} aria-hidden />
            {t('download')}
          </Button>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4 text-[13px]">
        <textarea
          data-autofocus
          rows={3}
          value={config.text}
          onChange={(e) => change({ text: e.target.value })}
          maxLength={MAX_TEXT}
          spellCheck={false}
          placeholder={t('input')}
          aria-label={t('input')}
          className="scroll-thin resize-none break-all rounded-2xl bg-card p-3 text-[14px] outline-none placeholder:text-faint focus:ring-2 focus:ring-accent/40"
        />
        <div>
          <p className="mb-1.5 text-muted">{t('shape')}</p>
          <Segmented
            className="w-full"
            value={shape}
            onChange={(x) => change({ shape: x })}
            options={SHAPES.map((x) => ({ value: x, label: t(x) }))}
          />
        </div>
        <div>
          <p className="mb-2 text-muted">{t('color')}</p>
          <div role="group" aria-label={t('color')} className="flex gap-3 px-1">
            {COLOR_NAMES.map((x) => (
              <button
                key={x}
                aria-label={t(x)}
                aria-pressed={x === color}
                title={t(x)}
                onClick={() => change({ color: x })}
                className={cn(
                  'size-7 rounded-full transition hover:scale-110',
                  x === color &&
                    'ring-2 ring-accent ring-offset-2 ring-offset-[var(--panel-solid)]',
                )}
                style={{ background: `linear-gradient(135deg, ${COLORS[x][0]}, ${COLORS[x][1]})` }}
              />
            ))}
          </div>
        </div>
        <Center key={center} value={center} onChange={(x) => change({ center: x })} />
        <p className="mt-auto text-[11.5px] leading-relaxed text-muted">{t('hint')}</p>
      </div>
    </div>
  );
}

/** 中文输入法拼写途中不能截断，所以输完再生效 */
function Center({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-muted">{t('center')}</span>
      <TextInput
        defaultValue={value}
        maxLength={20}
        placeholder={t('centerHint')}
        onBlur={(e) => {
          const next = cutCenter(e.target.value);
          e.target.value = next;
          if (next !== value) onChange(next);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
        }}
      />
    </label>
  );
}
