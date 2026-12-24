/** 自定义数据设置：填地址 → 读取 → 点选字段。选中即保存，标题和单位随改随存。 */
import { ConnectSource } from '@/components/ui/ConnectSource';
import { allowSite, useNeedsAccess } from '@/lib/siteAccess';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button, TextInput } from '@/components/ui/controls';
import { t } from '@/i18n';
import {
  dataUrl,
  fetchJson,
  formatValue,
  listFields,
  pickValue,
  primeCustom,
  useCustomData,
  type CustomConfig,
  type JsonField,
} from '@/lib/customData';
import { cn, isExtension } from '@/lib/utils';
import { useData } from '@/store/data';
import type { PanelProps } from '../registry';

const pathLabel = (path: string[]) => path.join(' › ') || t('custom.root');

export default function CustomPanel({ id }: PanelProps) {
  const config = useData((s) => s.customWidgets[id]);
  const [url, setUrl] = useState(config?.url ?? '');
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState<{ url: string; json: unknown; fields: JsonField[] }>();

  const save = (next: CustomConfig) =>
    useData.setState((s) => ({ customWidgets: { ...s.customWidgets, [id]: next } }));

  const read = async () => {
    const href = dataUrl(url);
    setLoaded(undefined);
    if (!href) return setError(t('custom.invalid'));
    setBusy(true);
    setError('');
    try {
      if (!(await allowSite(href))) return setError(t('custom.denied'));
      const json = await fetchJson(href, AbortSignal.timeout(15_000));
      const fields = listFields(json);
      if (!fields.length) return setError(t('custom.empty'));
      setFilter('');
      setLoaded({ url: href, json, fields });
    } catch (e) {
      console.warn('[Perch] 读取自定义数据失败', e);
      setError(t(isExtension ? 'custom.failed' : 'custom.failedWeb'));
    } finally {
      setBusy(false);
    }
  };

  const choose = (field: JsonField) => {
    const value = loaded && pickValue(loaded.json, field.path);
    if (!value) return;
    const next = { ...config, url: loaded.url, path: field.path };
    primeCustom(next, value);
    save(next);
  };

  const q = filter.trim().toLowerCase();
  const shown = loaded?.fields.filter(
    (f) => !q || (pathLabel(f.path) + ' ' + f.sample).toLowerCase().includes(q),
  );

  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-6 pt-1">
      {config && <Current config={config} />}
      <div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (url.trim() && !busy) void read();
          }}
        >
          <TextInput
            data-autofocus
            className="min-w-0 flex-1"
            type="password"
            autoComplete="off"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={t('custom.url')}
            aria-label={t('custom.url')}
            spellCheck={false}
          />
          <Button type="submit" variant="primary" className="h-10" disabled={busy || !url.trim()}>
            {t(busy ? 'custom.reading' : 'custom.read')}
          </Button>
        </form>
        {error ? (
          <p role="alert" className="mt-2 text-[12.5px] text-red-500">
            {error}
          </p>
        ) : (
          <p className="mt-2 text-[12px] leading-relaxed text-muted">{t('custom.hint')}</p>
        )}
      </div>

      {loaded && (
        <section aria-label={t('custom.pick')}>
          <div className="mb-2 flex items-center gap-3">
            <h4 className="mr-auto text-[12.5px] font-medium text-muted">{t('custom.pick')}</h4>
            {loaded.fields.length > 8 && (
              <TextInput
                className="h-8 w-44 text-[12.5px]"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={t('custom.filter')}
                aria-label={t('custom.filter')}
              />
            )}
          </div>
          <ul className="scroll-thin max-h-64 divide-y divide-line overflow-y-auto rounded-[12px] bg-soft">
            {shown!.map((f) => {
              const on =
                config?.url === loaded.url &&
                JSON.stringify(config.path) === JSON.stringify(f.path);
              return (
                <li key={JSON.stringify(f.path)}>
                  <button
                    aria-pressed={on}
                    onClick={() => choose(f)}
                    className={cn(
                      'flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-hover',
                      on && 'bg-accent-soft',
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] text-muted">
                        {pathLabel(f.path)}
                        {f.count !== undefined && ' · ' + t('custom.list', { n: f.count })}
                      </span>
                      <span className="block truncate text-[13px]">{f.sample}</span>
                    </span>
                    {on && <Check size={15} className="shrink-0 text-accent" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {config && (
        <div className="flex gap-2">
          <TextInput
            className="min-w-0 flex-1"
            value={config.title ?? ''}
            maxLength={40}
            onChange={(e) => save({ ...config, title: e.target.value })}
            placeholder={t('custom.titleField')}
            aria-label={t('custom.titleField')}
          />
          <TextInput
            className="w-28"
            value={config.unit ?? ''}
            maxLength={12}
            onChange={(e) => save({ ...config, unit: e.target.value })}
            placeholder={t('custom.unit')}
            aria-label={t('custom.unit')}
          />
        </div>
      )}
    </div>
  );
}

function Current({ config }: { config: CustomConfig }) {
  const { data, error, reload } = useCustomData(config);
  const blocked = useNeedsAccess(config.url);
  if (blocked) return <ConnectSource url={config.url} onConnect={reload} />;
  return (
    <section aria-label={t('custom.current')} className="rounded-[14px] bg-soft px-4 py-3">
      <div className="text-[12px] text-muted">
        {pathLabel(config.path)}
        {error && ' · ' + t(data ? 'custom.stale' : 'custom.error')}
      </div>
      {data && 'value' in data && (
        <div className="mt-1 text-[22px] font-semibold tabular-nums [overflow-wrap:anywhere]">
          {formatValue(data.value)}{' '}
          <span className="text-[13px] font-normal text-muted">{config.unit}</span>
        </div>
      )}
      {data && 'rows' in data && (
        <ul className="scroll-thin mt-1 max-h-48 space-y-1 overflow-y-auto text-[13px]">
          {data.rows.map((row, i) => (
            <li key={i} className="truncate">
              {row.url ? (
                <a
                  href={row.url}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-accent hover:underline"
                >
                  {row.text}
                </a>
              ) : (
                row.text
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
