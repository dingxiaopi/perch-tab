import { Search, X, SearchX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { t } from '@/i18n';
import { cellsPatch } from '@/lib/freeGrid';
import { findItem } from '@/lib/layout';
import { useDesktop } from '@/store/desktop';
import { useUI, type WidgetDrop } from '@/store/ui';
import type { Group, SiteItem, DesktopItem } from '@/store/types';

export function addToGroup(
  group: Group,
  item: DesktopItem | SiteItem[],
  name: string,
  drop?: WidgetDrop,
) {
  const desk = useDesktop.getState();
  desk.checkpoint();
  if (Array.isArray(item)) desk.addSites(item, group.id);
  else {
    desk.addItem(item, group.id, drop?.index);
    if (drop?.positions) desk.updateGroup(group.id, cellsPatch(drop.positions, !!drop.compact));
  }
  if (desk.activeGroupId !== group.id) desk.setActiveGroup(group.id);
  const after = useDesktop.getState().groups;
  useUI
    .getState()
    .toast(
      Array.isArray(item)
        ? t('batch.success', { n: item.length, group: group.name })
        : t('add.success', { name, group: group.name }),
      {
        label: t('common.undo'),
        run: () => {
          const state = useDesktop.getState();
          if (state.groups === after && state.undoStack.at(-1) === desk.groups) state.undo();
          else {
            const ids = (Array.isArray(item) ? item : [item])
              .filter((it) => findItem(state.groups, it.id) === it)
              .map((it) => it.id);
            if (ids.length) state.removeItems(ids);
          }
        },
      },
    );
}

export function FilterBar<C extends string>({
  categories,
  category,
  onCategory,
  label,
  query,
  onQuery,
  placeholder,
}: {
  categories: readonly C[];
  category: C;
  onCategory: (c: C) => void;
  label: (c: C) => string;
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-6 py-4 max-sm:px-4">
      <div className="flex max-w-full flex-wrap gap-1 max-sm:order-2">
        {categories.map((c) => (
          <button
            key={c}
            aria-pressed={category === c}
            onClick={() => onCategory(c)}
            className={cn(
              'h-8 shrink-0 rounded-[10px] px-2.5 text-[13px] font-medium transition-colors',
              c === category ? 'bg-fg text-panel-solid' : 'text-muted hover:bg-hover hover:text-fg',
            )}
          >
            {label(c)}
          </button>
        ))}
      </div>
      <div className="flex h-9 w-[220px] items-center gap-2 rounded-[11px] bg-field px-3 text-muted ring-accent/30 focus-within:ring-2 max-sm:w-full">
        <Search size={15} />
        <input
          aria-label={placeholder}
          placeholder={placeholder}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-muted"
        />
        {query && (
          <button aria-label={t('add.clear')} onClick={() => onQuery('')} className="hover:text-fg">
            <X size={15} />
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyResults({
  message,
  children,
}: {
  message: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="col-span-full flex min-h-60 flex-col items-center justify-center gap-3 p-4 text-center text-sm text-muted">
      <SearchX size={30} strokeWidth={1.5} />
      <p className="max-w-full break-words">{message}</p>
      {children}
    </div>
  );
}
