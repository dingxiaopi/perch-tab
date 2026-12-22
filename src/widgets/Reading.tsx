import { Bookmark, Check, Maximize2, Plus } from 'lucide-react';
import { getLang, t } from '@/i18n';
import { hostOf } from '@/lib/url';
import { useData } from '@/store/data';
import { markRead, openReading } from '@/store/reading';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { useGrowingList } from './useGrowingList';

export default function Reading({ preview, cols }: WidgetProps) {
  const saved = useData((s) => s.reading);
  const newTab = useSettings((s) => s.openInNewTab);
  const items = preview
    ? [
        { title: t('reading.sample1'), url: 'https://example.org' },
        { title: t('reading.sample2'), url: 'https://example.com' },
        { title: t('reading.sample3'), url: 'https://example.net' },
      ]
    : saved.filter((x) => !x.read);
  const { shown, more } = useGrowingList(items);
  return (
    <WidgetShell className="reading-card paper-card flex flex-col px-2 py-2.5">
      <div className="flex shrink-0 items-center gap-1 px-1 pb-1.5">
        {(cols >= 4 || getLang() === 'zh') && (
          <Bookmark size={16} fill="currentColor" className="shrink-0 text-[#e46a43]" />
        )}
        <span className="truncate text-[13px] font-bold">{t('reading.title')}</span>
        <span className="rounded-full bg-[#c9502b] px-1.5 text-[11px] font-semibold text-white tabular-nums">
          {items.length}
        </span>
        <button
          data-no-drag
          onClick={openReading}
          aria-label={t('reading.view')}
          title={t('reading.view')}
          className="ml-auto grid h-6 w-5 shrink-0 place-items-center rounded-full text-[var(--w-muted)] hover:bg-[var(--w-field)]"
        >
          <Maximize2 size={13} />
        </button>
      </div>
      {items.length ? (
        <ul data-scroll className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {shown.map((item) => (
            <li
              key={item.url}
              className="flex h-[33.333%] min-h-[34px] max-h-10 items-center gap-1 border-t border-[var(--w-line)] pl-1.5 pr-1 hover:bg-[var(--w-soft)]"
            >
              <a
                title={item.title}
                className="min-w-0 flex-1 truncate text-[12.5px] hover:underline"
                draggable={false}
                href={preview ? undefined : item.url}
                rel="noopener noreferrer"
                target={newTab ? '_blank' : undefined}
              >
                {item.title}
              </a>
              {cols >= 4 && (
                <span className="max-w-[35%] truncate text-[11px] text-[var(--w-muted)]">
                  {hostOf(item.url)}
                </span>
              )}
              <button
                data-no-drag
                aria-label={t('reading.markRead')}
                title={t('reading.markRead')}
                onClick={() => markRead(item.url, true)}
                className="grid size-[17px] shrink-0 place-items-center rounded-full border border-current text-[var(--w-faint)] hover:bg-[#13866c] hover:text-white"
              >
                <Check size={11} />
              </button>
            </li>
          ))}
          {more}
        </ul>
      ) : (
        <button
          onClick={openReading}
          className="mx-auto flex flex-1 flex-col items-center justify-center gap-2 px-2 text-xs text-[var(--w-muted)]"
        >
          <span className="grid size-9 place-items-center rounded-full bg-[#dc6c47]/15 text-[#e46a43]">
            {saved.length ? <Check size={17} /> : <Plus size={18} />}
          </span>
          {t(saved.length ? 'reading.finished' : 'reading.empty')}
        </button>
      )}
    </WidgetShell>
  );
}
