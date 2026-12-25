import { useState } from 'react';
import { ArrowUpRight, RefreshCw, Search } from 'lucide-react';
import { TextInput } from '@/components/ui/controls';
import { t as common } from '@/i18n';
import { fmtMonthDayShort, parseYmd } from '@/lib/date';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import type { PanelProps } from '../define';
import { ago } from '../rss/time';
import { SaveForLater } from '../SaveForLater';
import { CATEGORIES, sourceLabel, useBoard, useNews, type Category, type Story } from './data';
import { t } from './messages';
import { Tabs } from './Tabs';

const SITE = { picks: '', hot: 'hot', daily: 'daily' };

export default function AiNewsPanel({ id }: PanelProps) {
  const [current, pick] = useBoard(id);
  const board = current!;
  const { data, error, loading, reload } = useNews(board);
  const now = useNow(60_000).getTime();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>();
  const stories = data?.stories ?? [];
  const present = CATEGORIES.filter((c) => stories.some((x) => x.category === c));
  const active = category && present.includes(category) ? category : undefined;
  const term = query.trim().toLowerCase();
  const shown = stories.filter(
    (x) =>
      (!active || x.category === active) &&
      [x.title, x.summary, x.source].some((v) => v?.toLowerCase().includes(term)),
  );
  return (
    <section
      data-autofocus
      tabIndex={-1}
      className="outline-none flex min-h-0 flex-col gap-3 overflow-hidden px-5 pb-4 max-sm:px-3"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 pt-0.5">
        <Tabs panel current={board} pick={pick} />
        <TextInput
          type="search"
          className="h-9 min-w-[104px] flex-1 text-[13px]"
          leading={<Search size={15} />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search')}
          aria-label={t('search')}
        />
        <button
          onClick={reload}
          disabled={loading}
          title={common('common.refresh')}
          aria-label={common('common.refresh')}
          className="rounded-full p-2 text-muted hover:bg-hover"
        >
          <RefreshCw size={14} className={cn(loading && 'animate-spin')} />
        </button>
      </div>
      {present.length > 1 && (
        <div
          role="group"
          aria-label={t('categories')}
          className="scroll-none flex shrink-0 gap-1 overflow-x-auto"
        >
          {[undefined, ...present].map((c) => (
            <button
              key={c ?? 'all'}
              aria-pressed={c === active}
              onClick={() => setCategory(c)}
              className="shrink-0 rounded-full px-2.5 py-1.5 text-xs text-muted hover:bg-hover aria-pressed:bg-accent-soft aria-pressed:font-medium aria-pressed:text-accent"
            >
              {t(c ?? 'all')}
            </button>
          ))}
        </div>
      )}
      {data?.date && (
        <h4 className="shrink-0 px-1 text-[15px] font-semibold">
          {t('issue', { date: fmtMonthDayShort(parseYmd(data.date)) })}
        </h4>
      )}
      {error && (
        <p role="status" className="shrink-0 text-center text-xs text-muted">
          {common(data ? 'feed.cached' : 'hot.failed')}
        </p>
      )}
      {!data && !error && (
        <div role="status" className="grid h-56 place-items-center text-muted">
          <RefreshCw size={18} className="animate-spin" />
        </div>
      )}
      {data && (
        <ol
          key={[board, active, term].join('|')}
          className="scroll-thin max-h-[56vh] min-h-32 overflow-y-auto overscroll-contain rounded-2xl bg-card px-2"
        >
          {!shown.length && (
            <li className="py-14 text-center text-[13px] text-muted">{t('empty')}</li>
          )}
          {shown.map((story, i) => (
            <li key={story.url}>
              {story.section && story.section !== shown[i - 1]?.section && (
                <h5 className="px-2 pt-4 pb-1 text-xs font-semibold text-accent">
                  {story.section}
                </h5>
              )}
              <Row
                story={story}
                now={now}
                rank={board === 'hot' ? stories.indexOf(story) + 1 : undefined}
              />
            </li>
          ))}
        </ol>
      )}
      <p className="flex shrink-0 flex-wrap items-center gap-x-2 px-1 text-[11px] text-muted">
        {t('credit')}
        <a
          href={'https://aihot.news/' + SITE[board]}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-0.5 text-accent hover:underline"
        >
          {t('site')}
          <ArrowUpRight size={12} />
        </a>
      </p>
    </section>
  );
}

function Row({ story, now, rank }: { story: Story; now: number; rank?: number }) {
  const target = useSettings((s) => s.openInNewTab) ? '_blank' : undefined;
  return (
    <div className="flex items-start gap-1 rounded-xl py-1 pr-1 hover:bg-hover">
      {rank && (
        <span
          className={cn(
            'mt-2 ml-1.5 grid size-5 shrink-0 place-items-center rounded-md text-xs font-semibold tabular-nums',
            rank <= 3 ? 'bg-accent text-white' : 'bg-soft text-muted',
          )}
        >
          {rank}
        </span>
      )}
      <div className="min-w-0 flex-1 px-2 py-1.5">
        <a
          href={story.url}
          target={target}
          rel="noopener noreferrer"
          className="text-[14px] leading-snug font-semibold [overflow-wrap:anywhere] hover:text-accent"
        >
          {story.title}
        </a>
        {story.summary && (
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted [overflow-wrap:anywhere]">
            {story.summary}
          </p>
        )}
        {story.reason && (
          <p className="mt-1.5 border-l-2 border-accent/40 pl-2 text-[12px] leading-relaxed text-muted">
            <span className="font-medium text-fg">{t('reason')}</span> {story.reason}
          </p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted">
          <span title={story.source}>{sourceLabel(story.source)}</span>
          {story.sources && <span>{t('sources', { n: story.sources })}</span>}
          {story.at !== undefined && <span>{ago(story.at, now)}</span>}
          {story.original && story.original !== story.url && (
            <a
              href={story.original}
              target={target}
              rel="noopener noreferrer"
              aria-label={t('originalOf', { title: story.title })}
              className="flex items-center gap-0.5 text-accent hover:underline"
            >
              {t('original')}
              <ArrowUpRight size={11} />
            </a>
          )}
        </div>
      </div>
      <SaveForLater url={story.url} title={story.title} />
    </div>
  );
}
