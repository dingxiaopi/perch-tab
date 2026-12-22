import { useState } from 'react';
import { BookOpen, Check, Circle, Link2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Button, IconButton, Segmented, TextInput } from '@/components/ui/controls';
import { fmtMonthDayShort } from '@/lib/date';
import { parseSites } from '@/lib/siteBatch';
import { hostOf } from '@/lib/url';
import { cn } from '@/lib/utils';
import { t } from '@/i18n';
import { useData } from '@/store/data';
import { markRead, removeReading, saveForLater } from '@/store/reading';
import { useSettings } from '@/store/settings';
import { SiteIcon } from '@/components/shell/SiteIcon';
import { useGrowingList } from '../useGrowingList';

export default function ReadingPanel() {
  const items = useData((s) => s.reading);
  const newTab = useSettings((s) => s.openInNewTab);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [edit, setEdit] = useState<{ url: string; title: string }>();
  const rename = () => {
    const title = edit?.title.trim();
    if (!title || !edit) return;
    useData.setState((s) => ({
      reading: s.reading.map((x) => (x.url === edit.url ? { ...x, title } : x)),
    }));
    setEdit(undefined);
  };
  const [filter, setFilter] = useState<'unread' | 'read' | 'all'>('all');
  const unread = items.filter((x) => !x.read).length;
  const matched = items.filter(
    (x) =>
      (filter === 'all' || x.read === (filter === 'read')) &&
      (x.title + ' ' + x.url).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const { shown, more } = useGrowingList(matched);
  const add = () => {
    const { entries } = parseSites(draft);
    if (!entries.length) {
      setInvalid(true);
      return;
    }
    saveForLater(entries);
    setQuery('');
    setFilter('all');
    setDraft('');
  };
  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-3 overflow-auto px-5 pb-5">
      <div className="flex shrink-0 items-center gap-2">
        <TextInput
          className="min-w-0 flex-1"
          leading={<Link2 size={16} />}
          value={draft}
          onChange={(e) => {
            setInvalid(false);
            setDraft(e.target.value);
          }}
          onPaste={(e) => {
            const paste = e.clipboardData.getData('text');
            if (!/[\r\n]/.test(paste)) return;
            e.preventDefault();
            const input = e.currentTarget;
            input.setRangeText(
              paste.replace(/[\r\n]+/g, ' '),
              input.selectionStart ?? 0,
              input.selectionEnd ?? 0,
              'end',
            );
            setDraft(input.value);
            setInvalid(false);
          }}
          placeholder={t('reading.paste')}
          aria-label={t('reading.paste')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) add();
          }}
        />
        <Button variant="primary" disabled={!draft.trim()} onClick={add}>
          <Plus size={15} />
          {t('common.add')}
        </Button>
      </div>
      {invalid && (
        <p role="alert" className="text-xs text-red-500">
          {t('reading.invalid')}
        </p>
      )}
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('reading.all') + ' ' + items.length },
            { value: 'unread', label: t('reading.unread') + ' ' + unread },
            { value: 'read', label: t('reading.read') + ' ' + (items.length - unread) },
          ]}
        />
        <label className="flex h-8 min-w-36 flex-1 items-center gap-2 rounded-lg bg-field px-2 text-muted focus-within:ring-2 focus-within:ring-accent/40">
          <Search size={14} />
          <input
            type="search"
            aria-label={t('reading.search')}
            placeholder={t('reading.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none"
          />
        </label>
      </div>
      <ul className="scroll-thin min-h-32 max-h-[50vh] divide-y divide-line overflow-y-auto overscroll-contain rounded-2xl bg-card p-1">
        {shown.map((item) =>
          edit?.url === item.url ? (
            <li key={item.url} className="flex items-center gap-1 px-2 py-3">
              <TextInput
                autoFocus
                aria-label={t('reading.rename')}
                className="min-w-0 flex-1"
                value={edit.title}
                onChange={(e) => setEdit({ ...edit, title: e.target.value })}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    setEdit(undefined);
                  }
                  if (e.key === 'Enter') rename();
                }}
              />
              <IconButton label={t('common.save')} disabled={!edit.title.trim()} onClick={rename}>
                <Check size={16} />
              </IconButton>
              <IconButton label={t('common.cancel')} onClick={() => setEdit(undefined)}>
                <X size={16} />
              </IconButton>
            </li>
          ) : (
            <li key={item.url} className="flex items-center gap-1 rounded-xl px-2 hover:bg-hover">
              <a
                className="flex min-w-0 flex-1 items-center gap-3 py-3"
                href={item.url}
                title={item.url}
                target={newTab ? '_blank' : undefined}
                rel="noopener noreferrer"
              >
                <span className="size-8 shrink-0 max-[430px]:hidden">
                  <SiteIcon name={hostOf(item.url)} url={item.url} icon={{ mode: 'text' }} />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span
                    className={cn(
                      'truncate text-sm font-medium hover:text-accent',
                      item.read && 'text-muted',
                    )}
                  >
                    {item.title}
                  </span>
                  <span className="truncate text-[11.5px] text-muted">
                    {hostOf(item.url)}
                    {item.savedAt > 0 && ' · ' + fmtMonthDayShort(new Date(item.savedAt))}
                  </span>
                </span>
              </a>
              <IconButton
                label={t(item.read ? 'reading.markUnread' : 'reading.markRead')}
                onClick={() => markRead(item.url, !item.read)}
              >
                {item.read ? <Check size={17} className="text-accent" /> : <Circle size={16} />}
              </IconButton>
              <IconButton
                label={t('reading.rename')}
                onClick={() => setEdit({ url: item.url, title: item.title })}
              >
                <Pencil size={14} />
              </IconButton>
              <IconButton
                label={t('reading.remove')}
                onClick={() => removeReading(item.url)}
                className="hover:text-red-500"
              >
                <Trash2 size={15} />
              </IconButton>
            </li>
          ),
        )}
        {more}
        {!shown.length && (
          <li className="flex flex-col items-center gap-3 py-10 text-center text-[13px] text-muted">
            <BookOpen size={26} />
            {t(
              !items.length
                ? 'reading.empty'
                : !query && filter === 'unread'
                  ? 'reading.finished'
                  : 'reading.noMatch',
            )}
          </li>
        )}
      </ul>
      <p className="text-center text-xs text-muted">{t('reading.local')}</p>
    </div>
  );
}
