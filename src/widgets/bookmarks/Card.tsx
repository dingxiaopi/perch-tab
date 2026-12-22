import { BookMarked, Folder } from 'lucide-react';
import { SiteIcon } from '@/components/shell/SiteIcon';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useGrowingList } from '../useGrowingList';
import { useWidgetConfig } from '../useWidgetConfig';
import { bookmarksConfig, useBookmarks, type BookmarkEntry } from './data';
import { t } from './messages';

const GLASS =
  'radial-gradient(ellipse at 0% 0%, #b9843ab0, transparent 65%), linear-gradient(150deg, #4a3518f0, #21180ef4)';

const samples = (): BookmarkEntry[] =>
  (['sample1', 'sample2', 'sample3', 'sample4', 'sample5'] as const).map((key, i) => ({
    id: key,
    title: t(key),
    url: `https://example.${['com', 'org', 'net', 'edu', 'io'][i]}/`,
  }));

export default function BookmarksCard({ id, cols, preview }: WidgetProps) {
  const [config] = useWidgetConfig(bookmarksConfig, id);
  const { state } = useBookmarks(config.folder, !preview && !!config.folder);
  const newTab = useSettings((s) => s.openInNewTab);
  const folder = typeof state === 'object' ? state : undefined;
  const { shown, more } = useGrowingList(preview ? samples() : (folder?.entries ?? []));

  if (!preview && !folder) {
    // 还没读到内容时不闪提示
    const waiting = config.folder && state === 'loading';
    return (
      <WidgetShell
        glass={GLASS}
        className="flex flex-col items-center justify-center gap-2 p-3 text-center text-[12px] text-[var(--w-muted)]"
      >
        {!waiting && (
          <>
            <BookMarked size={24} strokeWidth={1.6} aria-hidden />
            {t(
              !config.folder || state === 'ask'
                ? 'choose'
                : state === 'missing'
                  ? 'missing'
                  : state === 'web'
                    ? 'webOnly'
                    : 'failed',
            )}
          </>
        )}
      </WidgetShell>
    );
  }

  return (
    <WidgetShell glass={GLASS} className="flex flex-col">
      <div className="flex shrink-0 items-center gap-1.5 px-3.5 pb-1 pt-2.5">
        <BookMarked size={14} className="shrink-0 text-[#ffd48a]" aria-hidden />
        <span className="truncate text-[13px] font-semibold">
          {preview ? t('name') : folder!.title || t('root')}
        </span>
      </div>
      {shown.length ? (
        <ul
          data-scroll
          className={cn(
            'scroll-none grid min-h-0 flex-1 auto-rows-max content-start overflow-y-auto overscroll-contain px-2 pb-2',
            cols >= 4 && 'grid-cols-2 gap-x-1',
          )}
        >
          {shown.map((item) => (
            <li key={item.id} className="min-w-0">
              {item.url ? (
                <a
                  href={preview ? undefined : item.url}
                  target={newTab ? '_blank' : undefined}
                  rel="noopener noreferrer"
                  draggable={false}
                  title={item.title}
                  className="flex h-[27px] min-w-0 items-center gap-2 rounded-lg px-1.5 text-[12.5px] hover:bg-[var(--w-field)]"
                >
                  <span className="size-[17px] shrink-0" style={{ ['--radius' as string]: '26%' }}>
                    <SiteIcon
                      name={item.title}
                      url={item.url}
                      icon={{ mode: preview ? 'text' : 'auto' }}
                    />
                  </span>
                  <span className="truncate">{item.title}</span>
                </a>
              ) : (
                // 点文件夹会打开详情，在里面继续浏览
                <span
                  title={item.title}
                  className="flex h-[27px] min-w-0 items-center gap-2 rounded-lg px-1.5 text-[12.5px] text-[var(--w-muted)] hover:bg-[var(--w-field)]"
                >
                  <Folder size={16} className="shrink-0" aria-hidden />
                  <span className="truncate">{item.title || t('untitled')}</span>
                </span>
              )}
            </li>
          ))}
          {more}
        </ul>
      ) : (
        <p className="grid flex-1 place-items-center px-3 pb-3 text-center text-[12px] text-[var(--w-muted)]">
          {t('empty')}
        </p>
      )}
    </WidgetShell>
  );
}
