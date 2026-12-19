import { beforeEach, describe, expect, it } from 'vitest';
import { readInbox, type InboxEntry } from '@/lib/bridge';
import { planReminders, type Reminder } from '@/lib/reminders';
import { applyInbox, buildMirror } from './bridge';
import { useData } from './data';
import { useDesktop } from './desktop';
import { useProjects } from './projects';

const at = new Date(2026, 11, 16, 22, 0).getTime();
const entry = (p: Partial<InboxEntry>): InboxEntry => ({ id: 'i1', at, kind: 'reading', ...p });

beforeEach(() => {
  useData.setState({ todos: [], reading: [] });
  useProjects.setState({
    items: [{ id: 'p', name: '论文', next: '', links: [], updatedAt: 0 }],
  });
});

describe('inbox', () => {
  it('adds pages, links and todos, and is safe to apply twice', () => {
    const batch = [
      entry({ url: 'https://a.test/x#1', title: 'A' }),
      entry({ id: 'i2', kind: 'todo', text: '明天 寄快递', parse: true }),
      entry({ id: 'i3', kind: 'todo', text: '明天 原样保留' }),
      entry({ id: 'i4', kind: 'project', projectId: 'p', url: 'https://b.test/', title: 'B' }),
    ];
    applyInbox(batch);
    applyInbox(batch);
    expect(useData.getState().reading).toEqual([
      { url: 'https://a.test/x#1', title: 'A', read: false, savedAt: at },
    ]);
    expect(useData.getState().todos).toMatchObject([
      { id: 'i3', text: '明天 原样保留' },
      { id: 'i2', text: '寄快递', due: '2026-12-17' },
    ]);
    expect(useProjects.getState().items[0]!.links).toEqual([
      { url: 'https://b.test/', title: 'B' },
    ]);
  });

  it('keeps pages whose project was deleted, and ignores unsafe links', () => {
    applyInbox([
      entry({ kind: 'project', projectId: 'gone', url: 'https://c.test/' }),
      entry({ url: 'javascript:alert(1)' }),
    ]);
    expect(useData.getState().reading.map((x) => x.url)).toEqual(['https://c.test/']);
  });

  it('drops malformed entries', () => {
    expect(
      readInbox([null, {}, { id: 'x', at: 1, kind: 'todo' }, entry({ url: 'u' })]),
    ).toHaveLength(1);
    expect(readInbox('x')).toEqual([]);
  });
});

it('mirrors each page once for address bar search', () => {
  const icon = { mode: 'auto' as const };
  useDesktop.setState({
    groups: [
      {
        id: 'g',
        name: 'g',
        icon: 'Home',
        items: [{ id: 's', type: 'site', name: 'A', url: 'https://a.test/', icon }],
      },
    ],
  });
  useData.setState({
    reading: [{ url: 'https://a.test/', title: 'dup', read: false, savedAt: 1 }],
  });
  expect(buildMirror()).toMatchObject({
    lang: 'zh',
    project: { id: 'p', name: '论文' },
    items: [{ title: 'A', url: 'https://a.test/' }],
  });
});

describe('background reminders', () => {
  const r = (id: string, when: number): Reminder => ({ id, at: when, title: id, body: id });
  it('fires a timer the page already settled, but not one that was cancelled', () => {
    expect(planReminders([r('pomodoro', 100)], [], 100).fire).toHaveLength(1);
    const cancelled = planReminders([r('pomodoro', 200)], [], 100);
    expect(cancelled.fire).toEqual([]);
    expect(cancelled.clear).toHaveLength(1);
  });
  it('fires once, reschedules changes and skips long-missed timers', () => {
    const first = planReminders([r('todo:a', 100)], [r('todo:a', 100), r('todo:b', 300)], 150);
    expect(first.fire.map((x) => x.id)).toEqual(['todo:a']);
    expect(first.scheduled.map((x) => x.id)).toEqual(['todo:b']);
    expect(planReminders(first.scheduled, [r('todo:a', 100), r('todo:b', 400)], 160)).toMatchObject(
      {
        fire: [],
        scheduled: [{ id: 'todo:b', at: 400 }],
      },
    );
    expect(planReminders([r('pomodoro', 0), r('todo:a', 0)], [], 3_600_000).fire).toEqual([
      r('todo:a', 0),
    ]);
  });
});
