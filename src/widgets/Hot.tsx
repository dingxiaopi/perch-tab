import { ConnectSource } from '@/components/ui/ConnectSource';
import { HotTabs } from './HotTabs';
import { HotVisit } from './HotVisit';
import { Flame } from 'lucide-react';
import { t } from '@/i18n';
import { useFeedChoice } from '@/lib/feed';
import { fmtHot, hotSource, useHotList, type HotItem } from '@/lib/hot';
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
  connect,
  error = false,
  reload = () => {},
  loading = false,
  preview,
}: View & {
  connect?: string;
  items: HotItem[] | null;
  error?: boolean;
  reload?: () => void;
  loading?: boolean;
}) {
  const newTab = useSettings((s) => s.openInNewTab);
  const wide = cols >= 4;
  const limit = (wide ? (rows >= 4 ? 11 : 4) : rows >= 4 ? 7 : 3) - (items && error ? 1 : 0);
  return (
    <WidgetShell className="hot-card flex flex-col gap-1.5 px-2.5 py-3">
      <div className={cn('flex h-6 shrink-0 items-center gap-1', wide ? 'pl-1' : '-mx-1')}>
        {wide && <Flame size={16} fill="#ff744d" color="#ffad79" className="shrink-0" />}
        <HotTabs sources={sources} current={current} pick={pick} compact={!wide} />
        {!connect && <FeedActions kind="hot" id={id} loading={loading} reload={reload} />}
      </div>
      {connect ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2">
          <ConnectSource url={connect} onConnect={reload} />
          <HotVisit id={current} />
        </div>
      ) : !items ? (
        <>
          <FeedStatus error={error} reload={reload} />
          {error && <HotVisit id={current} />}
        </>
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
                  className="flex h-full items-center gap-2 rounded-lg px-1 text-[13px] hover:bg-[var(--w-field)]"
                >
                  <span
                    className="grid size-4 shrink-0 place-items-center rounded-[5px] text-[11px] font-bold tabular-nums"
                    style={{
                      background: ['#ef4444', '#f57327', '#d79316'][i],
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
