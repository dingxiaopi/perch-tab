/** 待办详情：大列表，可编辑文字、清除已完成。 */
import { dueLabel, RepeatIcon } from '@/components/ui/TodoDue';
import { suggestNotify } from '@/lib/notify';
import { TODO_REPEATS, type TodoRepeat } from '@/lib/todoInput';
import { addQuickTodo, deleteTodos, sortedTodos } from '@/store/widgetActions';
import { useRef, useState } from 'react';
import { useDoneTodos } from '../useDoneTodos';
import { useNow } from '@/lib/hooks';
import { DatePicker } from '@/components/ui/DatePicker';
import { Button } from '@/components/ui/controls';
import { GrowingText } from '@/components/ui/GrowingText';
import { TodoSteps } from './TodoSteps';
import { ymd } from '@/lib/date';
import {
  CalendarDays,
  Star,
  Check,
  Trash2,
  ArrowUp,
  ChevronDown,
  ListTree,
  Plus,
} from 'lucide-react';
import { t, type MessageKey } from '@/i18n';
import { stepCount } from '@/lib/todoSteps';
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
  const { done, hidden, showMore } = useDoneTodos(todos, 50);
  const now = useNow(60000);
  const today = ymd(now);
  const [filter, setFilter] = useState<'all' | 'today' | 'important'>('all');
  const [expanded, setExpanded] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const groups = {
    all: open,
    today: open.filter((x) => x.due === today),
    important: open.filter((x) => x.important),
  };
  const visible = groups[filter];
  const highlight =
    filter === 'all' ? todos.find((x) => x.id === id && (!x.done || expanded)) : undefined;

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    addQuickTodo(text);
    setDraft('');
    setFilter('all');
    input.current?.focus();
    list.current?.scrollTo({ top: 0 });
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
        <div className="mb-3 flex gap-2">
          {(
            [
              ['world.tomorrow', 1],
              ['todo.nextWeek', 8 - (now.getDay() || 7)],
            ] as const
          ).map(([label, delta]) => {
            const date = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + delta));
            return (
              <button
                key={label}
                aria-pressed={scheduling.date === date}
                className="rounded-full bg-field px-3 py-1.5 text-xs font-medium hover:bg-hover aria-pressed:text-accent aria-pressed:bg-accent-soft"
                onClick={() => setScheduling({ ...scheduling, date })}
              >
                {t(label)}
              </button>
            );
          })}
        </div>
        <DatePicker
          value={scheduling.date}
          calendar="solar"
          onChange={(date) => setScheduling({ ...scheduling, date })}
        />
        <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] max-[460px]:grid-cols-1">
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
    <div className="flex min-h-0 flex-col px-6 pb-5 max-sm:px-3">
      <div className="flex h-11 shrink-0 items-center gap-2 rounded-[14px] bg-card pl-3 pr-2 ring-1 ring-line focus-within:ring-2 focus-within:ring-accent/40">
        <Plus size={16} className="shrink-0 text-muted" />
        <input
          ref={input}
          data-autofocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && add()}
          placeholder={t('todo.placeholder')}
          className="h-full min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
        />
        <button
          onClick={add}
          disabled={!draft.trim()}
          aria-label={t('common.add')}
          className="grid size-7 place-items-center rounded-[9px] bg-accent text-white disabled:bg-field disabled:text-faint"
        >
          <ArrowUp size={16} />
        </button>
      </div>
      <div className="my-3 flex shrink-0 items-center gap-1 rounded-xl bg-field p-1">
        {(['all', 'today', 'important'] as const).map((key) => (
          <button
            key={key}
            aria-label={t(`todo.${key}`)}
            aria-pressed={key === filter}
            onClick={() => setFilter(key)}
            className="flex flex-1 items-center justify-center gap-1 rounded-[9px] py-1.5 text-[13px] font-medium text-muted transition-colors hover:text-fg aria-pressed:bg-card aria-pressed:text-accent aria-pressed:shadow-sm"
          >
            {t(`todo.${key}`)}
            <span className="text-[11px] tabular-nums opacity-75">{groups[key].length}</span>
          </button>
        ))}
      </div>
      <div
        ref={list}
        key={filter}
        className="scroll-thin max-h-[52vh] min-h-0 overflow-y-auto overscroll-contain"
      >
        {highlight && (
          <ul className="rounded-xl bg-accent-soft">
            <Row onSchedule={schedule} key={highlight.id} todo={highlight} expanded />
          </ul>
        )}
        {(!todos.length || (!visible.length && filter !== 'all')) && (
          <p className="py-12 text-center text-[13px] text-muted">
            {t(
              filter === 'all'
                ? 'todo.empty'
                : filter === 'today'
                  ? 'todo.noneToday'
                  : 'todo.noneImportant',
            )}
          </p>
        )}
        <ul className="divide-y divide-line rounded-2xl bg-card px-1 py-0.5 empty:hidden">
          {visible
            .filter((x) => x.id !== highlight?.id)
            .map((x) => (
              <Row onSchedule={schedule} key={x.id} todo={x} />
            ))}
        </ul>
        {filter === 'all' && done.length > 0 && (
          <>
            <div className="mt-3 flex items-center justify-between px-2 pb-1 text-[12px] text-muted">
              <button
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-1 py-1 hover:text-fg"
              >
                <ChevronDown
                  size={14}
                  className={cn('transition-transform', !expanded && '-rotate-90')}
                />
                {t('todo.doneCount', { n: done.length + hidden })}
              </button>
              <button
                onClick={() => deleteTodos()}
                className="rounded-md px-1.5 py-0.5 hover:bg-hover hover:text-fg"
              >
                {t('todo.clearDone')}
              </button>
            </div>
            <ul hidden={!expanded}>
              {done
                .filter((x) => x.id !== highlight?.id)
                .map((x) => (
                  <Row onSchedule={schedule} key={x.id} todo={x} />
                ))}
            </ul>
            {expanded && hidden > 0 && (
              <button
                onClick={showMore}
                className="mx-auto mt-1 block rounded-lg px-3 py-1.5 text-[12px] text-muted hover:bg-hover hover:text-fg"
              >
                {t('todo.showMoreDone', { n: hidden })}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Row({
  todo,
  expanded,
  onSchedule,
}: {
  todo: Todo;
  /** 从别处点进来的那条，有子任务时直接展开 */
  expanded?: boolean;
  onSchedule: (todo: Todo) => void;
}) {
  const [open, setOpen] = useState(!!expanded && !!todo.steps);
  const steps = stepCount(todo);
  return (
    <li className="rounded-[10px] hover:bg-hover focus-within:bg-soft">
      <div className="group flex items-center gap-1.5 px-2 py-2 max-sm:grid max-sm:grid-cols-[20px_minmax(0,1fr)_auto_auto_auto_auto] max-sm:gap-1">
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
        <GrowingText
          value={todo.text}
          label={t('todo.text')}
          onSave={(text) => useData.getState().editTodo(todo.id, text)}
          className={cn('text-[14px]', todo.done && 'text-faint line-through')}
        />
        <button
          aria-label={steps ? t('todo.stepCount', steps) : t('todo.steps')}
          title={t('todo.steps')}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={cn(
            'flex h-7 shrink-0 items-center gap-1 rounded-lg px-1.5 text-xs tabular-nums hover:bg-hover hover:text-fg',
            steps ? 'text-muted' : 'text-faint',
          )}
        >
          <ListTree size={14} />
          {steps && `${steps.done}/${steps.total}`}
        </button>
        <button
          aria-label={t('todo.schedule')}
          title={todo.due ?? t('todo.schedule')}
          onClick={() => onSchedule(todo)}
          className={cn(
            'flex h-7 shrink-0 items-center gap-1 rounded-lg px-1.5 text-xs hover:bg-hover',
            todo.due &&
              'bg-soft max-sm:col-start-2 max-sm:col-end-7 max-sm:row-start-2 max-sm:justify-self-start',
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
          className="flex size-7 items-center justify-center rounded-md text-faint max-sm:col-start-6 max-sm:row-start-1 [@media(hover:hover)]:opacity-0 hover:bg-[#ff453a]/10 hover:text-[#ff453a] group-hover:opacity-100 focus:opacity-100"
        >
          <Trash2 size={14} />
        </button>
      </div>
      {open && <TodoSteps todo={todo} />}
    </li>
  );
}
