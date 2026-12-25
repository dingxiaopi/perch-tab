import { Maximize2, RefreshCw, Sparkles } from 'lucide-react';
import { t as common } from '@/i18n';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from '../define';
import { FeedStatus } from '../FeedControls';
import { openWidget } from '../registry';
import { ago } from '../rss/time';
import { WidgetShell } from '../shell';
import { sourceLabel, useBoard, useNews, type Board, type Story } from './data';
import { t } from './messages';
import { Tabs } from './Tabs';

const GLASS =
  'radial-gradient(ellipse at 100% 0%, #7a5cf0a8, transparent 62%), linear-gradient(150deg, #2a2560f0, #12122cf4)';

const samples = (now: number): Story[] =>
  (['sample1', 'sample2', 'sample3', 'sample4', 'sample5', 'sample6', 'sample7'] as const).map(
    (key, i) => ({
      title: t(key),
      url: '',
      source: t('sampleSource'),
      at: now - (i * 2 + 1) * 3600_000,
    }),
  );

type View = WidgetProps & { board: Board; pick: (board: Board) => void };

export default function AiNewsCard(props: WidgetProps) {
  const [board, pick] = useBoard(props.id);
  const now = useNow(60_000).getTime();
  if (props.preview)
    return <Stories {...props} board="picks" pick={pick} now={now} stories={samples(now)} />;
  return <Live {...props} board={board!} pick={pick} now={now} />;
}

function Live(props: View & { now: number }) {
  const { data, ...feed } = useNews(props.board);
  return <Stories {...props} {...feed} stories={data?.stories} />;
}

function Stories({
  id,
  cols,
  rows,
  board,
  pick,
  now,
  stories,
  preview,
  error = false,
  loading = false,
  reload = () => {},
}: View & {
  now: number;
  stories?: Story[];
  error?: boolean;
  loading?: boolean;
  reload?: () => void;
}) {
  const newTab = useSettings((s) => s.openInNewTab);
  const wide = cols >= 4;
  const tall = rows >= 4;
  const count = (wide ? (tall ? 7 : 4) : tall ? 6 : 3) - (stories && error ? 1 : 0);
  const icon =
    'grid size-6 shrink-0 place-items-center rounded-full text-[var(--w-muted)] transition-colors hover:bg-[var(--w-field)] hover:text-[var(--w-fg)]';
  return (
    <WidgetShell glass={GLASS} className="flex flex-col gap-1.5 px-3 py-3">
      <div className="flex h-6 shrink-0 items-center gap-1.5">
        {wide && (
          <>
            <Sparkles
              size={16}
              className="shrink-0 text-[#a78bfa]"
              fill="currentColor"
              aria-hidden
            />
            <span className="mr-auto truncate text-[13px] font-semibold">{t('name')}</span>
          </>
        )}
        <Tabs current={board} pick={pick} stretch={!wide} />
        <div data-no-drag className="flex shrink-0">
          {wide && (
            <button
              aria-label={common('common.refresh')}
              title={common('common.refresh')}
              disabled={loading}
              onClick={reload}
              className={icon}
            >
              <RefreshCw size={13} className={cn(loading && 'animate-spin')} />
            </button>
          )}
          <button
            aria-label={common('menu.expand')}
            title={common('menu.expand')}
            onClick={() => openWidget('ai-news', id)}
            className={icon}
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>
      {!stories ? (
        <FeedStatus error={error} reload={reload} />
      ) : (
        <>
          {error && (
            <span role="status" className="px-1 text-[10px]">
              {common('feed.cached')}
            </span>
          )}
          <ol
            key={board}
            data-scroll
            className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            {stories.map((story, i) => (
              <li key={story.url + i} className="min-w-0" style={{ height: 100 / count + '%' }}>
                <a
                  href={preview ? undefined : story.url}
                  target={newTab ? '_blank' : undefined}
                  rel="noopener noreferrer"
                  draggable={false}
                  title={[story.title, story.summary].filter(Boolean).join('\n\n')}
                  className={cn(
                    'flex h-full min-w-0 rounded-lg px-1 hover:bg-[var(--w-field)]',
                    tall ? 'flex-col justify-center gap-0.5' : 'items-center gap-2',
                  )}
                >
                  <span
                    className={cn(
                      'min-w-0',
                      wide
                        ? cn('truncate text-[13px] leading-[18px]', !tall && 'flex-1')
                        : 'line-clamp-2 text-[12px] leading-[15px]',
                    )}
                  >
                    {story.title}
                  </span>
                  {(wide || tall) && (
                    <span className="flex min-w-0 shrink-0 gap-1.5 text-[10.5px] text-[var(--w-muted)] tabular-nums">
                      {tall && <span className="truncate">{sourceLabel(story.source)}</span>}
                      {story.sources && wide ? (
                        <span className="shrink-0">{t('sources', { n: story.sources })}</span>
                      ) : (
                        story.at !== undefined && (
                          <span className="shrink-0">{ago(story.at, now)}</span>
                        )
                      )}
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
