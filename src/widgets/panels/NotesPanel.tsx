import { useRef, useState } from 'react';
import { AlignJustify, CalendarPlus, Copy, ExternalLink, List, ListPlus } from 'lucide-react';
import { t } from '@/i18n';
import { fmtDate } from '@/lib/date';
import { linksIn } from '@/lib/url';
import { useUI } from '@/store/ui';
import { useData } from '@/store/data';
import { PALETTE, NoteColors, ruledPaper } from '../Notes';
import type { PanelProps } from '../registry';

// 输入法和粘贴刚结束时，React 的选区事件可能还没触发。编辑命令直接读取光标。
function readCursor(area: HTMLTextAreaElement) {
  const { value: text, selectionStart: start, selectionEnd: end } = area;
  const selected = text.slice(start, end);
  const first = text.slice(0, start).lastIndexOf('\n') + 1;
  const next = text.indexOf('\n', end > start && text[end - 1] === '\n' ? end - 1 : end);
  const last = next < 0 ? text.length : next;
  const lines = text.slice(first, last);
  const task = (selected || lines)
    .replace(/^[ \t]*[-•·*][ \t]+/gm, '')
    .trim()
    .replace(/\n+/g, ' ');
  return { start, end, selected, first, last, lines, task };
}

export default function NotesPanel({ id }: PanelProps) {
  const note = useData((s) => s.notes[id]);
  const color = note?.color ?? 'yellow';
  const p = PALETTE[color] ?? PALETTE.yellow;
  const text = note?.text ?? '';
  const ruled = note?.ruled !== false;
  const links = linksIn(text);
  const input = useRef<HTMLTextAreaElement>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const selected = text.slice(selection.start, selection.end);
  const sync = (area: HTMLTextAreaElement) =>
    setSelection({ start: area.selectionStart, end: area.selectionEnd });
  const save = (value: string) => useData.getState().setNote(id, { text: value });
  const replace = (from: number, to: number, value: string, select = false) => {
    const area = input.current!;
    area.focus();
    area.setRangeText(value, from, to, select ? 'select' : 'end');
    save(area.value);
    setSelection({ start: area.selectionStart, end: area.selectionEnd });
  };
  const bullets = () => {
    const { lines, first, last, selected, start } = readCursor(input.current!);
    const parts = lines.split('\n');
    const remove = parts.every((line) => line.startsWith('• '));
    const result = parts
      .map((line) => (remove ? line.slice(2) : line.startsWith('• ') ? line : '• ' + line))
      .join('\n');
    replace(first, last, result, !!selected);
    if (!selected) {
      const pos = Math.max(first, start + result.length - lines.length);
      input.current!.setSelectionRange(pos, pos);
      setSelection({ start: pos, end: pos });
    }
  };
  const makeTodo = () => {
    const { task } = readCursor(input.current!);
    if (!task) {
      useUI.getState().toast(t('notes.todoLine'));
      input.current?.focus();
      return;
    }
    const todoId = useData.getState().addTodo(task);
    useUI.getState().toast(t('notes.todoAdded'), {
      label: t('common.undo'),
      run: () => useData.getState().removeTodo(todoId),
    });
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(readCursor(input.current!).selected || text);
      useUI.getState().toast(t('common.copied'));
    } catch {
      useUI.getState().toast(t('menu.copyFailed'));
    }
  };
  const action =
    'grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-fg aria-pressed:bg-accent-soft aria-pressed:text-accent disabled:opacity-40';
  const copyLabel = t(selected ? 'notes.copySelected' : 'notes.copyAll');
  return (
    <div className="flex min-h-0 flex-col gap-3 px-5 pb-5 max-sm:px-3">
      <div className="flex shrink-0 items-center gap-1">
        <button
          title={t('notes.list')}
          aria-label={t('notes.list')}
          onClick={bullets}
          className={action}
        >
          <List size={17} />
        </button>
        <button
          title={t('notes.date')}
          aria-label={t('notes.date')}
          onClick={() => {
            const { start, end } = readCursor(input.current!);
            replace(start, end, fmtDate(new Date()));
          }}
          className={action}
        >
          <CalendarPlus size={16} />
        </button>
        <button
          title={t('notes.wrap')}
          aria-label={t('notes.wrap')}
          aria-pressed={ruled}
          onClick={() => useData.getState().setNote(id, { ruled: !ruled })}
          className={action}
        >
          <AlignJustify size={16} />
        </button>
        <button
          title={copyLabel}
          aria-label={copyLabel}
          onClick={() => void copy()}
          disabled={!text}
          className={action}
        >
          <Copy size={15} />
        </button>
        <button
          title={t('notes.todoLine')}
          onClick={makeTodo}
          disabled={!text.trim()}
          className="ml-auto flex h-8 shrink-0 items-center gap-1 rounded-[10px] bg-accent-soft px-3 text-xs font-medium text-accent hover:bg-hover disabled:opacity-45 max-sm:px-2"
        >
          <ListPlus size={16} />
          {t('notes.todo')}
        </button>
      </div>
      <div
        className="flex min-h-0 flex-col overflow-hidden rounded-[16px]"
        style={{ background: p.bg, color: p.fg }}
      >
        <textarea
          ref={input}
          data-autofocus
          aria-label={t('widget.notes.name')}
          value={text}
          onChange={(e) => {
            sync(e.currentTarget);
            save(e.currentTarget.value);
          }}
          onSelect={(e) => sync(e.currentTarget)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.key !== 'Enter' || e.shiftKey) return;
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              makeTodo();
              return;
            }
            const { selected, lines, start, end, first, last } = readCursor(e.currentTarget);
            if (!selected && lines.startsWith('• ') && start >= first + 2) {
              e.preventDefault();
              if (!lines.slice(2).trim()) replace(first, last, '');
              else replace(start, end, '\n• ');
            }
          }}
          placeholder={t('notes.placeholder')}
          className="scroll-thin h-[48vh] min-h-0 w-full resize-none overflow-y-auto overscroll-contain bg-transparent px-5 py-4 text-[15px] leading-[28px] outline-none placeholder:text-current placeholder:opacity-50"
          style={ruledPaper(ruled, 28, 16)}
        />
      </div>
      {links.length > 0 && (
        <ul
          aria-label={t('notes.links')}
          className="scroll-thin flex max-h-[68px] shrink-0 flex-wrap gap-1.5 overflow-y-auto px-1"
        >
          {links.map((url) => (
            <li key={url} className="min-w-0 max-w-full">
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                title={url}
                className="flex h-[30px] items-center gap-1.5 rounded-full bg-accent-soft px-3 text-[12px] text-accent hover:bg-hover"
              >
                <ExternalLink size={12} className="shrink-0" aria-hidden />
                <span className="max-w-[240px] truncate">{url.replace(/^https?:\/\//i, '')}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2 px-1">
        <NoteColors id={id} color={color} />
        <span className="ml-auto text-[12px] text-muted tabular-nums">
          {t(selected ? 'notes.selected' : 'notes.chars', {
            n: Array.from(selected || text).length,
          })}
        </span>
      </div>
    </div>
  );
}
