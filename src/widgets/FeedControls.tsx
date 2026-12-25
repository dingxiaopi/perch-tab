import { openWidget } from './registry';
import { CloudOff, Maximize2, RefreshCw, RotateCw } from 'lucide-react';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';

export function FeedActions({
  loading,
  reload,
  kind,
  id,
}: {
  loading: boolean;
  reload?: () => void;
  kind: 'trending' | 'hot';
  id: string;
}) {
  const style =
    'grid size-6 shrink-0 place-items-center rounded-full text-[var(--w-muted)] transition-colors hover:bg-[var(--w-field)] hover:text-[var(--w-fg)]';
  return (
    <div data-no-drag className="flex shrink-0">
      {reload && (
        <button
          aria-label={t('common.refresh')}
          title={t('common.refresh')}
          disabled={loading}
          onClick={reload}
          className={style}
        >
          <RefreshCw size={13} className={cn(loading && 'animate-spin')} />
        </button>
      )}
      <button
        className={style}
        onClick={() => openWidget(kind, id)}
        aria-label={t('menu.expand')}
        title={t('menu.expand')}
      >
        <Maximize2 size={13} />
      </button>
    </div>
  );
}

export function FeedStatus({ error, reload }: { error: boolean; reload: () => void }) {
  return (
    <div
      role="status"
      className="flex flex-1 flex-col items-center justify-center gap-1.5 text-[12px] text-[var(--w-muted)]"
    >
      {error ? (
        <>
          <CloudOff size={22} strokeWidth={1.6} aria-hidden />
          {t('hot.failed')}
          <button
            className="flex items-center gap-1.5 rounded-full bg-[var(--w-field)] px-3 py-1 hover:bg-[var(--w-line)]"
            onClick={reload}
          >
            <RotateCw size={12} />
            {t('common.retry')}
          </button>
        </>
      ) : (
        <div
          aria-hidden
          className="flex w-full flex-1 flex-col justify-evenly px-1 motion-safe:animate-pulse"
        >
          {['75%', '56%', '66%'].map((w) => (
            <div key={w} className="flex items-center gap-2">
              <span className="size-3 rounded bg-[var(--w-field)]" />
              <span className="h-2 rounded bg-[var(--w-field)]" style={{ width: w }} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
