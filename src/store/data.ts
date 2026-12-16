/** 小组件的数据：待办、便签、倒数日、天气城市、番茄钟、搜索历史。 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CountdownEvent } from '@/lib/date';
import { sanitizeByDefaults } from '@/lib/schema';
import { uid } from '@/lib/utils';
import { persistStorage, reportHydration } from './storage';
import { syncAcrossTabs } from './sync';
import { getLang, t, type MessageKey } from '@/i18n';

export interface Todo {
  id: string;
  text: string;
  done: boolean;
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
  countdowns: CountdownEvent[];
  city: City;
  pomodoro: PomodoroState;
  history: string[];
  offWork: OffWork;
  /** 世界时钟：IANA 时区 */
  zones: string[];
  fx: Fx;
  hot: HotConfig;

  setHot: (p: Partial<HotConfig>) => void;
  setOffWork: (p: Partial<OffWork>) => void;
  setZones: (zones: string[]) => void;
  setFx: (p: Partial<Fx>) => void;

  addTodo: (text: string) => void;
  toggleTodo: (id: string) => void;
  editTodo: (id: string, text: string) => void;
  removeTodo: (id: string) => void;
  clearDoneTodos: () => void;

  setNote: (id: string, note: Partial<Note>) => void;

  saveCountdown: (ev: Omit<CountdownEvent, 'id'> & { id?: string }) => void;
  removeCountdown: (id: string) => void;
  pinCountdown: (id: string) => void;

  setCity: (c: City) => void;
  setPomodoro: (p: Partial<PomodoroState>) => void;

  pushHistory: (q: string) => void;
  removeHistory: (q: string) => void;
  clearHistory: () => void;
}

/** 默认倒数日：中文用户是传统节日，英文用户是西方节日 */
function defaultCountdowns(): CountdownEvent[] {
  const ev = (
    id: string,
    title: MessageKey,
    date: string,
    color: string,
    calendar: CountdownEvent['calendar'] = 'solar',
    pinned = false,
  ): CountdownEvent => ({
    id,
    title: t(title),
    date,
    calendar,
    repeat: 'yearly',
    color,
    ...(pinned && { pinned }),
  });
  return getLang() === 'zh'
    ? [
        ev('cd-spring', 'countdown.spring', '2027-01-01', '#ff5a5f', 'lunar', true),
        ev('cd-newyear', 'countdown.newYear', '2027-01-01', '#5b8cff'),
        ev('cd-labor', 'countdown.labor', '2027-05-01', '#2ec5a0'),
        ev('cd-national', 'countdown.national', '2027-10-01', '#ff8a3d'),
      ]
    : [
        ev('cd-christmas', 'countdown.christmas', '2026-12-25', '#ff5a5f', 'solar', true),
        ev('cd-newyear', 'countdown.newYear', '2027-01-01', '#5b8cff'),
        ev('cd-valentine', 'countdown.valentine', '2027-02-14', '#ff6fa8'),
        ev('cd-halloween', 'countdown.halloween', '2026-10-31', '#ff8a3d'),
      ];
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
      countdowns: defaultCountdowns(),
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
      setHot: (p) => set((s) => ({ hot: { ...s.hot, ...p } })),
      setOffWork: (p) => set((s) => ({ offWork: { ...s.offWork, ...p } })),
      setZones: (zones) => set({ zones }),
      setFx: (p) => set((s) => ({ fx: { ...s.fx, ...p } })),

      addTodo: (text) =>
        set((s) => ({
          todos: [{ id: uid('t'), text, done: false, createdAt: Date.now() }, ...s.todos],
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

      saveCountdown: (ev) =>
        set((s) => {
          if (ev.id && s.countdowns.some((c) => c.id === ev.id))
            return {
              countdowns: s.countdowns.map((c) => (c.id === ev.id ? { ...c, ...ev, id: c.id } : c)),
            };
          return { countdowns: [...s.countdowns, { ...ev, id: uid('cd') }] };
        }),
      removeCountdown: (id) =>
        set((s) => ({ countdowns: s.countdowns.filter((c) => c.id !== id) })),
      pinCountdown: (id) =>
        set((s) => ({ countdowns: s.countdowns.map((c) => ({ ...c, pinned: c.id === id })) })),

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
      merge: (persisted, current) => ({ ...current, ...sanitizeData(persisted, current) }),
    },
  ),
);

syncAcrossTabs(useData, 'lifetab:data');

/** 校验组件数据（读入本地存储、应用云端同步时使用） */
export function sanitizeData(input: unknown, current: DataStore): Partial<DataStore> {
  const p = sanitizeByDefaults(input, current);
  if (p.todos)
    p.todos = p.todos.filter((t) => t && typeof t.id === 'string' && typeof t.text === 'string');
  if (p.countdowns)
    p.countdowns = p.countdowns.filter(
      (c) => c && typeof c.id === 'string' && typeof c.date === 'string',
    );
  if (p.history) p.history = p.history.filter((h) => typeof h === 'string');
  if (p.zones) p.zones = p.zones.filter((z) => typeof z === 'string').slice(0, 8);
  if (p.hot)
    p.hot = {
      sources: Array.isArray(p.hot.sources)
        ? p.hot.sources.filter((x) => typeof x === 'string')
        : current.hot.sources,
      api: typeof p.hot.api === 'string' && /^(https?:\/\/|$)/.test(p.hot.api) ? p.hot.api : '',
    };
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
