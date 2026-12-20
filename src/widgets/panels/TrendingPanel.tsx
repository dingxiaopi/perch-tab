import { useState } from 'react';
import { useChoiceStrip } from '@/components/ui/useChoiceStrip';
import { TextInput } from '@/components/ui/controls';
import { ArrowUpRight, RefreshCw, Search, Star } from 'lucide-react';
import { getLang, t } from '@/i18n';
import { periods, usePeriod, useTrending } from '@/lib/trending';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import { SaveForLater } from '../SaveForLater';
import type { PanelProps } from '../registry';

export default function TrendingPanel({ id }: PanelProps) {
  const [period, pick] = usePeriod(id);
  const { data, error, loading, reload } = useTrending(period!);
  const newTab = useSettings((s) => s.openInNewTab);
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('');
  const languages = new Map(
    data?.repos.filter((repo) => repo.language).map((repo) => [repo.language, repo.language_color]),
  );
  const active = languages.has(language) ? language : '';
  const { ref, recenter } = useChoiceStrip([...languages.keys()].join('|'), active);
  const filter = query.trim().toLowerCase();
  const results =
    data?.repos
      .map((repo, index) => ({ repo, index }))
      .filter(
        ({ repo }) =>
          (!active || repo.language === active) &&
          [repo.full_name, repo.description, repo.language].some((value) =>
            value.toLowerCase().includes(filter),
          ),
      ) ?? [];
  return (
    <section className="scroll-thin flex min-h-0 flex-col overflow-y-auto px-5 pb-4 max-sm:px-3">
      <div className="flex shrink-0 items-center gap-2">
        <div className="flex rounded-xl bg-hover p-1">
          {periods.map((p) => (
            <button
              key={p}
              onClick={() => {
                setLanguage('');
                pick(p);
              }}
              aria-pressed={period === p}
              className={cn(
                'rounded-lg px-3 max-[360px]:px-2 py-1 text-[13px]',
                period === p ? 'bg-card text-accent shadow-sm' : 'text-muted hover:text-fg',
              )}
            >
              {t(`trending.${p}`)}
            </button>
          ))}
        </div>
        <button
          onClick={reload}
          disabled={loading}
          title={t('common.refresh')}
          aria-label={t('common.refresh')}
          className="ml-auto rounded-full p-2 text-muted hover:bg-hover"
        >
          <RefreshCw size={14} className={cn(loading && 'animate-spin')} />
        </button>
        <a
          href={'https://github.com/trending?since=' + period}
          target={newTab ? '_blank' : undefined}
          rel="noopener noreferrer"
          title={t('trending.original')}
          className="flex items-center text-xs text-accent hover:underline max-sm:rounded-full max-sm:p-2 max-sm:hover:bg-hover"
        >
          <span className="max-sm:sr-only">{t('trending.original')}</span>
          <ArrowUpRight size={16} />
        </a>
      </div>
      <TextInput
        type="search"
        className="mt-3 h-9 shrink-0 text-[13px]"
        leading={<Search size={15} />}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('trending.search')}
        aria-label={t('trending.search')}
      />
      <div
        ref={ref}
        role="group"
        aria-label={t('trending.languages')}
        className={cn(
          'scroll-none relative mt-2 flex shrink-0 gap-1 overflow-x-auto overscroll-x-contain',
          !languages.size && 'hidden',
        )}
      >
        {['', ...languages.keys()].map((lang) => (
          <button
            key={lang}
            onClick={() => (lang === active ? recenter() : setLanguage(lang))}
            aria-pressed={lang === active}
            className="flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs whitespace-nowrap text-muted hover:bg-hover aria-pressed:bg-accent-soft aria-pressed:font-medium aria-pressed:text-accent"
          >
            {lang && (
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: languages.get(lang) }}
              />
            )}
            {lang || t('trending.all')}
          </button>
        ))}
      </div>
      {!data && !error && (
        <div role="status" className="grid h-56 place-items-center text-muted">
          <RefreshCw size={18} className="animate-spin" />
        </div>
      )}
      {error && (
        <p role="status" className="py-3 text-center text-xs text-muted">
          {data ? t('feed.cached') : t('hot.failed')}
        </p>
      )}
      {data && (
        <>
          <div className="flex flex-wrap justify-between gap-1 px-1 pt-3 pb-2 text-[11px] text-muted">
            <a
              href="https://github.com/chenrongjian/github-trending-data"
              rel="noopener noreferrer"
              target="_blank"
              className="hover:underline"
            >
              {t('feed.snapshot')} ·{' '}
              {new Date(data.at).toLocaleString(getLang(), {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </a>
            {t('trending.delta')}
          </div>
          {!results.length && (
            <div
              role="status"
              className="flex min-h-36 flex-col items-center justify-center gap-2 text-sm text-muted"
            >
              {t('trending.empty')}
              <button
                className="rounded-full bg-accent-soft px-3 py-1.5 text-xs text-accent"
                onClick={() => {
                  setQuery('');
                  setLanguage('');
                }}
              >
                {t('trending.reset')}
              </button>
            </div>
          )}
          <ol
            key={JSON.stringify([period, active, filter])}
            className="scroll-thin min-h-32 max-h-[51vh] divide-y divide-line overflow-y-auto overscroll-contain rounded-2xl bg-card px-2"
          >
            {results.map(({ repo, index: i }) => (
              <li key={repo.full_name} className="flex items-center rounded-lg pr-1 hover:bg-hover">
                <a
                  href={'https://github.com/' + repo.full_name}
                  rel="noopener noreferrer"
                  target={newTab ? '_blank' : undefined}
                  className="flex min-w-0 flex-1 items-baseline gap-2 py-3 px-1.5 max-sm:px-0.5"
                >
                  <span
                    className={cn(
                      'grid size-5 shrink-0 place-items-center rounded-md text-[11px] font-semibold tabular-nums',
                      [
                        'bg-amber-400/20 text-amber-600 dark:text-amber-400',
                        'bg-slate-400/20 text-slate-500 dark:text-slate-300',
                        'bg-orange-400/15 text-orange-600 dark:text-orange-400',
                      ][i] ?? 'text-faint',
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-sm font-semibold [overflow-wrap:anywhere]">
                      {repo.full_name}
                    </span>
                    <p className="text-xs leading-relaxed text-muted [overflow-wrap:anywhere]">
                      {repo.description}
                    </p>
                    <div className="flex items-center gap-1 text-[11px] text-muted">
                      {repo.language && (
                        <>
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: repo.language_color }}
                          />
                          {repo.language}
                        </>
                      )}
                      <Star size={12} className={repo.language ? 'ml-2' : ''} />
                      {repo.stars.toLocaleString()}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                    +{repo.delta_stars.toLocaleString()}
                  </span>
                </a>
                <SaveForLater url={'https://github.com/' + repo.full_name} title={repo.full_name} />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
