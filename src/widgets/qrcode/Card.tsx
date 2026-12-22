import { useMemo } from 'react';
import { QrCode } from 'lucide-react';
import { hostOf } from '@/lib/url';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useWidgetConfig } from '../useWidgetConfig';
import { COLOR_NAMES, COLORS, MAX_TEXT, qrConfig, qrSvg, svgUrl } from './data';
import { t } from './messages';

/** 整张卡片就是一张码：底色与二维码相同，四周留白由卡片补足 */
export default function QrCard({ id, cols, preview }: WidgetProps) {
  const [config, set] = useWidgetConfig(qrConfig, id);
  const text = preview ? 'https://perchtab.com/' : config.text.trim();
  const { shape, color, center } = config;
  const svg = useMemo(
    () => (text ? qrSvg(text, { shape, color, center }) : undefined),
    [text, shape, color, center],
  );
  const [ink, , paper] = COLORS[color];
  const label = /^https?:\/\//i.test(text) ? hostOf(text) : text;
  const wide = cols >= 4;

  const code = svg ? (
    <span className="flex h-full min-h-0 flex-col items-center">
      <img
        src={svgUrl(svg)}
        alt={t('image', { text: text.slice(0, 100) })}
        draggable={false}
        className="-mb-1.5 aspect-square min-h-0 flex-1"
      />
      {!wide && (
        <span className="max-w-full shrink-0 truncate px-3 pb-2 text-[11px] font-medium leading-[14px] opacity-75">
          {label}
        </span>
      )}
    </span>
  ) : (
    <span className="flex size-full flex-col items-center justify-center gap-2 px-3 text-center text-[12px] opacity-70">
      <QrCode size={wide ? 40 : 34} strokeWidth={1.3} aria-hidden />
      {t(svg === null ? 'tooLong' : 'empty')}
    </span>
  );

  return (
    <WidgetShell
      plain
      className={cn('flex', !wide && 'justify-center')}
      style={{ background: paper, color: ink }}
    >
      {wide && (
        <div className="flex min-w-0 flex-1 flex-col gap-2 py-3 pl-3.5 pr-0.5">
          <span className="flex items-center gap-1.5 text-[13px] font-semibold">
            <QrCode size={14} aria-hidden />
            {t('name')}
          </span>
          <textarea
            data-no-drag
            value={text && preview ? text : config.text}
            readOnly={preview}
            onChange={(e) => set({ ...config, text: e.target.value })}
            maxLength={MAX_TEXT}
            spellCheck={false}
            placeholder={t('input')}
            aria-label={t('input')}
            className="scroll-none min-h-0 flex-1 resize-none break-all rounded-[12px] bg-black/5 px-2.5 py-2 text-[12.5px] leading-[17px] outline-none placeholder:text-current placeholder:opacity-55 focus:ring-1 focus:ring-current"
          />
          <div role="group" aria-label={t('color')} className="flex shrink-0 gap-2">
            {COLOR_NAMES.map((x) => (
              <button
                key={x}
                data-no-drag
                aria-label={t(x)}
                aria-pressed={x === color}
                title={t(x)}
                onClick={() => !preview && set({ ...config, color: x })}
                className={cn(
                  'size-4 rounded-full transition hover:scale-110',
                  x === color && 'ring-[1.5px] ring-current ring-offset-2',
                )}
                style={{ background: `linear-gradient(135deg, ${COLORS[x][0]}, ${COLORS[x][1]})` }}
              />
            ))}
          </div>
        </div>
      )}
      <div className={cn('h-full shrink-0', wide ? 'aspect-square' : 'w-full')}>{code}</div>
    </WidgetShell>
  );
}
