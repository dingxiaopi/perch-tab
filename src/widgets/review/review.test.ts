import { beforeEach, describe, expect, it } from 'vitest';
import { ymd } from '@/lib/date';
import { useData, type Todo } from '@/store/data';
import { useUI } from '@/store/ui';
import {
  buildReview,
  moveToNextWeek,
  noteKey,
  openThisWeek,
  reviewConfig,
  reviewReport,
  weekDates,
  weeksBack,
  type ReviewSource,
} from './data';

// 2026-12-23 是周三
const today = new Date(2026, 11, 23);
const at = (month: number, day: number, h = 12) => new Date(2026, month - 1, day, h).getTime();
const todo = (id: string, p: Partial<Todo> = {}): Todo => ({
  id,
  text: id,
  done: false,
  createdAt: 0,
  ...p,
});
const empty: ReviewSource = { todos: [], cleared: [], log: {}, projects: [], habits: [] };

describe('week boundaries', () => {
  it('follows the first day of the week, across months and years', () => {
    const range = (...args: Parameters<typeof weekDates>) => {
      const week = weekDates(...args);
      return [week[0]!, week[6]!].map(ymd);
    };
    expect(range(today, true)).toEqual(['2026-12-21', '2026-12-27']);
    expect(range(today, false)).toEqual(['2026-12-20', '2026-12-26']);
    expect(range(new Date(2027, 0, 3), true)).toEqual(['2026-12-28', '2027-01-03']);
    expect(range(new Date(2027, 0, 3), true, 1)).toEqual(['2026-12-21', '2026-12-27']);
  });

  it('finds the same note after changing the first day of the week', () => {
    for (const day of [21, 22, 23, 24, 25, 26]) {
      const date = new Date(2026, 11, day);
      expect(noteKey(weekDates(date, true))).toBe('2026-12-21');
      expect(noteKey(weekDates(date, false))).toBe('2026-12-21');
    }
  });

  it('goes back as far as the first record', () => {
    const start = weekDates(today, true)[0]!;
    const back = (p: Partial<ReviewSource>, notes: string[] = []) =>
      weeksBack(start, { ...empty, ...p }, notes);
    expect(back({})).toBe(0);
    expect(back({ todos: [todo('a', { done: true, doneAt: at(12, 21, 0) })] })).toBe(0);
    expect(back({ todos: [todo('a', { done: true, doneAt: at(12, 20, 23) })] })).toBe(1);
    expect(back({ log: { '2026-12-14': { count: 1, minutes: 5 } } })).toBe(1);
    expect(back({ log: { '2026-12-13': { count: 1, minutes: 5 } } })).toBe(2);
    expect(back({}, ['2026-11-23'])).toBe(4);
  });
});

describe('weekly review', () => {
  const week = weekDates(today, true);
  const source: ReviewSource = {
    todos: [
      todo('late', { done: true, doneAt: at(12, 27, 23) }),
      todo('b', { done: true, doneAt: at(12, 21, 18) }),
      todo('a', { done: true, doneAt: at(12, 21, 0) }),
      todo('last week', { done: true, doneAt: at(12, 20, 23) }),
      todo('next week', { done: true, doneAt: at(12, 28, 0) }),
      todo('unknown time', { done: true }),
      todo('open'),
      todo('again'),
    ],
    cleared: [
      { id: 'cleared', text: '清掉的', doneAt: at(12, 22) },
      { id: 'a', text: '重复的', doneAt: at(12, 22) },
      { id: 'again', text: '又重新打开了', doneAt: at(12, 22) },
    ],
    log: {
      '2026-12-20': { count: 1, minutes: 60 },
      '2026-12-22': { count: 2, minutes: 75, projects: { p: 50, gone: 25 } },
      '2026-12-23': { count: 1, minutes: 25, projects: { q: 25 } },
    },
    projects: [
      { id: 'q', name: ' ', next: '', links: [], updatedAt: 0 },
      {
        id: 'p',
        name: '论文',
        next: '',
        links: [],
        updatedAt: 0,
        log: [
          { at: at(12, 23), text: '写完\n第二章' },
          { at: at(12, 1), text: '更早' },
        ],
      },
    ],
    habits: [{ id: 'h', name: '读书', days: ['2026-12-20', '2026-12-21', '2026-12-23'] }],
  };

  it('collects one week and nothing outside it', () => {
    const r = buildReview(week, source);
    expect(r.days.map((d) => d.tasks.map((x) => x.id))).toEqual([
      ['a', 'b'],
      ['cleared'],
      [],
      [],
      [],
      [],
      ['late'],
    ]);
    expect(r).toMatchObject({ done: 4, minutes: 100, checks: 2 });
    expect(r.projects.map((p) => [p.id, p.minutes])).toEqual([
      ['p', 50],
      ['q', 25],
    ]);
    expect(r.progress.map((p) => p.text)).toEqual(['写完\n第二章']);
    expect(r.habits[0]).toMatchObject({ name: '读书', count: 2 });
  });

  it('writes a report without empty sections', () => {
    const text = reviewReport(week, buildReview(week, source), '  不错的一周 ');
    expect(text).toContain('不错的一周');
    expect(text).toMatch(/\n {2}- a\n {2}- b\n/);
    expect(text).toContain('论文: 写完 第二章');
    expect(text).not.toContain('last week');
    const blank = reviewReport(week, buildReview(week, empty), '');
    expect(blank).not.toContain('##');
  });

  it('keeps notes only for real dates', () => {
    expect(
      reviewConfig.read({
        notes: { '2026-12-21': 'ok', '2026-02-30': 'x', y: 'x', '2026-12-14': 1 },
      }),
    ).toEqual({ notes: { '2026-12-21': 'ok' } });
  });
});

describe('moving open tasks to next week', () => {
  beforeEach(() => {
    useUI.setState({ toasts: [] });
    useData.setState({
      todos: [
        todo('due', { due: '2026-12-25', time: '09:00' }),
        todo('old', { due: '2026-12-01' }),
        todo('repeat', { due: '2026-12-23', repeat: 'weekly' }),
        todo('later', { due: '2026-12-28' }),
        todo('someday'),
        todo('done', { due: '2026-12-22', done: true }),
      ],
    });
  });
  const due = () => Object.fromEntries(useData.getState().todos.map((x) => [x.id, x.due]));

  it('leaves repeating, later and undated tasks alone, and can be undone', () => {
    const before = due();
    const open = openThisWeek(weekDates(today, true), useData.getState().todos);
    expect(open.map((x) => x.id)).toEqual(['old', 'due']);
    moveToNextWeek(['old', 'due'], '2026-12-28');
    expect(due()).toEqual({ ...before, old: '2026-12-28', due: '2026-12-28' });
    expect(useData.getState().todos[0]!.time).toBe('09:00');
    // 撤销前又改过日期的保持新日期
    useData.getState().scheduleTodo('due', '2027-01-05');
    useUI.getState().toasts[0]!.action!.run();
    expect(due()).toEqual({ ...before, due: '2027-01-05' });
  });
});
