import { t } from '@/i18n';
import type { CountdownEvent } from '@/lib/date';
import { useData, type Todo } from './data';
import { useUI } from './ui';

export function sortedTodos<T extends Pick<Todo, 'done' | 'important'>>(items: T[]) {
  return [...items].sort(
    (a, b) => Number(a.done) - Number(b.done) || Number(!!b.important) - Number(!!a.important),
  );
}

/** 只恢复本次移除的项，不覆盖之后的编辑、勾选和新增。 */
export function deleteTodos(id?: string) {
  const state = useData.getState();
  const removed = state.todos.filter((item) => (id === undefined ? item.done : item.id === id));
  if (!removed.length) return;
  if (id === undefined) state.clearDoneTodos();
  else state.removeTodo(id);
  useUI.getState().toast(t('todo.cleared', { n: removed.length }), {
    label: t('common.undo'),
    run: () =>
      useData.setState((s) => {
        const restored = [...s.todos];
        const ids = new Set(restored.map((x) => x.id));
        // 保留原来的相对顺序，也保留删除后新插到列表开头的任务。
        const removedIds = new Set(removed.map((x) => x.id));
        let index = restored.length;
        for (const todo of [...state.todos].reverse()) {
          if (ids.has(todo.id)) index = restored.findIndex((x) => x.id === todo.id);
          else if (removedIds.has(todo.id)) restored.splice(index, 0, todo);
        }
        return { todos: restored };
      }),
  });
}

export function deleteCountdown(id: string, event: CountdownEvent) {
  const update = useData.getState().updateCountdowns;
  update(id, (events) => events.filter((c) => c.id !== event.id));
  useUI.getState().toast(t('countdown.removed'), {
    label: t('common.undo'),
    run: () =>
      update(id, (events) =>
        events.some((c) => c.id === event.id)
          ? events
          : [...events, { ...event, pinned: !!event.pinned && !events.some((c) => c.pinned) }],
      ),
  });
}
