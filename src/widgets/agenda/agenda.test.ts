import { describe, expect, it } from 'vitest';
import type { Todo } from '@/store/data';
import { buildAgenda, type AgendaItem } from './data';

const now = new Date(2026, 11, 22, 11, 30);
const days = ['2026-12-22', '2026-12-23', '2026-12-24'];
const todo = (id: string, due?: string, p: Partial<Todo> = {}): Todo => ({
  id,
  text: id,
  due,
  done: false,
  createdAt: 1,
  ...p,
});
const event = (title: string, time?: string): AgendaItem => ({ key: title, title, time });
const titles = (list: ReturnType<typeof buildAgenda>) =>
  list.map((x) => [x.day, ...x.items.map((i) => i.title)]);

describe('agenda', () => {
  it('orders overdue, all-day, timed and untimed items, and skips empty days', () => {
    const list = buildAgenda(
      days,
      now,
      [
        todo('untimed', '2026-12-22'),
        todo('timed', '2026-12-22', { time: '14:00' }),
        todo('late', '2026-12-20', { time: '08:00' }),
        todo('later', '2026-12-10'),
        todo('done', '2026-12-22', { done: true }),
        todo('no date'),
        todo('far', '2027-01-20'),
        todo('next', '2026-12-24'),
      ],
      (day) => (day === days[0] ? [event('all day'), event('call', '13:00')] : []),
    );
    expect(titles(list)).toEqual([
      [days[0], 'later', 'late', 'all day', 'call', 'timed', 'untimed'],
      [days[2], 'next'],
    ]);
    expect(list[0]!.items[1]).toMatchObject({ overdue: true, time: undefined, todoId: 'late' });
  });

  it('drops events that started over an hour ago, but never an open to-do', () => {
    const list = buildAgenda(days, now, [todo('task', days[0], { time: '08:00' })], (day) =>
      day === days[2]
        ? [event('early', '08:00')]
        : day === days[0]
          ? [event('past', '10:30'), event('ongoing', '10:31')]
          : [],
    );
    expect(titles(list)).toEqual([
      [days[0], 'task', 'ongoing'],
      [days[2], 'early'],
    ]);
  });
});
