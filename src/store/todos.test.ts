import { beforeEach, describe, expect, it } from 'vitest';
import { collectReminders } from '@/lib/reminders';
import { focusSummary } from '@/lib/focusStats';
import { expired, type Snapshot } from '@/lib/snapshots';
import { sanitizeData, toggleTodoIn, useData, type Todo } from './data';
import { addQuickTodo, deleteStep, deleteTodos } from './widgetActions';
import { useUI } from './ui';

const now = new Date(2026, 11, 16, 10, 0);
const todo = (p: Partial<Todo>): Todo => ({
  id: 'a',
  text: 'a',
  done: false,
  createdAt: 0,
  ...p,
});

describe('repeating todos', () => {
  const daily = todo({ due: '2026-12-16', time: '09:00', repeat: 'daily' });

  it('completing one leaves it done and adds the next', () => {
    const list = toggleTodoIn([daily, todo({ id: 'b' })], 'a', now);
    expect(list).toHaveLength(3);
    expect(list[0]).toMatchObject({
      due: '2026-12-17',
      time: '09:00',
      repeat: 'daily',
      done: false,
    });
    expect(list[1]).toMatchObject({ id: 'a', done: true, nextId: list[0]!.id });
  });

  it('undoing a mistaken tap removes the generated task', () => {
    const list = toggleTodoIn(toggleTodoIn([daily], 'a', now), 'a', now);
    expect(list).toEqual([{ ...daily, nextId: undefined }]);
  });

  it('records when a task was completed, and forgets it when undone', () => {
    const list = toggleTodoIn([todo({}), daily], 'a', now);
    expect(list[0]).toMatchObject({ done: true, doneAt: now.getTime() });
    expect(toggleTodoIn(list, 'a', now)[0]!.doneAt).toBeUndefined();
    const [next, finished] = toggleTodoIn([daily], 'a', now);
    expect([next!.doneAt, finished!.doneAt]).toEqual([undefined, now.getTime()]);
    // 旧数据没有完成时间，未完成的不该有
    const { todos } = sanitizeData(
      { todos: [todo({ done: true }), todo({ id: 'b', doneAt: 5 })] },
      useData.getState(),
    );
    expect(todos!.map((x) => x.doneAt)).toEqual([undefined, undefined]);
  });

  it('starts the next one with its subtasks unchecked', () => {
    const steps = [
      { id: 's1', text: '一', done: true },
      { id: 's2', text: '二', done: false },
    ];
    const [next, finished] = toggleTodoIn([{ ...daily, steps }], 'a', now);
    expect(next!.steps!.map((x) => x.done)).toEqual([false, false]);
    expect(finished!.steps).toEqual(steps);
  });

  it('keeps a single series when the next one is already done', () => {
    let list = toggleTodoIn([daily], 'a', now);
    list = toggleTodoIn(list, list[0]!.id, now);
    list = toggleTodoIn(list, 'a', now);
    expect(list.filter((x) => !x.done && x.repeat)).toHaveLength(1);
  });

  it('drops invalid times and repeats when reading stored data', () => {
    const { todos } = sanitizeData(
      {
        todos: [
          { ...daily, time: '25:00', repeat: 'hourly' },
          { ...daily, due: '2026-02-30' },
        ],
      },
      useData.getState(),
    );
    expect(todos![0]).toMatchObject({ due: '2026-12-16', time: undefined, repeat: undefined });
    expect(todos![1]).toMatchObject({ due: undefined, time: undefined, repeat: undefined });
  });
});

describe('quick add', () => {
  beforeEach(() => {
    useData.setState({ todos: [] });
    useUI.setState({ toasts: [] });
  });
  it('can be turned back into plain text', () => {
    addQuickTodo('明天你好');
    expect(useData.getState().todos[0]).toMatchObject({ text: '你好' });
    useUI.getState().toasts[0]!.action!.run();
    expect(useData.getState().todos[0]).toMatchObject({ text: '明天你好', due: undefined });
  });
});

describe('records of cleared to-dos', () => {
  const day = 86_400_000;
  it('keeps a year of finished ones, not deleted ones, and undo takes them back', () => {
    const at = Date.now();
    useUI.setState({ toasts: [] });
    useData.setState({
      doneLog: [{ id: 'old', text: 'old', doneAt: at - 400 * day }],
      todos: [
        todo({ id: 'done', text: '写完', done: true, doneAt: at }),
        todo({ id: 'legacy', done: true }),
        todo({ id: 'deleted', done: true, doneAt: at }),
        todo({ id: 'open' }),
      ],
    });
    deleteTodos('deleted');
    expect(useData.getState().doneLog.map((x) => x.id)).toEqual(['old']);
    deleteTodos();
    expect(useData.getState().doneLog).toEqual([{ id: 'done', text: '写完', doneAt: at }]);
    expect(useData.getState().todos.map((x) => x.id)).toEqual(['open']);
    useUI.getState().toasts.at(-1)!.action!.run();
    expect(useData.getState().doneLog).toEqual([]);
    expect(useData.getState().todos.map((x) => x.id)).toEqual(['done', 'legacy', 'open']);
  });

  it('drops damaged records', () => {
    const good = { id: 'a', text: 'a', doneAt: 1 };
    const raw = { doneLog: [good, null, { id: 'b' }, { ...good, doneAt: 'x' }] };
    expect(sanitizeData(raw, useData.getState()).doneLog).toEqual([good]);
  });
});

describe('subtasks', () => {
  const steps = ['一', '二', '三'].map((text, i) => ({ id: 's' + i, text, done: i === 0 }));
  beforeEach(() => {
    useData.setState({ todos: [todo({ steps })] });
    useUI.setState({ toasts: [] });
  });
  const current = () => useData.getState().todos[0]!.steps;

  it('restores a deleted one in place without losing later edits', () => {
    deleteStep('a', 's1');
    expect(current()!.map((x) => x.id)).toEqual(['s0', 's2']);
    useData.getState().updateSteps('a', (list) => list.map((x) => ({ ...x, done: true })));
    useUI.getState().toasts[0]!.action!.run();
    expect(current()!.map((x) => [x.id, x.done])).toEqual([
      ['s0', true],
      ['s1', false],
      ['s2', true],
    ]);
  });

  it('leaves no empty list behind, and repairs stored data', () => {
    useData.getState().updateSteps('a', () => []);
    expect(current()).toBeUndefined();
    const { todos } = sanitizeData(
      {
        todos: [todo({ steps: [steps[0]!, null as never] }), { ...todo({ id: 'b' }), steps: 'x' }],
      },
      useData.getState(),
    );
    expect(todos!.map((x) => x.steps)).toEqual([[steps[0]], undefined]);
  });
});

describe('reminders', () => {
  it('lists upcoming timers and unfinished timed todos in order', () => {
    const at = (h: number) => new Date(2026, 11, 16, h).getTime();
    const list = collectReminders(
      [
        todo({ id: 'late', due: '2026-12-16', time: '18:00' }),
        todo({ id: 'past', due: '2026-12-16', time: '08:00' }),
        todo({ id: 'done', due: '2026-12-16', time: '12:00', done: true }),
        todo({ id: 'day', due: '2026-12-16' }),
      ],
      { ...useData.getState().pomodoro, endAt: at(11) },
      now.getTime(),
    );
    expect(list.map((r) => [r.id, r.at])).toEqual([
      ['pomodoro', at(11)],
      ['todo:late', at(18)],
    ]);
  });
});

describe('focus log', () => {
  it('adds up sessions by day and project', () => {
    useData.setState({ focusLog: {} });
    const { logFocus } = useData.getState();
    logFocus('2026-12-16', 25, 'p');
    logFocus('2026-12-16', 50);
    logFocus('2026-12-13', 10, 'p');
    expect(useData.getState().focusLog['2026-12-16']).toEqual({
      count: 2,
      minutes: 75,
      projects: { p: 25 },
    });
    // 周三：周一开头时 13 日（周日）属于上周，周日开头时属于本周
    const log = useData.getState().focusLog;
    expect(focusSummary(log, now, true)).toEqual({ week: 75, lastWeek: 10, projects: [['p', 25]] });
    expect(focusSummary(log, now, false)).toEqual({ week: 85, lastWeek: 0, projects: [['p', 35]] });
  });
});

describe('snapshots', () => {
  it('keeps the 7 latest daily copies and the 3 latest pre-change copies', () => {
    const list: Snapshot[] = [
      ...Array.from({ length: 9 }, (_, i) => ({ key: 'a' + i, at: i, kind: 'auto' as const })),
      ...Array.from({ length: 4 }, (_, i) => ({ key: 'c' + i, at: i, kind: 'change' as const })),
    ];
    expect(expired(list).map((x) => x.key)).toEqual(['a1', 'a0', 'c0']);
  });
});
