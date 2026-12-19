/** 待办详情：大列表，可编辑文字、清除已完成。 */
import { dueLabel, RepeatIcon } from '@/components/ui/TodoDue';
import { suggestNotify } from '@/lib/notify';
import { TODO_REPEATS, type TodoRepeat } from '@/lib/todoInput';
import { addQuickTodo, deleteTodos, sortedTodos } from '@/store/widgetActions';
import { useState } from 'react';
import { DatePicker } from '@/components/ui/DatePicker';
import { Button } from '@/components/ui/controls';
import { ymd } from '@/lib/date';
import { CalendarDays, Star, Check, Trash2 } from 'lucide-react';
import { t, type MessageKey } from '@/i18n';
import { cn } from '@/lib/utils';
import { useData, type Todo } from '@/store/data';

export default function TodoPanel({ id }: { id: string }) {
  const todos = useData((s) => s.todos);
  const [scheduling, setScheduling] = useState<{
    id: string;
    date: string;
    time: string;
    repeat?: TodoRepeat;
  }>();
  const [draft, setDraft] = useState('');
  const open = sortedTodos(todos.filter((x) => !x.done));
  const done = todos.filter((x) => x.done);
  const highlight = todos.find((x) => x.id === id);

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    addQuickTodo(text);
    setDraft('');
  };

  const schedule = (todo: Todo) =>
    setScheduling({
      id: todo.id,
      date: todo.due ?? ymd(new Date()),
      time: todo.time ?? '',
      repeat: todo.repeat,
    });
  const task = todos.find((x) => x.id === scheduling?.id);
  if (scheduling && task) {
    const apply = (date?: string) => {
      useData.getState().scheduleTodo(task.id, date, {
        time: scheduling.time || undefined,
        repeat: scheduling.repeat,
      });
      if (date && scheduling.time) suggestNotify();
      setScheduling(undefined);
    };
    return (
      <div className="scroll-thin min-h-0 overflow-y-auto px-5 pb-5">
        <h3 className="mb-3 truncate text-sm font-medium">{task.text}</h3>
        <DatePicker
          value={scheduling.date}
          calendar="solar"
          onChange={(date) => setScheduling({ ...scheduling, date })}
        />
        <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
          <label className="flex h-10 items-center justify-between gap-2 rounded-[11px] bg-field px-3">
            <span className="text-muted">{t('todo.time')}</span>
            <input
              type="time"
              value={scheduling.time}
              onChange={(e) => setScheduling({ ...scheduling, time: e.target.value })}
              className="bg-transparent outline-none"
            />
          </label>
          <label className="flex h-10 items-center justify-between gap-2 rounded-[11px] bg-field px-3">
            <span className="text-muted">{t('todo.repeat')}</span>
            <select
              value={scheduling.repeat ?? ''}
              onChange={(e) =>
                setScheduling({
                  ...scheduling,
                  repeat: (e.target.value || undefined) as TodoRepeat | undefined,
                })
              }
              className="min-w-0 bg-transparent outline-none"
            >
              <option value="">{t('todo.repeat.none')}</option>
              {TODO_REPEATS.map((r) => (
                <option key={r} value={r}>
                  {t(`todo.repeat.${r}` as MessageKey)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {task.due && (
            <Button variant="ghost" onClick={() => apply()}>
              {t('todo.clearDate')}
            </Button>
          )}
          <Button className="ml-auto" onClick={() => setScheduling(undefined)}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={() => apply(scheduling.date)}>
            {t('common.save')}
          </Button>
        </div>
      </div>
    );
  }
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
            <Row onSchedule={schedule} key={highlight.id} todo={highlight} />
          </ul>
        )}
        {!todos.length && (
          <p className="py-12 text-center text-[13px] text-muted">{t('todo.empty')}</p>
        )}
        <ul>
          {open
            .filter((x) => x.id !== id)
            .map((x) => (
              <Row onSchedule={schedule} key={x.id} todo={x} />
            ))}
        </ul>
        {done.length > 0 && (
          <>
            <div className="mt-3 flex items-center justify-between px-2 pb-1 text-[12px] text-muted">
              <span>{t('todo.doneCount', { n: done.length })}</span>
              <button
                onClick={() => deleteTodos()}
                className="rounded-md px-1.5 py-0.5 hover:bg-hover hover:text-fg"
              >
                {t('todo.clearDone')}
              </button>
            </div>
            <ul>
              {done
                .filter((x) => x.id !== id)
                .map((x) => (
                  <Row onSchedule={schedule} key={x.id} todo={x} />
                ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function Row({ todo, onSchedule }: { todo: Todo; onSchedule: (todo: Todo) => void }) {
  const [text, setText] = useState(todo.text);
  const commit = () => {
    const v = text.trim();
    if (!v) setText(todo.text);
    else if (v !== todo.text) useData.getState().editTodo(todo.id, v);
  };
  return (
    <li className="group flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 hover:bg-hover">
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
        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && e.currentTarget.blur()}
        className={cn(
          'min-w-0 flex-1 bg-transparent text-[14px] outline-none',
          todo.done && 'text-faint line-through',
        )}
      />
      <button
        aria-label={t('todo.schedule')}
        title={todo.due ?? t('todo.schedule')}
        onClick={() => onSchedule(todo)}
        className={cn(
          'flex h-7 shrink-0 items-center gap-1 rounded-md px-1 text-xs hover:bg-hover',
          todo.due && !todo.done
            ? todo.due < ymd(new Date())
              ? 'text-red-500'
              : 'text-accent'
            : 'text-muted',
        )}
      >
        <CalendarDays size={14} />
        {dueLabel(todo, ymd(new Date()))}
        <RepeatIcon todo={todo} />
      </button>
      {!todo.done && (
        <button
          aria-label={t(todo.important ? 'todo.unstar' : 'todo.star')}
          title={t(todo.important ? 'todo.unstar' : 'todo.star')}
          aria-pressed={!!todo.important}
          onClick={() => useData.getState().starTodo(todo.id)}
          className={cn(
            'grid size-7 shrink-0 place-items-center rounded-md hover:bg-hover',
            todo.important ? 'text-amber-500' : 'text-faint hover:text-amber-500',
          )}
        >
          <Star size={15} fill={todo.important ? 'currentColor' : 'none'} />
        </button>
      )}
      <button
        onClick={() => deleteTodos(todo.id)}
        aria-label={t('common.delete')}
        className="flex size-7 items-center justify-center rounded-md text-faint [@media(hover:hover)]:opacity-0 hover:bg-[#ff453a]/10 hover:text-[#ff453a] group-hover:opacity-100 focus:opacity-100"
      >
        <Trash2 size={14} />
      </button>
    </li>
  );
}
