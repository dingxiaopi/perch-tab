import { SaveForLater } from './SaveForLater';
import { Star } from 'lucide-react';
import { BRAND_PATHS } from '@/data/brandIcons';
import { t, getLang } from '@/i18n';
import { cn } from '@/lib/utils';
import { periods, usePeriod, useTrending, type Period, type Repository } from '@/lib/trending';
import { useSettings } from '@/store/settings';
import { WidgetShell } from './shell';
import type { WidgetProps } from './registry';
import { FeedStatus, FeedActions } from './FeedControls';

const samples: Repository[] = [
  'facebook/react',
  'vitejs/vite',
  'microsoft/vscode',
  'vuejs/core',
  'vercel/next.js',
  'rust-lang/rust',
  'denoland/deno',
].map((full_name, i) => ({
  full_name,
  language: i === 5 ? 'Rust' : 'TypeScript',
  language_color: i === 5 ? '#dea584' : '#509adc',
  stars: 0,
  delta_stars: Math.round(816 / (i + 1)),
  description: '',
}));

export default function Trending(props: WidgetProps) {
  const [period, pick] = usePeriod(props.id);
  if (props.preview) return <Card {...props} period="daily" pick={pick} repos={samples} />;
  return <Live {...props} period={period!} pick={pick} />;
}
type View = WidgetProps & { period: Period; pick: (p: Period) => void };
function Live(props: View) {
  const { data, ...feed } = useTrending(props.period);
  return <Card {...props} {...feed} repos={data?.repos} />;
}

function Card({
  id,
  cols,
  rows,
  period,
  pick,
  repos,
  preview,
  loading = false,
  error = false,
  reload = () => {},
}: View & { repos?: Repository[]; loading?: boolean; error?: boolean; reload?: () => void }) {
  const newTab = useSettings((s) => s.openInNewTab);
  const wide = cols >= 4;
  const tall = rows >= 4;
  const count = (wide ? (tall ? 7 : 4) : tall ? 6 : 2) - (error ? 1 : 0);

  return (
    <WidgetShell className="trending-card flex flex-col gap-1.5 px-3 py-3">
      <div className="flex h-6 shrink-0 items-center gap-1.5">
        {wide && (
          <>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-label="GitHub">
              <path d={BRAND_PATHS.github} />
            </svg>
            <span className="mr-auto text-[13px] font-semibold tracking-tight">Trending</span>
          </>
        )}
        <div
          role="group"
          aria-label={t('trending.period')}
          className={cn('flex rounded-lg bg-[var(--w-soft)] p-0.5', !wide && 'min-w-0 flex-1')}
        >
          {periods.map((p, i) => (
            <button
              key={p}
              data-no-drag
              title={t(`trending.${p}`)}
              aria-label={t(`trending.${p}`)}
              aria-pressed={period === p}
              onClick={() => pick(p)}
              className={cn(
                'rounded-md py-0.5 text-[11px] transition-colors',
                wide ? 'px-2' : 'flex-1',
                period === p
                  ? 'bg-[var(--w-field)] font-semibold'
                  : 'text-[var(--w-muted)] hover:bg-[var(--w-soft)]',
              )}
            >
              {wide
                ? t(`trending.${p}`)
                : (getLang() === 'zh' ? ['日', '周', '月'] : ['D', 'W', 'M'])[i]}
            </button>
          ))}
        </div>
        <FeedActions kind="trending" id={id} loading={loading} reload={reload} />
      </div>
      {!repos ? (
        <FeedStatus error={error} reload={reload} />
      ) : (
        <>
          {error && (
            <span role="status" className="text-[10px]">
              {t('feed.cached')}
            </span>
          )}
          <ol
            key={period}
            data-scroll
            className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            {repos.map((repo) => {
              const [owner, name] = repo.full_name.split('/');
              return (
                <li
                  key={repo.full_name}
                  className="flex min-w-0 items-center"
                  style={{ height: 100 / count + '%' }}
                >
                  <a
                    href={preview ? undefined : 'https://github.com/' + repo.full_name}
                    rel="noopener noreferrer"
                    target={newTab ? '_blank' : undefined}
                    draggable={false}
                    title={repo.full_name + ' · ' + repo.description}
                    className="flex h-full min-w-0 flex-1 flex-col justify-center rounded-lg px-0.5 hover:bg-[var(--w-field)]"
                  >
                    <div className="flex items-center gap-1.5">
                      {wide && (
                        <span
                          title={repo.language}
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: repo.language_color }}
                        />
                      )}
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                        {wide && (
                          <span className="font-normal text-[var(--w-muted)]">{owner} / </span>
                        )}
                        {name}
                      </span>
                      {wide && <Gain n={repo.delta_stars} />}
                    </div>
                    {(tall || !wide) && (
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--w-muted)]">
                        <span className="min-w-0 flex-1 truncate">
                          {wide ? repo.description || repo.language : repo.language || owner}
                        </span>
                        {!wide && <Gain n={repo.delta_stars} />}
                      </div>
                    )}
                  </a>
                  {wide && !preview && (
                    <div className="ml-0.5">
                      <SaveForLater
                        compact
                        url={'https://github.com/' + repo.full_name}
                        title={repo.full_name}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </WidgetShell>
  );
}
function Gain({ n }: { n: number }) {
  return (
    <span
      className="flex shrink-0 items-center gap-1 text-[11.5px] font-semibold tabular-nums"
      title={t('trending.delta')}
    >
      <Star size={12} fill="#ffc24d" color="#ffc24d" />+{n.toLocaleString()}
    </span>
  );
}
