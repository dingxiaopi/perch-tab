import { t } from '@/i18n';
import { dueLabel, repeatLabel } from '@/components/ui/TodoDue';
import { ymd, type CountdownEvent } from '@/lib/date';
import { suggestNotify } from '@/lib/notify';
import { parseTodoInput } from '@/lib/todoInput';
import { useData, type Todo } from './data';
import { useUI } from './ui';

/** 未完成的在前，重要的优先；已完成的按完成时间，最近的在前 */
export function sortedTodos<T extends Pick<Todo, 'done' | 'important' | 'doneAt'>>(items: T[]) {
  return [...items].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.done ? (b.doneAt ?? 0) - (a.doneAt ?? 0) : Number(!!b.important) - Number(!!a.important)),
  );
}

/**
 * 从输入框添加待办，并识别其中的日期。识别结果会提示出来，
 * 识别错了可以一键改回原文（例如歌名叫「明天」）。
 */
export function addQuickTodo(raw: string): string | undefined {
  const input = raw.trim();
  if (!input) return;
  const { text, due, time, repeat } = parseTodoInput(input);
  const { addTodo } = useData.getState();
  if (!due) return addTodo(input);
  const id = addTodo(text, due, { time, repeat });
  const when = [repeatLabel({ repeat }), dueLabel({ due, time }, ymd(new Date()))]
    .filter(Boolean)
    .join(' · ');
  useUI.getState().toast(t('todo.scheduled', { when }), {
    label: t('todo.keepText'),
    run: () =>
      useData.setState((s) => ({
        todos: s.todos.map((x) =>
          x.id === id
            ? { ...x, text: input, due: undefined, time: undefined, repeat: undefined }
            : x,
        ),
      })),
  });
  if (time) suggestNotify();
  return id;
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
        return { todos: restored, doneLog: s.doneLog.filter((x) => !removedIds.has(x.id)) };
      }),
  });
}

export function deleteStep(todoId: string, stepId: string) {
  const { todos, updateSteps } = useData.getState();
  const before = todos.find((x) => x.id === todoId)?.steps ?? [];
  const index = before.findIndex((x) => x.id === stepId);
  const step = before[index];
  if (!step) return;
  updateSteps(todoId, (steps) => steps.filter((x) => x.id !== stepId));
  useUI.getState().toast(t('common.deleted', { name: step.text }), {
    label: t('common.undo'),
    run: () =>
      updateSteps(todoId, (steps) =>
        steps.some((x) => x.id === stepId) ? steps : steps.toSpliced(index, 0, step),
      ),
  });
}

export function toggleCountdownPin(widgetId: string, eventId: string) {
  useData
    .getState()
    .updateCountdowns(widgetId, (events) =>
      events.map((ev) => ({ ...ev, pinned: ev.id === eventId && !ev.pinned })),
    );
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
