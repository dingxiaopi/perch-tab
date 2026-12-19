import { Flame } from 'lucide-react';
import { t } from '@/i18n';
import { useFeedChoice } from '@/lib/feed';
import { fmtHot, hotName, hotSource, useHotList, type HotItem } from '@/lib/hot';
import { cn } from '@/lib/utils';
import { hotFor, useData } from '@/store/data';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { FeedStatus, FeedActions } from './FeedControls';

export default function Hot(props: WidgetProps) {
  const cfg = useData((s) => hotFor(s, props.id));
  const sources = cfg.sources.filter(hotSource);
  const [current, pick] = useFeedChoice(props.id, sources);
  if (!current)
    return (
      <WidgetShell className="grid place-items-center px-4 text-center text-xs">
        {t('hot.noSources')}
      </WidgetShell>
    );
  const view = { ...props, sources, current, pick };
  return props.preview ? (
    <Board
      {...view}
      items={t('add.demoTrends')
        .split(',')
        .map((title) => ({ title, url: '' }))}
    />
  ) : (
    <Live {...view} api={cfg.api} />
  );
}

type View = WidgetProps & { sources: string[]; current: string; pick: (id: string) => void };
function Live(props: View & { api: string }) {
  const feed = useHotList(props.current, props.api);
  return <Board {...props} {...feed} />;
}

function Board({
  id,
  cols,
  rows,
  sources,
  current,
  pick,
  items,
  error = false,
  reload = () => {},
  loading = false,
  preview,
}: View & { items: HotItem[] | null; error?: boolean; reload?: () => void; loading?: boolean }) {
  const newTab = useSettings((s) => s.openInNewTab);
  const wide = cols >= 4;
  const limit = (wide ? (rows >= 4 ? 11 : 4) : rows >= 4 ? 7 : 3) - (items && error ? 1 : 0);
  const name = (id: string) => hotName(hotSource(id)!);
  const tabs =
    wide && sources.length <= 4 && sources.reduce((sum, id) => sum + name(id).length, 0) <= 12;
  return (
    <WidgetShell className="flex flex-col gap-1.5 px-2.5 py-3">
      <div className="flex h-6 shrink-0 items-center gap-1 pl-1">
        <Flame size={16} fill="#ff744d" color="#ffad79" className="shrink-0" />
        {tabs ? (
          <div className="flex min-w-0 flex-1 items-center gap-0.5">
            {sources.map((id) => (
              <button
                key={id}
                onClick={() => pick(id)}
                aria-pressed={id === current}
                className={cn(
                  'truncate rounded-full px-2.5 py-1 text-xs font-medium',
                  id === current
                    ? 'bg-[var(--w-field)]'
                    : 'text-[var(--w-muted)] hover:bg-[var(--w-soft)]',
                )}
              >
                {name(id)}
              </button>
            ))}
          </div>
        ) : (
          <select
            value={current}
            aria-label={t('hot.sources')}
            onChange={(e) => pick(e.target.value)}
            className="min-w-0 flex-1 truncate rounded-lg bg-transparent px-1 py-0.5 text-xs font-semibold hover:bg-[var(--w-soft)]"
          >
            {sources.map((id) => (
              <option key={id} value={id}>
                {name(id)}
              </option>
            ))}
          </select>
        )}
        <FeedActions kind="hot" id={id} loading={loading} reload={reload} />
      </div>
      {!items ? (
        <FeedStatus error={error} reload={reload} />
      ) : (
        <>
          {error && (
            <span role="status" className="px-1 text-[10px]">
              {t('feed.cached')}
            </span>
          )}
          <ol
            key={current}
            data-scroll
            className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            {items.map((it, i) => (
              <li key={it.url + i} className="min-w-0" style={{ height: 100 / limit + '%' }}>
                <a
                  href={preview ? undefined : it.url}
                  target={newTab ? '_blank' : undefined}
                  rel="noopener noreferrer"
                  draggable={false}
                  title={it.title}
                  className="flex h-full items-center gap-1.5 rounded-lg px-1 text-[12.5px] hover:bg-[var(--w-field)]"
                >
                  <span
                    className="grid size-4 shrink-0 place-items-center rounded-[5px] text-[10.5px] font-bold tabular-nums"
                    style={{
                      background: ['#e44a40', '#eb703c', '#bc8023'][i],
                      color: i < 3 ? 'white' : 'var(--w-muted)',
                    }}
                  >
                    {i + 1}
                  </span>
                  <span
                    className={cn(
                      'min-w-0 flex-1',
                      wide ? 'truncate' : 'line-clamp-2 text-[12px] leading-[15px]',
                    )}
                  >
                    {it.title}
                  </span>
                  {wide && !!it.hot && (
                    <span className="text-[10.5px] text-[var(--w-muted)] tabular-nums">
                      {fmtHot(it.hot)}
                    </span>
                  )}
                </a>
              </li>
            ))}
          </ol>
        </>
      )}
    </WidgetShell>
  );
}
