import { useRef, useState } from 'react';
import { ArrowUp, Check, ClipboardList, Copy, Pencil, Trash2 } from 'lucide-react';
import { Button, IconButton, TextInput } from '@/components/ui/controls';
import { t as common } from '@/i18n';
import { uid } from '@/lib/utils';
import { useUI } from '@/store/ui';
import type { PanelProps } from '../define';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import {
  MAX_LABEL,
  MAX_SNIPPETS,
  MAX_TEXT,
  moveUp,
  snippetName,
  snippetsConfig,
  type Snippet,
} from './data';
import { t } from './messages';

const blank = { id: '', label: '', text: '' };

export default function SnippetsPanel({ id }: PanelProps) {
  const [config, set] = useWidgetConfig(snippetsConfig, id);
  // id 为空是新增，否则是在编辑那一条
  const [draft, setDraft] = useState<Snippet>(blank);
  const { copied, copy } = useCopy();
  const field = useRef<HTMLTextAreaElement>(null);
  const editing = config.items.find((x) => x.id === draft.id);
  const full = !editing && config.items.length >= MAX_SNIPPETS;

  function save() {
    if (!draft.text.trim() || full) return;
    const next = { ...draft, label: draft.label.trim() };
    set((c) => ({
      items: editing
        ? c.items.map((x) => (x.id === draft.id ? next : x))
        : [...c.items, { ...next, id: uid('sn') }],
    }));
    setDraft(blank);
    field.current?.focus();
  }
  function remove(item: Snippet, index: number) {
    set((c) => ({ items: c.items.filter((x) => x.id !== item.id) }));
    if (draft.id === item.id) setDraft(blank);
    useUI.getState().toast(t('removed', { name: snippetName(item) }), {
      label: common('common.undo'),
      run: () =>
        set((c) =>
          c.items.some((x) => x.id === item.id) ? c : { items: c.items.toSpliced(index, 0, item) },
        ),
    });
  }

  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-3 overflow-y-auto px-6 pb-6 pt-1">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-2 rounded-2xl bg-card p-3"
      >
        {editing && (
          <p className="text-[12.5px] font-medium text-accent">
            {t('editing', { name: snippetName(editing) })}
          </p>
        )}
        <TextInput
          value={draft.label}
          onChange={(e) => setDraft({ ...draft, label: e.target.value })}
          maxLength={MAX_LABEL}
          disabled={full}
          placeholder={full ? t('limit', { n: MAX_SNIPPETS }) : t('label')}
          aria-label={t('label')}
        />
        <textarea
          ref={field}
          data-autofocus
          rows={3}
          value={draft.text}
          onChange={(e) => setDraft({ ...draft, text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              save();
            }
          }}
          maxLength={MAX_TEXT}
          disabled={full}
          placeholder={t('text')}
          aria-label={t('text')}
          className="scroll-thin resize-y rounded-[12px] bg-field px-3 py-2 text-[14px] outline-none placeholder:text-faint focus:ring-2 focus:ring-accent/40"
        />
        <div className="flex justify-end gap-2">
          {editing && <Button onClick={() => setDraft(blank)}>{common('common.cancel')}</Button>}
          <Button type="submit" variant="primary" disabled={full || !draft.text.trim()}>
            {common(editing ? 'common.save' : 'common.add')}
          </Button>
        </div>
      </form>

      {config.items.length ? (
        <ul className="divide-y divide-line rounded-2xl bg-card px-1">
          {config.items.map((item, i) => {
            const name = snippetName(item);
            return (
              <li key={item.id} className="flex items-center gap-1 py-1 pr-1">
                <button
                  onClick={() => void copy(item.text, item.id)}
                  aria-label={t('copy', { name })}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2.5 py-1.5 text-left hover:bg-hover"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{name}</span>
                    {item.label && (
                      <span className="block truncate text-[12px] text-muted">{item.text}</span>
                    )}
                  </span>
                  {copied === item.id ? (
                    <Check size={15} className="shrink-0 text-accent" aria-hidden />
                  ) : (
                    <Copy size={14} className="shrink-0 text-faint" aria-hidden />
                  )}
                </button>
                <IconButton
                  label={t('up', { name })}
                  disabled={i === 0}
                  onClick={() => set((c) => ({ items: moveUp(c.items, item.id) }))}
                >
                  <ArrowUp size={15} />
                </IconButton>
                <IconButton
                  label={t('edit', { name })}
                  onClick={() => {
                    setDraft(item);
                    field.current?.focus();
                  }}
                >
                  <Pencil size={14} />
                </IconButton>
                <IconButton label={t('remove', { name })} onClick={() => remove(item, i)}>
                  <Trash2 size={15} />
                </IconButton>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-2 py-6 text-[13px] text-muted">
          <ClipboardList size={30} strokeWidth={1.5} aria-hidden />
          {t('empty')}
        </div>
      )}
      <span role="status" className="sr-only">
        {copied && t('copied')}
      </span>
      <p className="text-[11.5px] leading-relaxed text-muted">{t('hint')}</p>
    </div>
  );
}
