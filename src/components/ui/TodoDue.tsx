/** 待办的日期标签：已逾期 / 今天 15:30 / 12月18日，重复任务带循环图标。 */
import { Repeat } from 'lucide-react';
import { t, type MessageKey } from '@/i18n';
import { fmtMonthDayShort, parseYmd } from '@/lib/date';
import type { Todo } from '@/store/data';

export const repeatLabel = (todo: Pick<Todo, 'repeat'>) =>
  todo.repeat ? t(`todo.repeat.${todo.repeat}` as MessageKey) : '';

export function dueLabel(todo: Pick<Todo, 'due' | 'time'>, today: string, compact = false) {
  if (!todo.due) return '';
  const day =
    todo.due === today
      ? t('cal.today')
      : compact
        ? todo.due.slice(5).replace('-', '/')
        : fmtMonthDayShort(parseYmd(todo.due));
  // 窄卡片里今天的任务只显示时间
  if (compact) return todo.time && todo.due === today ? todo.time : day;
  return todo.time ? `${day} ${todo.time}` : day;
}

export function RepeatIcon({ todo, size = 11 }: { todo: Pick<Todo, 'repeat'>; size?: number }) {
  if (!todo.repeat) return null;
  return <Repeat size={size} aria-label={repeatLabel(todo)} className="inline shrink-0" />;
}
