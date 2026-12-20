import { onlineWeather } from '@/lib/weatherApi';
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import {
  BookOpen,
  Braces,
  CalendarDays,
  Clock,
  Coffee,
  Coins,
  Earth,
  Flame,
  GitBranch,
  PartyPopper,
  ScrollText,
  CloudSun,
  Gauge,
  Hourglass,
  ListTodo,
  Quote,
  StickyNote,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { useUI, type MenuEntry, type ModalState } from '@/store/ui';
import type { TileSize, WidgetKind } from '@/store/types';
import { t, type Lang } from '@/i18n';

export interface WidgetProps {
  preview?: boolean;
  id: string;
  size: TileSize;
  cols: number;
  rows: number;
}

export interface PanelProps {
  /** 组件实例 id（便签等按实例存数据） */
  id: string;
}

/** 组件商店里的分类 */
export type WidgetCategory = 'efficiency' | 'time' | 'info';
export const WIDGET_CATEGORIES: WidgetCategory[] = ['efficiency', 'time', 'info'];

export interface WidgetDef {
  kind: WidgetKind;
  category: WidgetCategory;
  name: string;
  desc: string;
  icon: LucideIcon;
  /** 组件商店里的封面配色 */
  tint: string;
  sizes: TileSize[];
  defaultSize: TileSize;
  component: LazyExoticComponent<ComponentType<WidgetProps>>;
  /** 单击 / 展开时打开的已有弹窗（日历、倒数日管理） */
  detail?: (id: string) => ModalState;
  /** 单击 / 展开时在通用详情弹窗里显示的面板（按需加载） */
  panel?: LazyExoticComponent<ComponentType<PanelProps>>;
  /** 详情弹窗宽度 */
  panelWidth?: number;
  /** 只在这些语言下出现在组件商店（例如放假安排、黄历只对中文用户有意义） */
  langs?: Lang[];
  /** 右键菜单里的额外操作 */
  menu?: () => MenuEntry[];
}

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
  progress: {
    kind: 'progress',
    category: 'efficiency',
    get name() {
      return t('widget.progress.name');
    },
    get desc() {
      return t('widget.progress.desc');
    },
    icon: Gauge,
    tint: 'linear-gradient(135deg,#589890,#92bfc9)',
    sizes: ['2x2', '4x2'],
    defaultSize: '2x2',
    component: lazy(() => import('./Progress')),
  },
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
    component: lazy(() => import('./Almanac')),
    detail: () => ({ type: 'calendar', almanac: true }),
    langs: ['zh'],
  },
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
  fx: {
    kind: 'fx',
    category: 'info',
    get name() {
      return t('widget.fx.name');
    },
    get desc() {
      return t('widget.fx.desc');
    },
    icon: Coins,
    tint: 'linear-gradient(135deg,#8d987b,#d5cc9c)',
    sizes: ['2x2', '4x2', '2x4'],
    defaultSize: '2x2',
    component: lazy(() => import('./Fx')),
    panel: lazy(() => import('./panels/FxPanel')),
  },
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
    component: lazy(() => import('./Trending')),
    panel: lazy(() => import('./panels/TrendingPanel')),
    panelWidth: 680,
  },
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
    component: lazy(() => import('./Custom')),
    panel: lazy(() => import('./panels/CustomPanel')),
  },
};

export const WIDGET_LIST = Object.values(WIDGETS);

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
  const def = WIDGETS[kind];
  if (def.panel) useUI.getState().openModal({ type: 'widget', kind, id });
  else if (def.detail) useUI.getState().openModal(def.detail(id));
}

export function widgetRadius(radius?: number) {
  return radius === undefined ? {} : { ['--wradius' as string]: radius + 'px' };
}
