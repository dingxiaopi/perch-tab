import { ConnectSource } from '@/components/ui/ConnectSource';
import { HotTabs } from './HotTabs';
import { ArrowUpRight, Flame } from 'lucide-react';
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
  if (props.preview || !cfg.api) return <Shortcuts {...view} />;
  return <Live {...view} api={cfg.api} />;
}

function Shortcuts({ id, sources, cols, preview, pick }: View) {
  const newTab = useSettings((s) => s.openInNewTab);
  const wide = cols >= 4;
  const columns = wide && sources.length > 4 ? 4 : wide || sources.length > 4 ? 2 : 1;
  return (
    <WidgetShell className="hot-card flex flex-col gap-1.5 px-3 py-3">
      <div className="flex items-center gap-1.5">
        <Flame size={16} fill="#ff744d" color="#ffad79" />
        <span className="mr-auto truncate text-[13px] font-semibold">{t('widget.hot.name')}</span>
        <FeedActions kind="hot" id={id} loading={false} />
      </div>
      <div
        data-scroll
        className="scroll-thin grid min-h-0 flex-1 gap-1 overflow-y-auto overscroll-contain"
        style={{
          gridTemplateColumns: 'repeat(' + columns + ',minmax(0,1fr))',
          gridAutoRows: 'minmax(30px,1fr)',
        }}
      >
        {sources.map((key) => {
          const source = hotSource(key)!;
          const name = hotName(source);
          return (
            <a
              key={key}
              href={preview ? undefined : source.url}
              title={source.url}
              aria-label={t('hot.visit', { name })}
              onClick={() => pick(key)}
              target={newTab ? '_blank' : undefined}
              rel="noopener noreferrer"
              draggable={false}
              className="flex min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--w-soft)] px-1 text-[12px] hover:bg-[var(--w-field)]"
            >
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{ background: source.color }}
              />
              <span className="truncate">{name}</span>
              {columns < 4 && wide && <ArrowUpRight size={12} className="text-[var(--w-muted)]" />}
            </a>
          );
        })}
      </div>
    </WidgetShell>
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
        <div className="grid min-h-0 flex-1 place-items-center">
          <ConnectSource url={connect} onConnect={reload} />
        </div>
      ) : !items ? (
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
                  href={it.url}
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
