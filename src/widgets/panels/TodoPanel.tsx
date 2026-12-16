/** 待办详情：大列表，可编辑文字、清除已完成。 */
import { useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { useData, type Todo } from '@/store/data';

export default function TodoPanel({ id }: { id: string }) {
  const todos = useData((s) => s.todos);
  const [draft, setDraft] = useState('');
  const open = todos.filter((x) => !x.done);
  const done = todos.filter((x) => x.done);
  const highlight = todos.find((x) => x.id === id);

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    useData.getState().addTodo(text);
    setDraft('');
  };

  return (
    <div className="flex min-h-0 flex-col px-6 pb-6">
      <input
        data-autofocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && add()}
        placeholder={t('todo.placeholder')}
        className="h-11 w-full rounded-[12px] bg-field px-4 text-[14px] outline-none placeholder:text-faint focus:ring-2 focus:ring-accent/40"
      />
      <div className="scroll-thin mt-3 max-h-[52vh] min-h-[160px] overflow-y-auto">
        {highlight && (
          <ul className="rounded-xl bg-accent-soft">
            <Row key={highlight.id} todo={highlight} />
          </ul>
        )}
        {!todos.length && (
          <p className="py-12 text-center text-[13px] text-muted">{t('todo.empty')}</p>
        )}
        <ul>
          {open
            .filter((x) => x.id !== id)
            .map((x) => (
              <Row key={x.id} todo={x} />
            ))}
        </ul>
        {done.length > 0 && (
          <>
            <div className="mt-3 flex items-center justify-between px-2 pb-1 text-[12px] text-muted">
              <span>{t('todo.doneCount', { n: done.length })}</span>
              <button
                onClick={() => useData.getState().clearDoneTodos()}
                className="rounded-md px-1.5 py-0.5 hover:bg-hover hover:text-fg"
              >
                {t('todo.clearDone')}
              </button>
            </div>
            <ul>
              {done
                .filter((x) => x.id !== id)
                .map((x) => (
                  <Row key={x.id} todo={x} />
                ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function Row({ todo }: { todo: Todo }) {
  const [text, setText] = useState(todo.text);
  const commit = () => {
    const v = text.trim();
    if (!v) setText(todo.text);
    else if (v !== todo.text) useData.getState().editTodo(todo.id, v);
  };
  return (
    <li className="group flex items-center gap-3 rounded-[10px] px-2 py-1.5 hover:bg-hover">
      <button
        onClick={() => useData.getState().toggleTodo(todo.id)}
        aria-label={t(todo.done ? 'todo.markUndone' : 'todo.markDone')}
        className={cn(
          'flex size-[20px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors',
          todo.done
            ? 'border-[#34c759] bg-[#34c759] text-white'
            : 'border-faint hover:border-accent',
        )}
      >
        {todo.done && <Check size={12} strokeWidth={3.5} />}
      </button>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        className={cn(
          'min-w-0 flex-1 bg-transparent text-[14px] outline-none',
          todo.done && 'text-faint line-through',
        )}
      />
      <button
        onClick={() => useData.getState().removeTodo(todo.id)}
        aria-label={t('common.delete')}
        className="flex size-7 items-center justify-center rounded-md text-faint opacity-0 hover:bg-[#ff453a]/10 hover:text-[#ff453a] group-hover:opacity-100 focus:opacity-100"
      >
        <Trash2 size={14} />
      </button>
    </li>
  );
}
