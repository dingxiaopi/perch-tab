/** 热搜榜详情：完整榜单、选择显示的榜单、可选的 DailyHotApi 实例。 */
import { useState } from 'react';
import { RefreshCw, SlidersHorizontal } from 'lucide-react';
import { Switch, TextInput } from '@/components/ui/controls';
import { t } from '@/i18n';
import { useFeedChoice } from '@/lib/feed';
import type { PanelProps } from '../registry';
import { fmtHot, HOT_SOURCES, hotName, hotSource, useHotList } from '@/lib/hot';
import { cn, isExtension } from '@/lib/utils';
import { useData } from '@/store/data';
import { useSettings } from '@/store/settings';

export default function HotPanel({ id }: PanelProps) {
  const cfg = useData((s) => s.hot);
  const setHot = useData((s) => s.setHot);
  const [current, setCurrent] = useFeedChoice(id, [
    ...cfg.sources.filter(hotSource),
    ...HOT_SOURCES.map((s) => s.id),
  ]);
  const [manage, setManage] = useState(false);
  const [api, setApi] = useState(cfg.api);

  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-5 md:grid md:gap-5 md:px-6 md:grid-cols-[220px_minmax(0,1fr)]">
      <div className="flex items-center gap-3 md:hidden">
        <select
          className="min-w-0 flex-1 rounded-lg bg-field px-2 py-1.5 text-sm"
          aria-label={t('hot.sources')}
          value={current}
          onChange={(e) => {
            setCurrent(e.target.value);
            setManage(false);
          }}
        >
          {HOT_SOURCES.map((s) => (
            <option key={s.id} value={s.id}>
              {hotName(s)}
            </option>
          ))}
        </select>
        <button
          aria-expanded={manage}
          onClick={() => setManage(!manage)}
          className="flex items-center gap-1 rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent"
        >
          <SlidersHorizontal size={13} />
          {t(manage ? 'common.back' : 'common.manage')}
        </button>
      </div>
      <aside
        className={cn(
          'flex flex-col gap-1 md:max-h-[66vh] md:overflow-y-auto',
          !manage && 'max-md:hidden',
        )}
      >
        <h4 className="mb-1 px-1 text-[12px] font-medium text-muted">{t('hot.sources')}</h4>
        {HOT_SOURCES.map((s) => {
          const on = cfg.sources.includes(s.id);
          return (
            <div
              key={s.id}
              className={cn(
                'flex items-center gap-2 rounded-[10px] px-2 py-1.5',
                current === s.id ? 'bg-accent-soft' : 'hover:bg-hover',
              )}
            >
              <button
                aria-pressed={current === s.id}
                onClick={() => {
                  setCurrent(s.id);
                  setManage(false);
                }}
                className="flex min-w-0 flex-1 items-center gap-2 text-left text-[13.5px]"
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="truncate">{hotName(s)}</span>
              </button>
              <Switch
                checked={on}
                label={hotName(s)}
                onChange={(v) =>
                  setHot({
                    sources: v ? [...cfg.sources, s.id] : cfg.sources.filter((x) => x !== s.id),
                  })
                }
              />
            </div>
          );
        })}
        <details className="mt-2 px-1">
          <summary className="cursor-pointer text-[12px] font-medium text-muted hover:text-fg">
            {t('hot.api')}
          </summary>
          <div className="mt-2 mb-1">
            <TextInput
              placeholder="https://dailyhot.example"
              aria-label={t('hot.api')}
              value={api}
              onChange={(e) => setApi(e.target.value)}
              onBlur={() => {
                const v = api.trim();
                if (v === '' || /^https?:\/\//.test(v)) setHot({ api: v });
                else setApi(cfg.api);
              }}
            />
          </div>
        </details>
        <p className="px-1 text-[11.5px] leading-relaxed text-muted">
          {t(isExtension ? 'hot.apiDescExt' : 'hot.apiDescWeb')}{' '}
          <a
            href="https://github.com/imsyy/DailyHotApi"
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:underline"
          >
            DailyHotApi
          </a>
        </p>
      </aside>
      <FullList manage={manage} id={current!} api={cfg.api} />
    </div>
  );
}

function FullList({ id, api, manage }: { id: string; api: string; manage: boolean }) {
  const { items, error, loading, reload } = useHotList(id, api);
  const newTab = useSettings((s) => s.openInNewTab);
  return (
    <section className={cn('flex min-h-0 flex-col', manage && 'max-md:hidden')}>
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-baseline gap-2 px-2">
          <strong className="hidden text-sm md:inline">{hotName(hotSource(id)!)}</strong>
          <span className="text-xs text-muted">{t('hot.top', { n: items?.length ?? 0 })}</span>
        </div>
        <button
          disabled={loading}
          onClick={reload}
          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] text-muted hover:bg-hover hover:text-fg"
        >
          <RefreshCw size={12} className={cn(loading && 'animate-spin')} />
          {t('common.refresh')}
        </button>
      </div>
      {items && error && (
        <p role="status" className="text-xs text-muted">
          {t('feed.cached')}
        </p>
      )}
      {!items ? (
        <p className="py-16 text-center text-[13px] text-muted">
          {error ? t('hot.failed') : <RefreshCw size={18} className="mx-auto animate-spin" />}
        </p>
      ) : (
        <ol key={id} className="scroll-thin max-h-[60vh] overflow-y-auto">
          {items.map((it, i) => (
            <li key={it.url + i}>
              <a
                href={it.url}
                target={newTab ? '_blank' : undefined}
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-[10px] px-2 py-2 text-[13.5px] hover:bg-hover"
              >
                <span
                  className={cn(
                    'w-5 shrink-0 text-center font-semibold tabular-nums',
                    i < 3 ? 'text-[#ff453a]' : 'text-faint',
                  )}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 break-words">{it.title}</span>
                {it.hot ? (
                  <span className="shrink-0 text-[11.5px] text-faint tabular-nums">
                    {fmtHot(it.hot)}
                  </span>
                ) : null}
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
