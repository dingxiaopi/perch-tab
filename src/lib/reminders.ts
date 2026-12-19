/** 到点提醒的内容：番茄钟结束、写了时间的待办。纯函数，页面和后台共用同一份数据结构。 */
import type { PomodoroState, Todo } from '@/store/data';
import { t } from '@/i18n';
import { dueAt } from './todoInput';

export interface Reminder {
  id: string;
  at: number;
  title: string;
  body: string;
}

/** 插件版把提醒清单写到这里，后台脚本据此设置闹钟（后台读不到 localStorage） */
export const REMINDERS_KEY = 'perch:reminders';
const MAX = 50;

export function collectReminders(
  todos: Todo[],
  pomodoro: PomodoroState,
  now = Date.now(),
): Reminder[] {
  const out: Reminder[] = [];
  if (pomodoro.endAt !== null)
    out.push({
      id: 'pomodoro',
      at: pomodoro.endAt,
      title: t('pomo.notifyTitle'),
      body: t(pomodoro.mode === 'focus' ? 'pomo.focusDone' : 'pomo.breakDone'),
    });
  for (const todo of todos) {
    const at = todo.done ? null : dueAt(todo);
    if (at !== null)
      out.push({ id: 'todo:' + todo.id, at, title: t('todo.title'), body: todo.text });
  }
  return out
    .filter((r) => r.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX);
}

/** 后台已经设好闹钟的提醒 */
export const SCHEDULED_KEY = 'perch:scheduled';
/** 电脑休眠或浏览器关闭时错过的番茄钟，太久以后再提醒没有意义 */
const STALE_POMODORO = 5 * 60_000;

/**
 * 对比「已设闹钟」和页面给出的最新清单。
 *
 * 番茄钟结束的瞬间，页面会先把它从清单里移除，闹钟可能还没来得及响——
 * 所以到点后才消失的条目要发通知，而不是当作取消。
 */
export function planReminders(prev: Reminder[], next: Reminder[], now: number) {
  const same = (a: Reminder) => (b: Reminder) => a.id === b.id && a.at === b.at;
  const due = (r: Reminder) => r.at <= now;
  return {
    fire: prev
      .filter(due)
      .map((r) => next.find(same(r)) ?? r)
      .filter((r) => r.id !== 'pomodoro' || now - r.at < STALE_POMODORO),
    /** 取消或改期 */
    clear: prev.filter((r) => !due(r) && !next.some(same(r))),
    scheduled: next.filter((r) => !due(r)),
  };
}

export function readReminders(value: unknown): Reminder[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (r): r is Reminder =>
      !!r &&
      typeof r.id === 'string' &&
      Number.isFinite(r.at) &&
      typeof r.title === 'string' &&
      typeof r.body === 'string',
  );
}
