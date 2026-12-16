import { openWidget } from './registry';
import { Maximize2, RefreshCw } from 'lucide-react';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';

export function FeedActions({
  loading,
  reload,
  kind,
  id,
}: {
  loading: boolean;
  reload: () => void;
  kind: 'trending' | 'hot';
  id: string;
}) {
  const style =
    'grid size-6 shrink-0 place-items-center rounded-full text-[var(--w-muted)] hover:bg-[var(--w-field)]';
  return (
    <div data-no-drag className="flex shrink-0">
      <button
        aria-label={t('common.refresh')}
        title={t('common.refresh')}
        disabled={loading}
        onClick={reload}
        className={style}
      >
        <RefreshCw size={13} className={cn(loading && 'animate-spin')} />
      </button>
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
      className="flex flex-1 flex-col items-center justify-center gap-2 text-[12px] text-[var(--w-muted)]"
    >
      {error ? (
        <>
          {t('hot.failed')}
          <button className="rounded-full bg-[var(--w-field)] px-3 py-1" onClick={reload}>
            {t('common.retry')}
          </button>
        </>
      ) : (
        <RefreshCw size={16} className="animate-spin" />
      )}
    </div>
  );
}
