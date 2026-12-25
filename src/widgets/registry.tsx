import { onlineWeather } from '@/lib/weatherApi';
import { lazy } from 'react';
import {
  BookOpen,
  Braces,
  CalendarDays,
  Clock,
  Coffee,
  Earth,
  Flame,
  GitBranch,
  PartyPopper,
  ScrollText,
  CloudSun,
  Hourglass,
  ListTodo,
  Quote,
  StickyNote,
  Timer,
  PackageOpen,
} from 'lucide-react';
import { payConfig } from '@/lib/pay';
import { useUI } from '@/store/ui';
import type { TileSize, WidgetKind } from '@/store/types';
import { t } from '@/i18n';
import type { WidgetDef } from './define';
import agenda from './agenda';
import aiNews from './ai-news';
import ambient from './ambient';
import bookmarks from './bookmarks';
import decide from './decide';
import focus from './focus';
import calculator from './calculator';
import convert from './convert';
import fx from './fx';
import game2048 from './game2048';
import habit from './habit';
import minesweeper from './minesweeper';
import password from './password';
import progress from './progress';
import project from './project';
import qrcode from './qrcode';
import review from './review';
import rss from './rss';
import snake from './snake';
import snippets from './snippets';
import sudoku from './sudoku';
import texttools from './texttools';
import translate from './translate';

export {
  WIDGET_CATEGORIES,
  type PanelProps,
  type WidgetCategory,
  type WidgetDef,
  type WidgetProps,
} from './define';

/** 全部组件。新组件写在自己的文件夹里，在这里登记一行；键名必须与 kind 一致。 */
export const WIDGETS: Record<WidgetKind, WidgetDef> = {
  weather: {
    kind: 'weather',
    category: 'info',
    get name() {
      return t('widget.weather.name');
    },
    get desc() {
      return t(onlineWeather ? 'widget.weather.desc' : 'weather.disabled');
    },
    icon: CloudSun,
    tint: 'linear-gradient(135deg,#93b7db,#c7e6f9)',
    sizes: ['2x2', '4x2'],
    defaultSize: '2x2',
    sample: true,
    skins: false,
    surfaces: [],
    component: lazy(() => import('./Weather')),
    panel: lazy(() => import('./panels/WeatherPanel')),
    panelWidth: 720,
  },
  calendar: {
    kind: 'calendar',
    category: 'time',
    get name() {
      return t('widget.calendar.name');
    },
    get desc() {
      return t('widget.calendar.desc');
    },
    icon: CalendarDays,
    tint: 'linear-gradient(135deg,#cc9394,#f2cabc)',
    sizes: ['2x2', '4x2'],
    defaultSize: '2x2',
    component: lazy(() => import('./Calendar')),
    detail: () => ({ type: 'calendar' }),
  },
  todo: {
    kind: 'todo',
    category: 'efficiency',
    get name() {
      return t('widget.todo.name');
    },
    get desc() {
      return t('widget.todo.desc');
    },
    icon: ListTodo,
    tint: 'linear-gradient(135deg,#639e94,#afcfc1)',
    sizes: ['2x2', '2x4', '4x2'],
    defaultSize: '2x2',
    sample: true,
    component: lazy(() => import('./Todo')),
    panel: lazy(() => import('./panels/TodoPanel')),
    panelWidth: 520,
  },
  notes: {
    kind: 'notes',
    category: 'efficiency',
    get name() {
      return t('widget.notes.name');
    },
    get desc() {
      return t('widget.notes.desc');
    },
    icon: StickyNote,
    tint: 'linear-gradient(135deg,#d3a569,#f5dcb4)',
    sizes: ['2x2', '4x2', '2x4'],
    defaultSize: '2x2',
    sample: true,
    skins: false,
    surfaces: [],
    component: lazy(() => import('./Notes')),
    panel: lazy(() => import('./panels/NotesPanel')),
    panelWidth: 640,
  },
  countdown: {
    kind: 'countdown',
    category: 'time',
    get name() {
      return t('widget.countdown.name');
    },
    get desc() {
      return t('widget.countdown.desc');
    },
    icon: Hourglass,
    tint: 'linear-gradient(135deg,#9488c5,#d8bfda)',
    sizes: ['2x2', '4x2'],
    defaultSize: '2x2',
    sample: true,
    surfaces: [],
    component: lazy(() => import('./Countdown')),
    detail: (id) => ({ type: 'countdowns', id }),
  },
  pomodoro: {
    kind: 'pomodoro',
    category: 'efficiency',
    get name() {
      return t('widget.pomodoro.name');
    },
    get desc() {
      return t('widget.pomodoro.desc');
    },
    icon: Timer,
    tint: 'linear-gradient(135deg,#c98575,#f0c2ae)',
    sizes: ['2x2', '4x2'],
    defaultSize: '2x2',
    component: lazy(() => import('./Pomodoro')),
    panel: lazy(() => import('./panels/PomodoroPanel')),
    panelWidth: 420,
  },
  quote: {
    kind: 'quote',
    category: 'info',
    get name() {
      return t('widget.quote.name');
    },
    get desc() {
      return t('widget.quote.desc');
    },
    icon: Quote,
    tint: 'linear-gradient(135deg,#9ba3d2,#c1bddf)',
    sizes: ['4x2', '2x2'],
    defaultSize: '4x2',
    component: lazy(() => import('./QuoteWidget')),
    panel: lazy(() => import('./panels/QuotePanel')),
    panelWidth: 560,
  },
  progress,
  clock: {
    kind: 'clock',
    category: 'time',
    get name() {
      return t('widget.clock.name');
    },
    get desc() {
      return t('widget.clock.desc');
    },
    icon: Clock,
    tint: 'linear-gradient(135deg,#596d83,#96aec3)',
    sizes: ['2x2', '4x2'],
    defaultSize: '2x2',
    component: lazy(() => import('./AnalogClock')),
  },
  holiday: {
    kind: 'holiday',
    category: 'time',
    get name() {
      return t('widget.holiday.name');
    },
    get desc() {
      return t('widget.holiday.desc');
    },
    icon: PartyPopper,
    tint: 'linear-gradient(135deg,#d49080,#f2b79d)',
    sizes: ['2x2', '4x2'],
    defaultSize: '2x2',
    surfaces: [],
    component: lazy(() => import('./Holiday')),
    panel: lazy(() => import('./panels/HolidayPanel')),
    langs: ['zh'],
  },
  almanac: {
    kind: 'almanac',
    category: 'time',
    get name() {
      return t('widget.almanac.name');
    },
    get desc() {
      return t('widget.almanac.desc');
    },
    icon: ScrollText,
    tint: 'linear-gradient(135deg,#cfa377,#f5d6ac)',
    sizes: ['2x2', '4x2'],
    defaultSize: '2x2',
    skins: false,
    surfaces: ['light', 'dark'],
    component: lazy(() => import('./Almanac')),
    detail: () => ({ type: 'calendar', almanac: true }),
    langs: ['zh'],
  },
  decide,
  offwork: {
    kind: 'offwork',
    category: 'efficiency',
    get name() {
      return t('widget.offwork.name');
    },
    get desc() {
      return t('widget.offwork.desc');
    },
    icon: Coffee,
    tint: 'linear-gradient(135deg,#79ad99,#b4d8d7)',
    sizes: ['2x2', '4x2'],
    defaultSize: '2x2',
    config: payConfig,
    component: lazy(() => import('./OffWork')),
    panel: lazy(() => import('./panels/OffWorkPanel')),
    panelWidth: 520,
  },
  worldclock: {
    kind: 'worldclock',
    category: 'time',
    get name() {
      return t('widget.worldclock.name');
    },
    get desc() {
      return t('widget.worldclock.desc');
    },
    icon: Earth,
    tint: 'linear-gradient(135deg,#687bb6,#aebee8)',
    sizes: ['2x2', '4x2', '2x4'],
    defaultSize: '2x2',
    component: lazy(() => import('./WorldClock')),
    panel: lazy(() => import('./panels/WorldClockPanel')),
    panelWidth: 680,
  },
  fx,
  reading: {
    kind: 'reading',
    category: 'efficiency',
    get name() {
      return t('reading.title');
    },
    get desc() {
      return t('reading.desc');
    },
    icon: BookOpen,
    tint: 'linear-gradient(130deg,#497876,#adcebb)',
    sizes: ['2x2', '4x2', '2x4', '4x4'],
    defaultSize: '4x2',
    sample: true,
    component: lazy(() => import('./Reading')),
    panel: lazy(() => import('./panels/ReadingPanel')),
    panelWidth: 620,
  },
  hot: {
    kind: 'hot',
    category: 'info',
    get name() {
      return t('widget.hot.name');
    },
    get desc() {
      return t('widget.hot.desc');
    },
    icon: Flame,
    tint: 'linear-gradient(135deg,#b67582,#e9b39d)',
    sizes: ['2x2', '4x2', '2x4', '4x4'],
    defaultSize: '4x2',
    sample: true,
    component: lazy(() => import('./Hot')),
    panel: lazy(() => import('./panels/HotPanel')),
    panelWidth: 860,
  },
  trending: {
    kind: 'trending',
    category: 'info',
    get name() {
      return t('widget.trending.name');
    },
    get desc() {
      return t('widget.trending.desc');
    },
    icon: GitBranch,
    tint: 'linear-gradient(135deg,#395769,#8bc7bc)',
    sizes: ['4x2', '4x4', '2x2', '2x4'],
    defaultSize: '4x2',
    sample: true,
    component: lazy(() => import('./Trending')),
    panel: lazy(() => import('./panels/TrendingPanel')),
    panelWidth: 680,
  },
  'ai-news': aiNews,
  custom: {
    kind: 'custom',
    category: 'info',
    get name() {
      return t('widget.custom.name');
    },
    get desc() {
      return t('widget.custom.desc');
    },
    icon: Braces,
    tint: 'linear-gradient(135deg,#4d5f8a,#a9bfe0)',
    sizes: ['2x2', '4x2', '2x4', '4x4'],
    defaultSize: '2x2',
    sample: true,
    component: lazy(() => import('./Custom')),
    panel: lazy(() => import('./panels/CustomPanel')),
  },
  habit,
  agenda,
  bookmarks,
  snippets,
  project,
  focus,
  review,
  rss,
  translate,
  qrcode,
  calculator,
  convert,
  texttools,
  password,
  ambient,
  game2048,
  minesweeper,
  snake,
  sudoku,
};

export const WIDGET_LIST = Object.values(WIDGETS);

const UNKNOWN: WidgetDef = {
  kind: 'unknown',
  category: 'info',
  get name() {
    return t('widget.unknown.name');
  },
  get desc() {
    return t('widget.unknown.desc');
  },
  icon: PackageOpen,
  tint: 'linear-gradient(135deg,#7b879b,#b6c0cf)',
  sizes: [],
  defaultSize: '2x2',
  component: lazy(() => import('./Unknown')),
};

/** 取组件定义。桌面上可能有本机版本还不认识的组件，此时返回占位定义 */
export const widgetDef = (kind: WidgetKind): WidgetDef =>
  Object.hasOwn(WIDGETS, kind) ? WIDGETS[kind]! : UNKNOWN;

export const SIZE_LABEL: Record<TileSize, string> = {
  '1x1': '1×1',
  '2x1': '2×1',
  '1x2': '1×2',
  '2x2': '2×2',
  '4x2': '4×2',
  '2x4': '2×4',
  '4x4': '4×4',
};

/** 组件是否有详情视图（决定单击是否可打开、右键菜单是否有「展开」） */
export const hasDetail = (def: WidgetDef) => !!(def.panel || def.detail);

/** 打开组件详情：面板型用通用详情弹窗，其余打开各自的弹窗 */
export function openWidget(kind: WidgetKind, id: string) {
  const def = widgetDef(kind);
  if (def.panel) useUI.getState().openModal({ type: 'widget', kind, id });
  else if (def.detail) useUI.getState().openModal(def.detail(id));
}

export function widgetRadius(radius?: number) {
  return radius === undefined ? {} : { ['--wradius' as string]: radius + 'px' };
}
