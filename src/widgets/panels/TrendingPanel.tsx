import { ArrowUpRight, RefreshCw, Star } from 'lucide-react';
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
  return (
    <section className="min-h-0 overflow-y-auto px-5 pb-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl bg-hover p-1">
          {periods.map((p) => (
            <button
              key={p}
              onClick={() => pick(p)}
              aria-pressed={period === p}
              className={cn(
                'rounded-lg px-3 py-1 text-[13px]',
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
          className="flex items-center text-xs text-accent hover:underline"
        >
          {t('trending.original')}
          <ArrowUpRight size={14} />
        </a>
      </div>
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
          <ol key={period} className="scroll-thin max-h-[54vh] overflow-y-auto">
            {data.repos.map((repo, i) => (
              <li key={repo.full_name} className="flex items-center rounded-xl pr-1 hover:bg-hover">
                <a
                  href={'https://github.com/' + repo.full_name}
                  rel="noopener noreferrer"
                  target={newTab ? '_blank' : undefined}
                  className="flex min-w-0 flex-1 items-baseline gap-2 p-2.5"
                >
                  <span className="w-4 shrink-0 text-[11px] text-muted tabular-nums">{i + 1}</span>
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
                  <span className="text-[13px] font-semibold text-accent tabular-nums">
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
