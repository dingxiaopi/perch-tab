import { useMemo } from 'react';
import { t as common } from '@/i18n';
import { daysBetween, fmtMonthDay, fmtMonthDayShort, fmtWeekday, parseYmd, ymd } from '@/lib/date';
import { formatMinutes, type FocusLog } from '@/lib/focusStats';
import { useNow } from '@/lib/hooks';
import type { Project } from '@/lib/projects';
import { useData, type DoneRecord, type Todo } from '@/store/data';
import { useDesktop } from '@/store/desktop';
import { useProjects } from '@/store/projects';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';
import { defineConfig } from '../define';
import { COLORS, habitConfig, type Habit } from '../habit/data';
import { parseConfig, storedConfig } from '../useWidgetConfig';
import { t } from './messages';

export const MAX_NOTE = 2000;

export interface ReviewConfig {
  /** 那一周的周一（YYYY-MM-DD）→ 小结 */
  notes: Record<string, string>;
}

/** 小结可能很私人，只存本机，不参与浏览器同步 */
export const reviewConfig = defineConfig<ReviewConfig>({
  kind: 'review',
  scope: 'shared',
  initial: () => ({ notes: {} }),
  read: (raw) => {
    const notes = (raw as Partial<ReviewConfig> | null)?.notes;
    if (!notes || typeof notes !== 'object' || Array.isArray(notes)) return null;
    return {
      notes: Object.fromEntries(
        Object.entries(notes).filter(
          ([day, text]) =>
            /^\d{4}-\d{2}-\d{2}$/.test(day) &&
            ymd(parseYmd(day)) === day &&
            typeof text === 'string' &&
            !!text.trim(),
        ),
      ),
    };
  },
});

const shift = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** 一周七天，offset 为往回数的周数 */
export function weekDates(today: Date, mondayFirst: boolean, offset = 0): Date[] {
  const start = shift(today, -((today.getDay() + (mondayFirst ? 6 : 0)) % 7) - offset * 7);
  return Array.from({ length: 7 }, (_, i) => shift(start, i));
}

/** 小结按这一周里的周一存。改了「每周从哪天开始」以后仍能找到 */
export const noteKey = (week: Date[]) => ymd(week.find((d) => d.getDay() === 1)!);

export interface ReviewSource {
  todos: Todo[];
  /** 已经从列表里清除的 */
  cleared: DoneRecord[];
  log: FocusLog;
  projects: Project[];
  habits: Habit[];
}

export interface ReviewDay {
  day: string;
  date: Date;
  tasks: DoneRecord[];
  minutes: number;
  checks: number;
}

export interface Review {
  days: ReviewDay[];
  done: number;
  minutes: number;
  checks: number;
  habits: Array<{ id: string; name: string; count: number; color: string }>;
  projects: Array<{ id: string; name: string; minutes: number }>;
  progress: Array<{ key: string; name: string; text: string }>;
}

const projectName = (p: Project) => p.name.trim() || common('project.untitled');

/** 所有知道完成时间的待办。同一条在列表里和记录里都有时只算一次 */
function finished({ todos, cleared }: ReviewSource): DoneRecord[] {
  const all = new Map(cleared.map((x) => [x.id, x]));
  for (const { id, text, done, doneAt } of todos) {
    if (done && doneAt !== undefined) all.set(id, { id, text, doneAt });
    else all.delete(id);
  }
  return [...all.values()];
}

export function buildReview(week: Date[], source: ReviewSource): Review {
  const { log, projects, habits } = source;
  const from = week[0]!.getTime();
  const to = shift(week[0]!, 7).getTime();
  const inWeek = (at: number) => at >= from && at < to;

  const tasks = new Map<string, DoneRecord[]>();
  for (const x of finished(source)) {
    if (!inWeek(x.doneAt)) continue;
    const day = ymd(new Date(x.doneAt));
    tasks.set(day, [...(tasks.get(day) ?? []), x]);
  }

  const checked = habits.map((h) => new Set(h.days));
  const days = week.map((date): ReviewDay => {
    const day = ymd(date);
    return {
      day,
      date,
      tasks: (tasks.get(day) ?? []).sort((a, b) => a.doneAt - b.doneAt),
      minutes: log[day]?.minutes ?? 0,
      checks: checked.filter((set) => set.has(day)).length,
    };
  });
  const sum = (pick: (d: ReviewDay) => number) => days.reduce((n, d) => n + pick(d), 0);

  return {
    days,
    done: sum((d) => d.tasks.length),
    minutes: sum((d) => d.minutes),
    checks: sum((d) => d.checks),
    habits: habits.map((h, i) => ({
      id: h.id,
      name: h.name,
      count: days.filter((d) => checked[i]!.has(d.day)).length,
      color: COLORS[i % COLORS.length]!,
    })),
    projects: projects
      .map((p) => ({
        id: p.id,
        name: projectName(p),
        minutes: days.reduce((n, d) => n + (log[d.day]?.projects?.[p.id] ?? 0), 0),
      }))
      .filter((p) => p.minutes > 0)
      .sort((a, b) => b.minutes - a.minutes),
    progress: projects
      .flatMap((p) =>
        (p.log ?? [])
          .filter((x) => inWeek(x.at))
          .map((x) => ({ key: p.id + x.at, name: projectName(p), text: x.text, at: x.at })),
      )
      .sort((a, b) => a.at - b.at)
      .map(({ key, name, text }) => ({ key, name, text })),
  };
}

/** 本周到期和更早的未完成任务。改重复任务的日期会带偏整个周期，所以不列 */
export const openThisWeek = (week: Date[], todos: Todo[]) =>
  todos
    .filter((x) => !x.done && !x.repeat && x.due && x.due <= ymd(week[6]!))
    .sort((a, b) => a.due!.localeCompare(b.due!));

/** 最早的记录在几周以前，决定能往回翻多远 */
export function weeksBack(start: Date, source: ReviewSource, notes: string[]) {
  const { log, projects, habits } = source;
  let first = start.getTime();
  const see = (at: number) => {
    if (at < first) first = at;
  };
  for (const x of finished(source)) see(x.doneAt);
  for (const p of projects) for (const x of p.log ?? []) see(x.at);
  for (const day of [...Object.keys(log), ...habits.flatMap((h) => h.days), ...notes])
    see(parseYmd(day).getTime());
  return Math.ceil(daysBetween(new Date(first), start) / 7);
}

export const weekRange = (week: Date[]) =>
  `${fmtMonthDayShort(week[0]!)} – ${fmtMonthDayShort(week[6]!)}`;

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/** 复制用的周报，Markdown 格式，没有内容的部分不写 */
export function reviewReport(week: Date[], review: Review, note: string): string {
  const { done, minutes, checks } = review;
  const totals = [
    `${t('done')}: ${t('items', { n: done })}`,
    `${t('focus')}: ${formatMinutes(minutes)}`,
    ...(review.habits.length ? [`${t('habit')}: ${t('times', { n: checks })}`] : []),
  ];
  const section = (title: string, lines: string[]) =>
    lines.length ? [`## ${title}\n\n${lines.join('\n')}`] : [];
  return [
    `# ${t('name')} · ${weekRange(week)}`,
    totals.map((x) => '- ' + x).join('\n'),
    ...section(t('note'), note.trim() ? [note.trim()] : []),
    ...section(
      t('tasks'),
      review.days
        .filter((d) => d.tasks.length)
        .flatMap((d) => [
          `- ${fmtMonthDay(d.date)} ${fmtWeekday(d.date)}`,
          ...d.tasks.map((x) => `  - ${oneLine(x.text)}`),
        ]),
    ),
    ...section(
      t('projects'),
      review.projects.map((p) => `- ${oneLine(p.name)}: ${formatMinutes(p.minutes)}`),
    ),
    ...section(
      t('progress'),
      review.progress.map((p) => `- ${oneLine(p.name)}: ${oneLine(p.text)}`),
    ),
    ...section(
      t('habits'),
      review.habits.map((h) => `- ${oneLine(h.name)}: ${t('days', { n: h.count })}`),
    ),
  ].join('\n\n');
}

/** 移到下周第一天，可撤销。撤销时跳过之后又改过日期的 */
export function moveToNextWeek(ids: string[], nextWeek: string) {
  const before = new Map(
    useData
      .getState()
      .todos.filter((x) => ids.includes(x.id))
      .map((x) => [x.id, x.due]),
  );
  useData.setState((s) => ({
    todos: s.todos.map((x) => (before.has(x.id) ? { ...x, due: nextWeek } : x)),
  }));
  useUI.getState().toast(t('moved', { n: before.size }), {
    label: common('common.undo'),
    run: () =>
      useData.setState((s) => ({
        todos: s.todos.map((x) =>
          before.has(x.id) && x.due === nextWeek ? { ...x, due: before.get(x.id) } : x,
        ),
      })),
  });
}

/** 删掉清除待办后留下的记录，还在列表里的不受影响 */
export function forgetCleared() {
  const { doneLog } = useData.getState();
  useData.setState({ doneLog: [] });
  useUI.getState().toast(t('forgot', { n: doneLog.length }), {
    label: common('common.undo'),
    run: () => useData.setState((s) => ({ doneLog: [...doneLog, ...s.doneLog] })),
  });
}

/** 组件库里的演示内容，不读取真实数据 */
function sampleSource(week: Date[]): ReviewSource {
  const day = (i: number) => ymd(week[i]!);
  return {
    todos: [],
    cleared: [2, 1, 3, 0, 2, 1, 1].flatMap((n, i) =>
      Array.from({ length: n }, (_, j) => ({
        id: `${i}-${j}`,
        text: '',
        doneAt: week[i]!.getTime(),
      })),
    ),
    log: Object.fromEntries(
      [50, 100, 25, 75, 125, 0, 25].map((minutes, i) => [day(i), { minutes, count: 1 }]),
    ),
    projects: [],
    habits: [
      [0, 1, 2, 4, 5],
      [1, 2, 3, 4],
    ].map((on, i) => ({ id: String(i), name: '', days: on.map(day) })),
  };
}

export function useReview(offset = 0, preview?: boolean) {
  const today = ymd(useNow(60_000));
  const monday = useSettings((s) => s.weekStartsMonday);
  const todos = useData((s) => s.todos);
  const cleared = useData((s) => s.doneLog);
  const log = useData((s) => s.focusLog);
  const stored = useData((s) => s.widgetData);
  const projects = useProjects((s) => s.items);
  const groups = useDesktop((s) => s.groups);

  const week = useMemo(() => weekDates(parseYmd(today), monday, offset), [today, monday, offset]);
  // 只算桌面上还在的习惯卡片，和「今日」一致
  const habits = useMemo(
    () =>
      groups.flatMap((g) =>
        g.items.flatMap((x) =>
          x.type === 'widget' && x.kind === 'habit'
            ? parseConfig(habitConfig, storedConfig(stored, habitConfig, x.id)).items
            : [],
        ),
      ),
    [groups, stored],
  );
  const source = useMemo(
    () => (preview ? sampleSource(week) : { todos, cleared, log, projects, habits }),
    [preview, week, todos, cleared, log, projects, habits],
  );
  const review = useMemo(() => buildReview(week, source), [week, source]);
  return { today, week, source, review };
}
