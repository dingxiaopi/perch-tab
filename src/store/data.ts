/** 小组件的数据：待办、便签、倒数日、天气城市、番茄钟、搜索历史。 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { parseYmd, ymd, type CountdownEvent } from '@/lib/date';
import { readCustomConfig, type CustomConfig } from '@/lib/customData';
import { sitePattern } from '@/lib/siteAccess';
import { calendarUrl } from '@/lib/ics';
import { sanitizeByDefaults } from '@/lib/schema';
import { readSteps, type TodoStep } from '@/lib/todoSteps';
import { nextDue, TODO_REPEATS, type ParsedTodo, type TodoRepeat } from '@/lib/todoInput';
import { readReadingList, type ReadingItem } from '@/lib/reading';
import { uid } from '@/lib/utils';
import { readWidgetData, type WidgetData } from '@/lib/widgetData';
import { persistStorage, reportHydration } from './storage';
import { syncAcrossTabs } from './sync';
import { getLang, t } from '@/i18n';

export interface Todo {
  id: string;
  text: string;
  done: boolean;
  important?: boolean;
  due?: string;
  /** 提醒时间 HH:MM，只在有 due 时有效 */
  time?: string;
  repeat?: TodoRepeat;
  /** 重复任务完成后生成的下一条；取消完成时据此收回 */
  nextId?: string;
  /** 完成时间（毫秒）。0.9.7 之前完成的没有 */
  doneAt?: number;
  /** 子任务，没有时不存 */
  steps?: TodoStep[];
  createdAt: number;
}

/** 清除已完成的待办后留下的记录，供每周回顾使用 */
export type DoneRecord = Pick<Todo, 'id' | 'text'> & { doneAt: number };

/** 订阅或导入的日历。内容缓存在 IndexedDB，见 store/calendars.ts */
export interface CalendarSource {
  id: string;
  name: string;
  color: string;
  /** 没有地址的是从文件导入的 */
  url?: string;
  updatedAt?: number;
}

/** 某一天的专注记录 */
export interface FocusDay {
  count: number;
  minutes: number;
  /** 项目 id → 分钟 */
  projects?: Record<string, number>;
}

export interface Note {
  ruled?: boolean;
  text: string;
  color: NoteColor;
}

export type NoteColor = 'yellow' | 'pink' | 'blue' | 'green' | 'purple' | 'paper';

export interface City {
  name: string;
  lat: number;
  lon: number;
  admin?: string;
}

export type PomodoroMode = 'focus' | 'short' | 'long';

export interface OffWork {
  /** HH:MM */
  start: string;
  end: string;
  /** 每月发薪日（1–31；大于当月天数时按月末算） */
  payday: number;
  /** 工作日：0=周日 … 6=周六 */
  workdays: number[];
}

export interface HotConfig {
  /** 显示为页签的榜单（DailyHotApi 路由名） */
  sources: string[];
  /** 自部署的 DailyHotApi 实例地址；为空时插件版直连各站 */
  api: string;
}

export interface Fx {
  base: string;
  quotes: string[];
}

export interface PomodoroState {
  mode: PomodoroMode;
  projectId?: string;
  sessionMs?: number;
  /** 运行中：结束时间戳；暂停：null */
  endAt: number | null;
  /** 暂停时剩余毫秒 */
  remaining: number;
  durations: Record<PomodoroMode, number>; // 分钟
  doneToday: number;
  doneDay: string;
}

export interface Quote {
  text: string;
  who?: string;
  from?: string;
}

export interface DataStore {
  savedQuotes: Quote[];
  toggleQuote: (quote: Quote) => void;
  todos: Todo[];
  /** 保留最近一年，只存本机 */
  doneLog: DoneRecord[];
  notes: Record<string, Note>;
  /** 旧版共享列表只作为尚未编辑过的旧卡片的初值。 */
  countdowns: CountdownEvent[];
  countdownsByWidget: Record<string, CountdownEvent[]>;
  city: City;
  savedCities: City[];
  toggleCity: (city: City) => void;
  pomodoro: PomodoroState;
  /** YYYY-MM-DD → 当天专注记录，保留最近一年，只存本机 */
  focusLog: Record<string, FocusDay>;
  /** 订阅地址常带私人令牌，只存本机，不参与云同步 */
  calendars: CalendarSource[];
  history: string[];
  offWork: OffWork;
  /** 世界时钟：IANA 时区 */
  zones: string[];
  fx: Fx;
  hot: HotConfig;
  hotByWidget: Record<string, HotConfig>;
  feedChoices: Record<string, string>;
  /** 「自定义数据」组件的地址和字段，按组件 id 存。地址可能有令牌，不参与云同步 */
  customWidgets: Record<string, CustomConfig>;
  /** 新规范组件的配置，通过 useWidgetConfig 读写 */
  widgetData: WidgetData;
  /** 稍后读只保存在本机，不加入浏览器云同步。 */
  reading: ReadingItem[];

  setHot: (id: string, p: Partial<HotConfig>) => void;
  setOffWork: (p: Partial<OffWork>) => void;
  setZones: (zones: string[]) => void;
  setFx: (p: Partial<Fx>) => void;

  addTodo: (text: string, due?: string, extra?: Pick<ParsedTodo, 'time' | 'repeat'>) => string;
  scheduleTodo: (id: string, due?: string, extra?: Pick<ParsedTodo, 'time' | 'repeat'>) => void;
  toggleTodo: (id: string) => void;
  starTodo: (id: string) => void;
  editTodo: (id: string, text: string) => void;
  updateSteps: (id: string, update: (steps: TodoStep[]) => TodoStep[]) => void;
  removeTodo: (id: string) => void;
  clearDoneTodos: () => void;

  setNote: (id: string, note: Partial<Note>) => void;

  updateCountdowns: (
    widgetId: string,
    update: (list: CountdownEvent[]) => CountdownEvent[],
  ) => void;

  setCity: (c: City) => void;
  setPomodoro: (p: Partial<PomodoroState>) => void;
  logFocus: (day: string, minutes: number, projectId?: string) => void;

  pushHistory: (q: string) => void;
  removeHistory: (q: string) => void;
  clearHistory: () => void;
}

export function hotFor(s: DataStore, id: string) {
  return Object.hasOwn(s.hotByWidget, id) ? s.hotByWidget[id]! : s.hot;
}

export function countdownsFor(
  s: Pick<DataStore, 'countdowns' | 'countdownsByWidget'>,
  widgetId: string,
): CountdownEvent[] {
  return Object.hasOwn(s.countdownsByWidget, widgetId)
    ? s.countdownsByWidget[widgetId]!
    : s.countdowns;
}

const FOCUS_LOG_DAYS = 366;

export const cityKey = (c: City) => c.lat.toFixed(2) + ',' + c.lon.toFixed(2);
function validCity(c: City): boolean {
  return (
    typeof c?.name === 'string' &&
    !!c.name.trim() &&
    (c.admin === undefined || typeof c.admin === 'string') &&
    Number.isFinite(c.lat) &&
    Math.abs(c.lat) <= 90 &&
    Number.isFinite(c.lon) &&
    Math.abs(c.lon) <= 180
  );
}

const DEFAULT_CITY: Record<'zh' | 'en', City> = {
  zh: { name: '北京', lat: 39.9042, lon: 116.4074, admin: '北京市' },
  en: { name: 'New York', lat: 40.7128, lon: -74.006, admin: 'New York' },
};

export const useData = create<DataStore>()(
  persist(
    (set) => ({
      todos: [
        { id: 't1', text: t('defaults.todo.1'), done: false, createdAt: 1 },
        { id: 't2', text: t('defaults.todo.2'), done: false, createdAt: 2 },
        { id: 't3', text: t('defaults.todo.3'), done: true, createdAt: 3 },
      ],
      doneLog: [],
      notes: {},
      countdowns: [],
      countdownsByWidget: {},
      city: DEFAULT_CITY[getLang()],
      savedCities: [],
      savedQuotes: [],
      toggleQuote: (quote) =>
        set(({ savedQuotes }) => ({
          savedQuotes: savedQuotes.some((q) => q.text === quote.text)
            ? savedQuotes.filter((q) => q.text !== quote.text)
            : [quote, ...savedQuotes],
        })),
      pomodoro: {
        mode: 'focus',
        endAt: null,
        remaining: 25 * 60_000,
        durations: { focus: 25, short: 5, long: 15 },
        doneToday: 0,
        doneDay: '',
      },
      focusLog: {},
      calendars: [],
      history: [],
      offWork: { start: '09:00', end: '18:00', payday: 15, workdays: [1, 2, 3, 4, 5] },
      zones:
        getLang() === 'zh'
          ? ['America/New_York', 'Europe/London', 'Asia/Tokyo']
          : ['Asia/Shanghai', 'Europe/London', 'Asia/Tokyo'],
      fx:
        getLang() === 'zh'
          ? { base: 'USD', quotes: ['CNY', 'EUR', 'JPY', 'HKD', 'GBP'] }
          : { base: 'USD', quotes: ['EUR', 'GBP', 'JPY', 'CNY', 'CAD'] },

      hot: {
        sources:
          getLang() === 'zh'
            ? ['weibo', 'zhihu', 'baidu', 'toutiao', 'bilibili', 'douyin', 'juejin', 'sspai']
            : ['hackernews', 'github'],
        api: '',
      },
      reading: [],
      feedChoices: {},
      customWidgets: {},
      widgetData: {},
      hotByWidget: {},
      setHot: (id, p) =>
        set((s) => ({ hotByWidget: { ...s.hotByWidget, [id]: { ...hotFor(s, id), ...p } } })),
      setOffWork: (p) => set((s) => ({ offWork: { ...s.offWork, ...p } })),
      setZones: (zones) => set({ zones }),
      setFx: (p) => set((s) => ({ fx: { ...s.fx, ...p } })),

      // 移除日期时，时间和重复规则随之失效
      scheduleTodo: (id, due, extra) =>
        set((s) => ({
          todos: s.todos.map((x) =>
            x.id === id
              ? {
                  ...x,
                  due,
                  time: due && (extra ? extra.time : x.time),
                  repeat: due ? (extra ? extra.repeat : x.repeat) : undefined,
                }
              : x,
          ),
        })),
      addTodo: (text, due, extra) => {
        const id = uid('t');
        set((s) => ({
          todos: [{ id, text, due, ...extra, done: false, createdAt: Date.now() }, ...s.todos],
        }));
        return id;
      },
      starTodo: (id) =>
        set((s) => ({
          todos: s.todos.map((x) => (x.id === id ? { ...x, important: !x.important } : x)),
        })),
      toggleTodo: (id) => set((s) => ({ todos: toggleTodoIn(s.todos, id) })),
      editTodo: (id, text) =>
        set((s) => ({ todos: s.todos.map((x) => (x.id === id ? { ...x, text } : x)) })),
      updateSteps: (id, update) =>
        set((s) => ({
          todos: s.todos.map((x) => {
            if (x.id !== id) return x;
            const steps = update(x.steps ?? []);
            return { ...x, steps: steps.length ? steps : undefined };
          }),
        })),
      removeTodo: (id) => set((s) => ({ todos: s.todos.filter((t) => t.id !== id) })),
      clearDoneTodos: () =>
        set((s) => ({
          todos: s.todos.filter((t) => !t.done),
          doneLog: keepDone(s.doneLog, s.todos),
        })),

      setNote: (id, note) =>
        set((s) => ({
          notes: {
            ...s.notes,
            [id]: { ...(s.notes[id] ?? { text: '', color: 'yellow' }), ...note },
          },
        })),

      updateCountdowns: (widgetId, update) =>
        set((s) => ({
          countdownsByWidget: {
            ...s.countdownsByWidget,
            [widgetId]: update(countdownsFor(s, widgetId)),
          },
        })),

      setCity: (city) => set({ city }),
      toggleCity: (city) =>
        set(({ savedCities }) => {
          const other = savedCities.filter((c) => cityKey(c) !== cityKey(city));
          return { savedCities: other.length === savedCities.length ? [...other, city] : other };
        }),
      setPomodoro: (p) => set((s) => ({ pomodoro: { ...s.pomodoro, ...p } })),
      logFocus: (day, minutes, projectId) =>
        set((s) => {
          const prev = s.focusLog[day];
          const next: FocusDay = {
            ...prev,
            count: (prev?.count ?? 0) + 1,
            minutes: (prev?.minutes ?? 0) + minutes,
          };
          if (projectId)
            next.projects = {
              ...prev?.projects,
              [projectId]: (prev?.projects?.[projectId] ?? 0) + minutes,
            };
          const days = Object.entries({ ...s.focusLog, [day]: next }).sort(([a], [b]) =>
            a < b ? -1 : 1,
          );
          return { focusLog: Object.fromEntries(days.slice(-FOCUS_LOG_DAYS)) };
        }),

      pushHistory: (q) =>
        set((s) => ({ history: [q, ...s.history.filter((h) => h !== q)].slice(0, 12) })),
      removeHistory: (q) => set((s) => ({ history: s.history.filter((h) => h !== q) })),
      clearHistory: () => set({ history: [] }),
    }),
    {
      name: 'lifetab:data',
      onRehydrateStorage: reportHydration('lifetab:data'),
      version: 1,
      storage: persistStorage<Partial<DataStore>>(),
      merge: (persisted, current) => {
        const data = sanitizeData(persisted, current);
        // 导入旧备份时，不能让当前同 ID 卡片的内容遮住备份中的日期。
        if (data.countdowns && !data.countdownsByWidget) data.countdownsByWidget = {};
        if (data.hot && !data.hotByWidget) data.hotByWidget = {};
        return { ...current, ...data };
      },
    },
  ),
);

syncAcrossTabs(useData, 'lifetab:data');

/** 校验组件数据（读入本地存储、应用云端同步时使用） */
export function sanitizeData(input: unknown, current: DataStore): Partial<DataStore> {
  const p = sanitizeByDefaults(input, current);
  if (p.savedQuotes)
    p.savedQuotes = p.savedQuotes.filter(
      (q) =>
        typeof q?.text === 'string' &&
        q.text.trim() &&
        (q.from === undefined || typeof q.from === 'string') &&
        (q.who === undefined || typeof q.who === 'string'),
    );
  if (p.todos)
    p.todos = p.todos
      .filter((t) => t && typeof t.id === 'string' && typeof t.text === 'string')
      .map(readTodo);
  if (p.doneLog)
    p.doneLog = p.doneLog.flatMap((x) =>
      typeof x?.id === 'string' && typeof x.text === 'string' && Number.isFinite(x.doneAt)
        ? [{ id: x.id, text: x.text, doneAt: x.doneAt }]
        : [],
    );
  if (p.countdowns) p.countdowns = readCountdowns(p.countdowns);
  if (p.countdownsByWidget)
    p.countdownsByWidget = Object.fromEntries(
      Object.entries(p.countdownsByWidget).map(([id, events]) => [id, readCountdowns(events)]),
    );
  if (p.focusLog)
    p.focusLog = Object.fromEntries(
      Object.entries(p.focusLog)
        .filter(
          ([day, v]) => isDay(day) && Number.isFinite(v?.count) && Number.isFinite(v?.minutes),
        )
        .map(([day, v]) => [
          day,
          {
            count: v.count,
            minutes: v.minutes,
            ...(v.projects &&
              typeof v.projects === 'object' && {
                projects: Object.fromEntries(
                  Object.entries(v.projects).filter(([, n]) => Number.isFinite(n)),
                ),
              }),
          },
        ]),
    );
  if (p.calendars)
    p.calendars = p.calendars
      .filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
      .map((c) => ({
        id: c.id,
        name: c.name,
        color: /^#[\da-f]{6}$/i.test(c.color) ? c.color : '#4f7cff',
        url: typeof c.url === 'string' ? (calendarUrl(c.url) ?? undefined) : undefined,
        updatedAt: Number.isFinite(c.updatedAt) ? c.updatedAt : undefined,
      }));
  if (p.history) p.history = p.history.filter((h) => typeof h === 'string');
  if (p.zones) p.zones = p.zones.filter((z) => typeof z === 'string').slice(0, 8);
  if (p.reading) p.reading = readReadingList(p.reading);
  if (p.customWidgets)
    p.customWidgets = Object.fromEntries(
      Object.entries(p.customWidgets).flatMap(([id, raw]) => {
        const config = readCustomConfig(raw);
        return config ? [[id, config]] : [];
      }),
    );
  if (p.widgetData) p.widgetData = readWidgetData(p.widgetData);
  if (p.feedChoices)
    p.feedChoices = Object.fromEntries(
      Object.entries(p.feedChoices).filter(([, v]) => typeof v === 'string'),
    );
  if (p.hot) p.hot = readHot(p.hot, current.hot);
  if (p.hotByWidget)
    p.hotByWidget = Object.fromEntries(
      Object.entries(p.hotByWidget).map(([id, config]) => [
        id,
        readHot(config, p.hot ?? current.hot),
      ]),
    );
  if (p.offWork) p.offWork = { ...current.offWork, ...p.offWork };
  if (p.fx)
    p.fx = {
      base: typeof p.fx.base === 'string' ? p.fx.base : current.fx.base,
      quotes: Array.isArray(p.fx.quotes)
        ? p.fx.quotes.filter((q) => typeof q === 'string')
        : current.fx.quotes,
    };
  if (!p.city || !validCity(p.city)) delete p.city;
  if (Array.isArray(p.savedCities)) {
    p.savedCities = [
      ...new Map(p.savedCities.filter(validCity).map((c) => [cityKey(c), c])).values(),
    ];
  } else delete p.savedCities;
  if (p.notes)
    p.notes = Object.fromEntries(
      Object.entries(p.notes).filter(([, n]) => n && typeof n.text === 'string'),
    );
  if (p.pomodoro) {
    const { sessionMs, projectId } = p.pomodoro;
    p.pomodoro = {
      ...current.pomodoro,
      ...p.pomodoro,
      sessionMs:
        typeof sessionMs === 'number' && Number.isFinite(sessionMs) && sessionMs > 0
          ? sessionMs
          : undefined,
      projectId: typeof projectId === 'string' ? projectId : undefined,
      durations: { ...current.pomodoro.durations, ...p.pomodoro.durations },
    };
  }
  return p;
}

// 函数声明会提升：store 创建时就会同步读入数据，此时后面的 const 还没有初始化
function isDay(v: unknown): v is string {
  return typeof v === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(v) && ymd(parseYmd(v)) === v;
}

function readTodo(t: Todo): Todo {
  const due = isDay(t.due) ? t.due : undefined;
  const time =
    due && typeof t.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)
      ? t.time
      : undefined;
  const repeat = due && TODO_REPEATS.includes(t.repeat!) ? t.repeat : undefined;
  const nextId = typeof t.nextId === 'string' ? t.nextId : undefined;
  const doneAt = t.done && Number.isFinite(t.doneAt) ? t.doneAt : undefined;
  const steps = readSteps(t.steps);
  return !t.steps &&
    due === t.due &&
    time === t.time &&
    repeat === t.repeat &&
    nextId === t.nextId &&
    doneAt === t.doneAt
    ? t
    : { ...t, due, time, repeat, nextId, doneAt, steps };
}

function keepDone(log: DoneRecord[], cleared: Todo[], now = Date.now()): DoneRecord[] {
  const from = now - FOCUS_LOG_DAYS * 86_400_000;
  const all = new Map(log.map((x) => [x.id, x]));
  for (const { id, text, done, doneAt } of cleared)
    if (done && doneAt !== undefined) all.set(id, { id, text, doneAt });
  return [...all.values()].filter((x) => x.doneAt >= from);
}

/**
 * 勾选 / 取消勾选。完成重复任务时，原任务留在「已完成」里，同时生成下一条；
 * 误点后取消完成，会收回那条还没动过的下一条，不留重复项。
 */
export function toggleTodoIn(todos: Todo[], id: string, now = new Date()): Todo[] {
  const i = todos.findIndex((x) => x.id === id);
  const todo = todos[i];
  if (!todo) return todos;
  if (todo.done) {
    const next = todos.find((x) => x.id === todo.nextId && !x.done);
    return todos
      .filter((x) => x !== next)
      .map((x) =>
        // 下一条已经完成或删除时，这条只恢复为普通任务，避免同一规则生成两份
        x === todo
          ? { ...x, done: false, doneAt: undefined, nextId: undefined, repeat: next && x.repeat }
          : x,
      );
  }
  const finished = { ...todo, done: true, doneAt: now.getTime() };
  if (!todo.due || !todo.repeat) return todos.map((x) => (x === todo ? finished : x));
  const next: Todo = {
    ...todo,
    id: uid('t'),
    due: nextDue(todo.due, todo.repeat, now),
    // 下一次从头做起
    ...(todo.steps && { steps: todo.steps.map((x) => ({ ...x, done: false })) }),
    createdAt: now.getTime(),
  };
  const out = [...todos];
  out.splice(i, 1, next, { ...finished, nextId: next.id });
  return out;
}

function readCountdowns(events: CountdownEvent[]) {
  if (!Array.isArray(events)) return [];
  return events.filter(
    (ev) =>
      ev &&
      typeof ev.id === 'string' &&
      typeof ev.title === 'string' &&
      typeof ev.color === 'string' &&
      typeof ev.date === 'string' &&
      /^[1-9]\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(ev.date),
  );
}

function readHot(value: HotConfig, fallback: HotConfig): HotConfig {
  return {
    sources: Array.isArray(value?.sources)
      ? [...new Set(value.sources.filter((s) => typeof s === 'string'))]
      : fallback.sources,
    api: typeof value?.api === 'string' && sitePattern(value.api) ? value.api : '',
  };
}
