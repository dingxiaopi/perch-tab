import { CloudOff, RefreshCw, Rss } from 'lucide-react';
import { t as common } from '@/i18n';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from '../define';
import { FeedStatus } from '../FeedControls';
import { WidgetShell } from '../shell';
import { useGrowingList } from '../useGrowingList';
import { useWidgetConfig } from '../useWidgetConfig';
import { rssConfig, useArticles, type Article, type Source } from './data';
import { t } from './messages';
import { ago } from './time';

const GLASS =
  'radial-gradient(ellipse at 100% 0%, #c8682fb0, transparent 65%), linear-gradient(150deg, #4d2818f0, #20120df4)';

function samples(now: number): Article[] {
  return (['sample1', 'sample2', 'sample3', 'sample4', 'sample5'] as const).map((key, i) => ({
    title: t(key),
    url: 'https://example.com/' + key,
    source: t(i % 2 ? 'sampleSource2' : 'sampleSource1'),
    at: now - (i * 5 + 1) * 3600_000,
  }));
}

export default function RssCard({ preview, ...props }: WidgetProps) {
  const [config] = useWidgetConfig(rssConfig, props.id);
  const now = useNow(60_000).getTime();
  if (preview) return <Articles {...props} preview items={samples(now)} now={now} />;
  if (!config.sources.length)
    return (
      <WidgetShell
        glass={GLASS}
        className="flex flex-col items-center justify-center gap-2 p-3 text-center text-[12px] text-[var(--w-muted)]"
      >
        <Rss size={24} strokeWidth={1.6} aria-hidden />
        {t('empty')}
      </WidgetShell>
    );
  return <LiveCard {...props} sources={config.sources} now={now} />;
}

function LiveCard({ sources, ...props }: WidgetProps & { sources: Source[]; now: number }) {
  const { articles, failed, loading, ready, reload } = useArticles(sources);
  if (!ready)
    return (
      <WidgetShell glass={GLASS} className="flex flex-col p-3">
        <FeedStatus error={failed.length > 0} reload={reload} />
      </WidgetShell>
    );
  return (
    <Articles
      {...props}
      items={articles}
      failed={failed.length}
      loading={loading}
      reload={reload}
      title={sources.length === 1 ? sources[0]!.title : undefined}
    />
  );
}

function Articles({
  cols,
  rows,
  preview,
  items,
  now,
  title,
  failed = 0,
  loading,
  reload,
}: WidgetProps & {
  items: Article[];
  now: number;
  title?: string;
  failed?: number;
  loading?: boolean;
  reload?: () => void;
}) {
  const newTab = useSettings((s) => s.openInNewTab);
  const { shown, more } = useGrowingList(items, 20);
  const wide = cols >= 4;
  const tall = rows >= 4;
  return (
    <WidgetShell glass={GLASS} className="flex flex-col">
      <div className="flex shrink-0 items-center gap-1.5 px-3.5 pb-0.5 pt-2">
        <Rss size={14} className="shrink-0 text-[#ffb27a]" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
          {title ?? t('name')}
        </span>
        {failed > 0 && (
          <span
            role="img"
            aria-label={t('some', { n: failed })}
            title={t('some', { n: failed })}
            className="shrink-0 text-[var(--w-muted)]"
          >
            <CloudOff size={13} aria-hidden />
          </span>
        )}
        <button
          data-no-drag
          aria-label={common('common.refresh')}
          title={common('common.refresh')}
          disabled={loading}
          onClick={reload}
          className="-mr-1.5 grid size-6 shrink-0 place-items-center rounded-full text-[var(--w-muted)] hover:bg-[var(--w-field)] hover:text-[var(--w-fg)]"
        >
          <RefreshCw size={13} className={cn(loading && 'animate-spin')} />
        </button>
      </div>
      {shown.length ? (
        <ul
          data-scroll
          className="scroll-none min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2"
        >
          {shown.map((item) => (
            <li key={item.url}>
              <a
                href={preview ? undefined : item.url}
                target={newTab ? '_blank' : undefined}
                rel="noopener noreferrer"
                draggable={false}
                title={item.title}
                className={cn(
                  // 点过的文章变淡，由浏览器的访问记录决定，页面读不到也不保存
                  'flex min-w-0 rounded-lg px-1.5 text-[12.5px] visited:text-[var(--w-muted)] hover:bg-[var(--w-field)]',
                  tall ? 'flex-col gap-0.5 py-1.5' : 'h-[26px] items-center gap-2',
                )}
              >
                <span
                  className={cn(
                    'min-w-0',
                    tall ? 'line-clamp-2 leading-[17px]' : 'flex-1 truncate',
                  )}
                >
                  {item.title}
                </span>
                {(wide || tall) && (
                  <span
                    className={cn(
                      'flex shrink-0 gap-1.5 text-[11px] text-[var(--w-muted)]',
                      tall ? 'min-w-0' : 'max-w-[40%]',
                    )}
                  >
                    {!title && <span className="truncate">{item.source}</span>}
                    {item.at !== undefined && <span className="shrink-0">{ago(item.at, now)}</span>}
                  </span>
                )}
              </a>
            </li>
          ))}
          {more}
        </ul>
      ) : (
        <p className="grid flex-1 place-items-center pb-4 text-[12px] text-[var(--w-muted)]">
          {t('noItems')}
        </p>
      )}
    </WidgetShell>
  );
}
