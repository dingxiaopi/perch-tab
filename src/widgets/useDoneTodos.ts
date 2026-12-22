import { useRef, useState } from 'react';
import type { Todo } from '@/store/data';
import { sortedTodos } from '@/store/widgetActions';

/**
 * 已完成的待办会一直累积，全部画出来会拖慢整个桌面，所以只显示最近的一部分。
 * 打开期间刚勾选的始终显示，点错了可以马上改回来。
 */
export function useDoneTodos<T extends Pick<Todo, 'id' | 'done' | 'important' | 'doneAt'>>(
  todos: T[],
  step: number,
) {
  const [limit, setLimit] = useState(step);
  const seenOpen = useRef(new Set<string>());
  const done: T[] = [];
  let hidden = 0;
  for (const item of sortedTodos(todos)) {
    if (!item.done) seenOpen.current.add(item.id);
    else if (done.length < limit || seenOpen.current.has(item.id)) done.push(item);
    else hidden++;
  }
  return { done, hidden, showMore: () => setLimit((n) => n + step * 4) };
}
