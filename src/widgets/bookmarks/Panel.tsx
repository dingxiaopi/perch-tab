import { useState } from 'react';
import { BookMarked, Check, ChevronRight, Folder, Loader2 } from 'lucide-react';
import { SiteIcon } from '@/components/shell/SiteIcon';
import { Button } from '@/components/ui/controls';
import { t as common } from '@/i18n';
import { hostOf } from '@/lib/url';
import { useSettings } from '@/store/settings';
import type { PanelProps } from '../define';
import { useGrowingList } from '../useGrowingList';
import { useWidgetConfig } from '../useWidgetConfig';
import {
  bookmarksConfig,
  requestBookmarks,
  revokeBookmarks,
  ROOT,
  useBookmarks,
  type BookmarkFolder,
} from './data';
import { t } from './messages';

export default function BookmarksPanel({ id }: PanelProps) {
  const [config, set] = useWidgetConfig(bookmarksConfig, id);
  const [current, setCurrent] = useState(config.folder ?? ROOT);
  const { state, retry } = useBookmarks(current);
  const [denied, setDenied] = useState(false);

  if (state === 'loading')
    return (
      <div className="flex h-48 items-center justify-center text-muted">
        <Loader2 className="animate-spin" size={20} />
      </div>
    );
  if (state === 'web')
    return <p className="px-6 py-12 text-center text-[13.5px] text-muted">{t('webOnly')}</p>;
  if (state === 'ask')
    return (
      <div className="flex flex-col items-center gap-3 px-8 pb-8 pt-3 text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent">
          <BookMarked size={24} aria-hidden />
        </span>
        <p className="max-w-[400px] text-[13.5px] leading-relaxed">{t('why')}</p>
        <p className="max-w-[400px] text-[12.5px] leading-relaxed text-muted">{t('privacy')}</p>
        <Button
          autoFocus
          variant="primary"
          className="mt-1"
          onClick={() =>
            void requestBookmarks().then(
              (ok) => setDenied(!ok),
              () => setDenied(true),
            )
          }
        >
          {t('allow')}
        </Button>
        {denied && (
          <p role="status" className="text-[12.5px] text-muted">
            {t('denied')}
          </p>
        )}
      </div>
    );
  if (state === 'failed' || state === 'missing')
    return (
      <div className="flex flex-col items-center gap-3 px-8 py-10 text-[13.5px] text-muted">
        <p role="alert">{t(state)}</p>
        <Button onClick={() => (state === 'missing' ? setCurrent(ROOT) : retry())}>
          {state === 'missing' ? t('choose') : common('common.retry')}
        </Button>
      </div>
    );
  return (
    <Browser
      key={state.id}
      folder={state}
      using={config.folder === state.id}
      onOpen={setCurrent}
      onUse={() => set({ folder: state.id })}
    />
  );
}

function Browser({
  folder,
  using,
  onOpen,
  onUse,
}: {
  folder: BookmarkFolder;
  using: boolean;
  onOpen: (id: string) => void;
  onUse: () => void;
}) {
  const newTab = useSettings((s) => s.openInNewTab);
  const { shown, more } = useGrowingList(folder.entries);
  const name = (x: { id: string; title: string }) =>
    x.title || t(x.id === ROOT ? 'root' : 'untitled');
  return (
    <div className="flex min-h-0 flex-col px-5 pb-4">
      <div className="mb-2 flex shrink-0 items-center gap-2">
        <nav
          aria-label={t('path')}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 text-[13px]"
        >
          {folder.path.map((x) => (
            <span key={x.id} className="flex min-w-0 items-center gap-0.5 text-muted">
              <button
                onClick={() => onOpen(x.id)}
                className="max-w-[140px] truncate rounded-md px-1 py-0.5 hover:bg-hover hover:text-fg"
              >
                {name(x)}
              </button>
              <ChevronRight size={13} className="shrink-0" aria-hidden />
            </span>
          ))}
          <span aria-current="page" className="max-w-[200px] truncate px-1 font-semibold">
            {name(folder)}
          </span>
        </nav>
        {folder.id !== ROOT &&
          (using ? (
            <span className="flex shrink-0 items-center gap-1 text-[12.5px] text-accent">
              <Check size={14} aria-hidden />
              {t('using')}
            </span>
          ) : (
            <Button variant="primary" size="sm" className="shrink-0" onClick={onUse}>
              {t('use')}
            </Button>
          ))}
      </div>
      <ul className="scroll-thin max-h-[52vh] min-h-32 overflow-y-auto overscroll-contain rounded-2xl bg-card p-1">
        {shown.map((item) => (
          <li key={item.id}>
            {item.url ? (
              <a
                href={item.url}
                target={newTab ? '_blank' : undefined}
                rel="noopener noreferrer"
                title={item.url}
                className="flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-hover"
              >
                <span className="size-7 shrink-0" style={{ ['--radius' as string]: '26%' }}>
                  <SiteIcon name={item.title} url={item.url} icon={{ mode: 'auto' }} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13.5px]">{item.title}</span>
                <span className="max-w-[35%] truncate text-[12px] text-muted">
                  {hostOf(item.url)}
                </span>
              </a>
            ) : (
              <button
                onClick={() => onOpen(item.id)}
                aria-label={t('open', { name: name(item) })}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-hover"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-accent-soft text-accent">
                  <Folder size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13.5px]">{name(item)}</span>
                <ChevronRight size={15} className="shrink-0 text-faint" aria-hidden />
              </button>
            )}
          </li>
        ))}
        {more}
        {!shown.length && (
          <li className="py-12 text-center text-[13px] text-muted">{t('empty')}</li>
        )}
      </ul>
      <div className="mt-3 flex shrink-0 items-center gap-3 text-[11.5px] text-muted">
        <span className="flex-1">{t('privacy')}</span>
        <button
          className="shrink-0 hover:text-fg hover:underline"
          onClick={() => void revokeBookmarks().catch(() => {})}
        >
          {t('revoke')}
        </button>
      </div>
    </div>
  );
}
