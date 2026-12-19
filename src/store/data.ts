/** 小组件的数据：待办、便签、倒数日、天气城市、番茄钟、搜索历史。 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { parseYmd, ymd, type CountdownEvent } from '@/lib/date';
import { sanitizeByDefaults } from '@/lib/schema';
import { readReadingList, type ReadingItem } from '@/lib/reading';
import { uid } from '@/lib/utils';
import { persistStorage, reportHydration } from './storage';
import { syncAcrossTabs } from './sync';
import { getLang, t } from '@/i18n';

export interface Todo {
  id: string;
  text: string;
  done: boolean;
  important?: boolean;
  due?: string;
  createdAt: number;
}

export interface Note {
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

export interface DataStore {
  todos: Todo[];
  notes: Record<string, Note>;
  /** 旧版共享列表只作为尚未编辑过的旧卡片的初值。 */
  countdowns: CountdownEvent[];
  countdownsByWidget: Record<string, CountdownEvent[]>;
  city: City;
  pomodoro: PomodoroState;
  history: string[];
  offWork: OffWork;
  /** 世界时钟：IANA 时区 */
  zones: string[];
  fx: Fx;
  hot: HotConfig;
  hotByWidget: Record<string, HotConfig>;
  feedChoices: Record<string, string>;
  /** 稍后读只保存在本机，不加入浏览器云同步。 */
  reading: ReadingItem[];

  setHot: (id: string, p: Partial<HotConfig>) => void;
  setOffWork: (p: Partial<OffWork>) => void;
  setZones: (zones: string[]) => void;
  setFx: (p: Partial<Fx>) => void;

  addTodo: (text: string, due?: string) => void;
  scheduleTodo: (id: string, due?: string) => void;
  toggleTodo: (id: string) => void;
  starTodo: (id: string) => void;
  editTodo: (id: string, text: string) => void;
  removeTodo: (id: string) => void;
  clearDoneTodos: () => void;

  setNote: (id: string, note: Partial<Note>) => void;

  updateCountdowns: (
    widgetId: string,
    update: (list: CountdownEvent[]) => CountdownEvent[],
  ) => void;

  setCity: (c: City) => void;
  setPomodoro: (p: Partial<PomodoroState>) => void;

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
      notes: {},
      countdowns: [],
      countdownsByWidget: {},
      city: DEFAULT_CITY[getLang()],
      pomodoro: {
        mode: 'focus',
        endAt: null,
        remaining: 25 * 60_000,
        durations: { focus: 25, short: 5, long: 15 },
        doneToday: 0,
        doneDay: '',
      },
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
          getLang() === 'zh' ? ['weibo', 'zhihu', 'baidu', 'toutiao'] : ['hackernews', 'github'],
        api: '',
      },
      reading: [],
      feedChoices: {},
      hotByWidget: {},
      setHot: (id, p) =>
        set((s) => ({ hotByWidget: { ...s.hotByWidget, [id]: { ...hotFor(s, id), ...p } } })),
      setOffWork: (p) => set((s) => ({ offWork: { ...s.offWork, ...p } })),
      setZones: (zones) => set({ zones }),
      setFx: (p) => set((s) => ({ fx: { ...s.fx, ...p } })),

      scheduleTodo: (id, due) =>
        set((s) => ({ todos: s.todos.map((x) => (x.id === id ? { ...x, due } : x)) })),
      addTodo: (text, due) =>
        set((s) => ({
          todos: [{ id: uid('t'), text, due, done: false, createdAt: Date.now() }, ...s.todos],
        })),
      starTodo: (id) =>
        set((s) => ({
          todos: s.todos.map((x) => (x.id === id ? { ...x, important: !x.important } : x)),
        })),
      toggleTodo: (id) =>
        set((s) => ({ todos: s.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) })),
      editTodo: (id, text) =>
        set((s) => ({ todos: s.todos.map((x) => (x.id === id ? { ...x, text } : x)) })),
      removeTodo: (id) => set((s) => ({ todos: s.todos.filter((t) => t.id !== id) })),
      clearDoneTodos: () => set((s) => ({ todos: s.todos.filter((t) => !t.done) })),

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
      setPomodoro: (p) => set((s) => ({ pomodoro: { ...s.pomodoro, ...p } })),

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
  if (p.todos)
    p.todos = p.todos
      .filter((t) => t && typeof t.id === 'string' && typeof t.text === 'string')
      .map((t) =>
        t.due === undefined ||
        (typeof t.due === 'string' &&
          /^[1-9]\d{3}-\d{2}-\d{2}$/.test(t.due) &&
          ymd(parseYmd(t.due)) === t.due)
          ? t
          : { ...t, due: undefined },
      );
  if (p.countdowns) p.countdowns = readCountdowns(p.countdowns);
  if (p.countdownsByWidget)
    p.countdownsByWidget = Object.fromEntries(
      Object.entries(p.countdownsByWidget).map(([id, events]) => [id, readCountdowns(events)]),
    );
  if (p.history) p.history = p.history.filter((h) => typeof h === 'string');
  if (p.zones) p.zones = p.zones.filter((z) => typeof z === 'string').slice(0, 8);
  if (p.reading) p.reading = readReadingList(p.reading);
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
  if (p.city && !(Number.isFinite(p.city.lat) && Number.isFinite(p.city.lon))) delete p.city;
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
    api: typeof value?.api === 'string' && /^https?:\/\//.test(value.api) ? value.api : '',
  };
}
