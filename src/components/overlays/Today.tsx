/** 今日：到期的待办、未来一周、最近的项目、专注和稍后读，放在一屏里。 */
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ListChecks,
  NotebookPen,
  Check,
  CornerDownRight,
  PanelsTopLeft,
  Plus,
  Shuffle,
} from 'lucide-react';
import { FocusHistory } from '@/components/ui/FocusHistory';
import { IconButton } from '@/components/ui/controls';
import { Modal } from '@/components/ui/Modal';
import { StepCount } from '@/components/ui/StepCount';
import { dueLabel, RepeatIcon } from '@/components/ui/TodoDue';
import { t } from '@/i18n';
import { fmtDate, fmtMonthDayShort, fmtWeekday, fmtWeekdayShort, parseYmd, ymd } from '@/lib/date';
import { useNow } from '@/lib/hooks';
import { projectTodos } from '@/lib/projects';
import { parseTodoInput } from '@/lib/todoInput';
import { hostOf } from '@/lib/url';
import { cn } from '@/lib/utils';
import { useData, type Todo } from '@/store/data';
import { useProjects } from '@/store/projects';
import { useSubscribedEvents } from '@/store/calendars';
import { markRead } from '@/store/reading';
import { useUI } from '@/store/ui';
import { addQuickTodo, sortedTodos } from '@/store/widgetActions';
import HabitsToday from '@/widgets/habit/Today';
import { useCalendarEvents } from '@/widgets/useCalendarEvents';

const shiftDay = (day: string, n: number) => {
  const d = parseYmd(day);
  return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};
const byTime = (a: Todo, b: Todo) => (a.time ?? '99').localeCompare(b.time ?? '99');

export default function Today() {
  const close = useUI((s) => s.closeModal);
  const today = ymd(useNow(60_000));
  const date = parseYmd(today);
  const todos = useData((s) => s.todos);
  const overdue = todos
    .filter((x) => !x.done && x.due && x.due < today)
    .sort((a, b) => a.due!.localeCompare(b.due!));
  const tasks = sortedTodos(todos.filter((x) => x.due === today).sort(byTime));

  return (
    <Modal
      onClose={close}
      title={fmtDate(date)}
      subtitle={fmtWeekday(date)}
      width={860}
      headerExtra={
        <button
          onClick={() =>
            useUI.getState().openModal({ type: 'widget', kind: 'review', id: 'review' })
          }
          className="flex shrink-0 items-center gap-1 rounded-full bg-soft px-3 py-1.5 text-[13px] font-medium hover:bg-hover"
        >
          <NotebookPen size={14} aria-hidden />
          {t('today.review')}
        </button>
      }
    >
      <div className="scroll-thin grid min-h-0 gap-x-6 gap-y-5 overflow-y-auto border-t border-line px-6 pb-6 pt-5 max-sm:px-4 md:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0">
          <AddTask today={today} />
          {overdue.length > 0 && (
            <section className="mt-4" aria-label={t('today.overdue')}>
              <Heading tone="text-red-500" label={t('today.overdue')} count={overdue.length}>
                <button
                  className="text-xs text-muted hover:text-fg"
                  onClick={() =>
                    useData.setState((s) => ({
                      todos: s.todos.map((x) =>
                        !x.done && x.due && x.due < today ? { ...x, due: today } : x,
                      ),
                    }))
                  }
                >
                  {t('today.allToday')}
                </button>
              </Heading>
              <ul>
                {overdue.map((x) => (
                  <Task key={x.id} todo={x} today={today} />
                ))}
              </ul>
            </section>
          )}
          <section className="mt-4" aria-label={t('today.tasks')}>
            <Heading label={t('today.tasks')} count={tasks.filter((x) => !x.done).length} />
            {!tasks.length && (
              <div className="mt-3 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-card px-5 py-7 text-center text-[13px] text-muted">
                <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent">
                  <ListChecks size={23} />
                </span>
                <p>{t('today.empty')}</p>
              </div>
            )}
            <ul>
              {tasks.map((x) => (
                <Task key={x.id} todo={x} today={today} />
              ))}
            </ul>
          </section>
          <HabitsToday />
        </div>
        <div className="min-w-0 space-y-5 rounded-2xl bg-card p-4">
          <CurrentProject />
          <Week today={today} />
          <div className="px-1">
            <FocusHistory />
          </div>
          <RandomRead />
        </div>
      </div>
    </Modal>
  );
}

function Heading({
  label,
  count,
  tone,
  children,
}: {
  label: string;
  count?: number;
  tone?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-1 flex items-center gap-1.5 px-1">
      <h3 className={cn('text-[13px] font-semibold', tone)}>{label}</h3>
      {!!count && <span className="text-xs text-muted tabular-nums">{count}</span>}
      <span className="ml-auto">{children}</span>
    </div>
  );
}

function AddTask({ today }: { today: string }) {
  const [text, setText] = useState('');
  const add = () => {
    const v = text.trim();
    if (!v) return;
    // 没写日期的，在这个页面里就是今天
    if (parseTodoInput(v).due) addQuickTodo(v);
    else useData.getState().addTodo(v, today);
    setText('');
  };
  return (
    <div className="flex h-11 items-center gap-1 rounded-[12px] bg-field pl-4 pr-1.5 focus-within:ring-2 focus-within:ring-accent/40">
      <input
        data-autofocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && add()}
        aria-label={t('today.add')}
        placeholder={t('today.add')}
        className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
      />
      <button
        onClick={add}
        disabled={!text.trim()}
        aria-label={t('common.add')}
        className="grid size-8 place-items-center rounded-lg bg-accent-soft text-accent disabled:bg-transparent disabled:text-faint"
      >
        <Plus size={16} />
      </button>
    </div>
  );
}

function Task({ todo, today }: { todo: Todo; today: string }) {
  const late = !todo.done && todo.due! < today;
  return (
    <li className="group flex items-center gap-2.5 rounded-[10px] px-1.5 py-1.5 hover:bg-hover">
      <button
        onClick={() => useData.getState().toggleTodo(todo.id)}
        aria-label={t(todo.done ? 'todo.markUndone' : 'todo.markDone')}
        className={cn(
          'grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px]',
          todo.done
            ? 'border-[#34c759] bg-[#34c759] text-white'
            : 'border-faint hover:border-accent',
        )}
      >
        {todo.done && <Check size={11} strokeWidth={3.5} />}
      </button>
      <button
        onClick={() => useUI.getState().openModal({ type: 'widget', kind: 'todo', id: todo.id })}
        className={cn(
          'min-w-0 flex-1 truncate text-left text-[14px]',
          todo.done && 'text-faint line-through',
        )}
        title={todo.text}
      >
        {todo.text}
      </button>
      {!todo.done && (
        <button
          onClick={() => useData.getState().scheduleTodo(todo.id, shiftDay(today, 1))}
          aria-label={t('today.postpone')}
          title={t('today.postpone')}
          className="grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-hover hover:text-fg focus:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0"
        >
          <CornerDownRight size={14} />
        </button>
      )}
      <StepCount todo={todo} className="text-xs text-muted" />
      <span className={cn('shrink-0 text-xs tabular-nums', late ? 'text-red-500' : 'text-muted')}>
        <RepeatIcon todo={todo} /> {late ? dueLabel(todo, today) : todo.time}
      </span>
    </li>
  );
}

function Week({ today }: { today: string }) {
  const todos = useData((s) => s.todos);
  const days = useMemo(
    () => Array.from({ length: 8 }, (_, i) => parseYmd(shiftDay(today, i))),
    [today],
  );
  const { eventsByDay } = useCalendarEvents(days, true, false);
  const subscribed = useSubscribedEvents(days);
  const rows = days
    .map((date, i) => {
      const day = ymd(date);
      return {
        date,
        day,
        // 今天的待办在左侧已经列出，这里只补充今天的倒数日和订阅日程
        todos: i ? todos.filter((x) => x.due === day && !x.done).sort(byTime) : [],
        events: eventsByDay.get(day) ?? [],
        agenda: subscribed.get(day) ?? [],
      };
    })
    .filter((x) => x.todos.length || x.events.length || x.agenda.length);
  return (
    <section aria-label={t('today.next')}>
      <Heading label={t('today.next')}>
        <button
          onClick={() => useUI.getState().openModal({ type: 'calendars' })}
          className="text-xs text-muted hover:text-fg"
        >
          {t('ics.title')}
        </button>
      </Heading>
      {!rows.length && <p className="px-1 text-[13px] text-muted">{t('today.nextEmpty')}</p>}
      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li key={row.day} className="flex gap-3 px-1 text-[13px]">
            <button
              onClick={() => useUI.getState().openModal({ type: 'calendar', date: row.day })}
              className="w-[92px] shrink-0 text-left text-muted hover:text-accent"
            >
              {row.day === today
                ? t('cal.today')
                : `${fmtMonthDayShort(row.date)} ${fmtWeekdayShort(row.date)}`}
            </button>
            <span className="min-w-0 flex-1 space-y-0.5">
              {row.events.map(({ event }) => (
                <span key={event.id} className="flex items-center gap-1.5">
                  <i
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ background: event.color }}
                  />
                  <span className="truncate">{event.title}</span>
                </span>
              ))}
              {row.agenda.map((e, i) => (
                <span key={i} className="flex items-center gap-1.5" title={e.calendar}>
                  <i className="size-1.5 shrink-0 rounded-full" style={{ background: e.color }} />
                  <span className="truncate">
                    {e.time && <span className="text-muted tabular-nums">{e.time} </span>}
                    {e.title}
                  </span>
                </span>
              ))}
              {row.todos.map((x) => (
                <span key={x.id} className="block truncate">
                  {x.time && <span className="text-muted tabular-nums">{x.time} </span>}
                  {x.text}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CurrentProject() {
  const active = useData((s) => s.pomodoro.projectId);
  const project = useProjects((s) => s.items.find((p) => p.id === active) ?? s.items[0]);
  const todos = useData((s) => s.todos);
  if (!project) return null;
  const left = projectTodos(project, todos).filter((x) => !x.done);
  return (
    <button
      onClick={() => useUI.getState().openModal({ type: 'projects', projectId: project.id })}
      className="block w-full rounded-[16px] bg-gradient-to-br from-[#253f8d] via-[#244a89] to-[#176475] p-4 text-left text-white"
    >
      <span className="flex items-center gap-2 text-[12px] text-white/75">
        <PanelsTopLeft size={14} /> {t('project.title')}
        <ArrowRight size={14} className="ml-auto" />
      </span>
      <span className="mt-1 block truncate text-[16px] font-semibold">
        {project.name.trim() || t('project.untitled')}
      </span>
      {(project.next || left[0]) && (
        <span className="mt-0.5 line-clamp-2 block text-[13px] text-white/85">
          {project.next || left[0]!.text}
        </span>
      )}
    </button>
  );
}

/** 稍后读容易只存不看：每次随机翻一篇没读过的 */
function RandomRead() {
  const reading = useData((s) => s.reading);
  const unread = reading.filter((x) => !x.read);
  const [seed, setSeed] = useState(() => Math.random());
  const item = unread[Math.floor(seed * unread.length)];
  if (!item) return null;
  return (
    <section>
      <Heading label={t('reading.title')}>
        {unread.length > 1 && (
          <button
            onClick={() => {
              const i = unread.indexOf(item);
              const step = 1 + Math.floor(Math.random() * (unread.length - 1));
              setSeed((((i + step) % unread.length) + 0.5) / unread.length);
            }}
            className="flex items-center gap-1 text-xs text-muted hover:text-fg"
          >
            <Shuffle size={12} /> {t('today.another')}
          </button>
        )}
      </Heading>
      <p className="px-1 text-xs text-muted">{t('today.unread', { n: unread.length })}</p>
      <div className="mt-1.5 flex items-center gap-1 rounded-xl bg-field pr-2 hover:bg-hover">
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2.5"
        >
          <BookOpen size={16} className="shrink-0 text-muted" />
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-medium">{item.title}</span>
            <span className="block truncate text-xs text-muted">{hostOf(item.url)}</span>
          </span>
        </a>
        <IconButton label={t('reading.markRead')} onClick={() => markRead(item.url, true)}>
          <Check size={15} />
        </IconButton>
      </div>
    </section>
  );
}
