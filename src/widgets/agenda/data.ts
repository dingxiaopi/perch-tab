import { useMemo } from 'react';
import { parseYmd, ymd } from '@/lib/date';
import { useSubscribedEvents } from '@/store/calendars';
import { useData, type Todo } from '@/store/data';
import { useCalendarEvents } from '../useCalendarEvents';
import { t } from './messages';

export const AGENDA_DAYS = 7;
/** 日历只提供开始时间。开始超过一小时的不再占位，完整列表在「今日」里 */
const KEEP_MINUTES = 60;

export interface AgendaItem {
  key: string;
  title: string;
  /** HH:MM；全天的没有 */
  time?: string;
  color?: string;
  /** 来自待办，可以直接勾选 */
  todoId?: string;
  overdue?: boolean;
}
export interface AgendaDay {
  day: string;
  items: AgendaItem[];
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** 每天：逾期的待办，全天的安排，有时间的按先后，最后是没写时间的待办 */
export function buildAgenda(
  days: string[],
  now: Date,
  todos: Todo[],
  events: (day: string) => AgendaItem[],
): AgendaDay[] {
  const today = days[0]!;
  const clock = now.getHours() * 60 + now.getMinutes();
  const open = todos.filter((x) => !x.done && x.due);
  const item = (x: Todo): AgendaItem => ({
    key: 'todo:' + x.id,
    title: x.text,
    time: x.time,
    todoId: x.id,
    overdue: x.due! < today,
  });
  return days.flatMap((day) => {
    const late = day === today ? open.filter((x) => x.due! < today) : [];
    late.sort((a, b) => a.due!.localeCompare(b.due!));
    const tasks = open.filter((x) => x.due === day).map(item);
    const planned = events(day).filter(
      (e) => day !== today || !e.time || clock - minutes(e.time) < KEEP_MINUTES,
    );
    const items = [
      // 过期的只标出来，原来的时间已经没有意义
      ...late.map((x) => ({ ...item(x), time: undefined })),
      ...planned.filter((e) => !e.time),
      ...[...planned, ...tasks]
        .filter((x) => x.time)
        .sort((a, b) => a.time!.localeCompare(b.time!)),
      ...tasks.filter((x) => !x.time),
    ];
    return items.length ? [{ day, items }] : [];
  });
}

const upcoming = (today: string) => {
  const d = parseYmd(today);
  return Array.from(
    { length: AGENDA_DAYS },
    (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + i),
  );
};

/** 组件库里的演示内容，不读取真实数据 */
function samples(days: string[]): AgendaDay[] {
  return [
    {
      day: days[0]!,
      items: [
        { key: '1', title: t('sample1'), time: '10:00', color: '#8fb0ff' },
        { key: '2', title: t('sample2'), time: '15:30', todoId: 'sample' },
      ],
    },
    { day: days[1]!, items: [{ key: '3', title: t('sample3'), time: '19:00', color: '#ffb48f' }] },
    { day: days[3]!, items: [{ key: '4', title: t('sample4'), color: '#7fe0c0' }] },
  ];
}

export function useAgenda(now: Date, preview?: boolean) {
  const today = ymd(now);
  const dates = useMemo(() => upcoming(today), [today]);
  const todos = useData((s) => s.todos);
  const hasCalendar = useData((s) => s.calendars.length > 0);
  const { eventsByDay } = useCalendarEvents(dates, !preview, false);
  const subscribed = useSubscribedEvents(dates, !preview);
  const days = dates.map((d) => ymd(d));
  const agenda = preview
    ? samples(days)
    : buildAgenda(days, now, todos, (day) => [
        ...(eventsByDay.get(day) ?? []).map(({ card, event }) => ({
          key: `count:${card.id}:${event.id}`,
          title: event.title,
          color: event.color,
        })),
        ...(subscribed.get(day) ?? []).map((e, i) => ({
          key: `event:${i}:${e.title}`,
          title: e.title,
          time: e.time,
          color: e.color,
        })),
      ]);
  return { agenda, hasCalendar };
}

export const completeTodo = (id: string) => useData.getState().toggleTodo(id);
