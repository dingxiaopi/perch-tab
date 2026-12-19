/** 自定义数据：显示用户指定的 JSON 地址里的一个数字、一段文字或一个列表。 */
import { Braces, RefreshCw } from 'lucide-react';
import { t } from '@/i18n';
import { formatValue, useCustomData, type CustomConfig, type CustomValue } from '@/lib/customData';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';

export default function Custom({ id, cols, rows, preview }: WidgetProps) {
  const config = useData((s) => s.customWidgets[id]);
  if (preview)
    return (
      <Face
        cols={cols}
        rows={rows}
        config={{ url: '', path: [], title: t('custom.sample'), unit: 'kWh' }}
        data={{ value: 12.8 }}
      />
    );
  if (!config)
    return (
      <WidgetShell className="custom-card flex flex-col items-center justify-center gap-2 p-4 text-center">
        <DotField />
        <Braces size={40} className="rounded-xl bg-[var(--w-field)] p-2" />
        <span className="text-[12.5px] text-[var(--w-muted)]">{t('custom.setup')}</span>
      </WidgetShell>
    );
  return <Live cols={cols} rows={rows} config={config} />;
}

function Live({ config, ...size }: { cols: number; rows: number; config: CustomConfig }) {
  const { data, error } = useCustomData(config);
  return <Face {...size} config={config} data={data} error={error} />;
}

function Face({
  cols,
  rows,
  config,
  data,
  error,
}: {
  cols: number;
  rows: number;
  config: CustomConfig;
  data: CustomValue | null;
  error?: boolean;
}) {
  const text = data && 'value' in data ? formatValue(data.value) : '';
  return (
    <WidgetShell className="custom-card flex flex-col px-4 py-3.5">
      <DotField />
      <div className="flex items-center gap-1.5 text-[12px] text-[var(--w-muted)]">
        <Braces size={15} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate font-semibold">
          {config.title || config.path.at(-1) || t('widget.custom.name')}
        </span>
        {error && (
          <span className="shrink-0 text-[10.5px]">
            {t(data ? 'custom.stale' : 'custom.error')}
          </span>
        )}
      </div>
      {!data ? (
        <div className="flex flex-1 items-center justify-center text-[var(--w-muted)]">
          {error ? (
            <span className="text-center text-[12px]">{t('custom.check')}</span>
          ) : (
            <RefreshCw size={16} className="animate-spin" />
          )}
        </div>
      ) : 'rows' in data ? (
        <ul className="mt-1.5 relative flex min-h-0 flex-1 flex-col justify-evenly overflow-hidden text-[12.5px]">
          {data.rows.slice(0, rows >= 4 ? 10 : 4).map((row, i) => (
            <li key={i} className="truncate border-t border-[var(--w-line)] pt-1">
              {row.text}
            </li>
          ))}
        </ul>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-wrap content-center items-baseline gap-x-1.5 overflow-hidden">
          <span
            className={cn(
              'line-clamp-4 max-w-full font-semibold tabular-nums [overflow-wrap:anywhere]',
              text.length <= (cols >= 4 ? 10 : 5) && /^[\d.,+%-]+$/.test(text)
                ? 'font-display text-[36px] leading-tight tracking-tight'
                : text.length <= (cols >= 4 ? 40 : 14)
                  ? 'text-[20px] leading-snug'
                  : 'text-[13px] leading-snug',
            )}
          >
            {text}
          </span>
          {config.unit && <span className="text-[13px] text-[var(--w-muted)]">{config.unit}</span>}
        </div>
      )}
    </WidgetShell>
  );
}

function DotField() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-30 [background:radial-gradient(currentColor_1px,transparent_1.3px)_0_0/9px_9px] [mask-image:linear-gradient(135deg,transparent_52%,black)]"
    />
  );
}
