/** 组件定义。写法与规则见 docs/WIDGETS.md。 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { getLang, interpolate, type Lang } from '@/i18n';
import type { TileSize, WidgetKind, WidgetStyle } from '@/store/types';
import type { MenuEntry, ModalState } from '@/store/ui';

export interface WidgetProps {
  /** 组件库和外观设置里的预览：用固定示例数据，不联网、不写入 */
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
export type WidgetCategory = 'efficiency' | 'tools' | 'time' | 'info' | 'games';
export const WIDGET_CATEGORIES: WidgetCategory[] = ['efficiency', 'tools', 'time', 'info', 'games'];

/** 组件配置的读写规则，配合 useWidgetConfig 使用 */
export interface WidgetConfig<T> {
  kind: WidgetKind;
  /** instance：每张卡片独立；shared：所有卡片共用 */
  scope: 'instance' | 'shared';
  initial: () => T;
  /** 把存储里的未知数据变成合法配置，无法识别时返回 null。不能抛错 */
  read: (raw: unknown) => T | null;
  /** 参与浏览器云同步。默认不同步，含地址、令牌等私密内容时不能开启 */
  sync?: boolean;
}
export const defineConfig = <T>(config: WidgetConfig<T>) => config;

export interface WidgetNetwork {
  /** 只能是 https 来源，不带路径 */
  origin: string;
  purpose: string;
  credit: string;
}

interface WidgetMeta {
  kind: WidgetKind;
  category: WidgetCategory;
  icon: LucideIcon;
  /** 组件商店里的封面配色 */
  tint: string;
  sizes: TileSize[];
  defaultSize: TileSize;
  /** 单击 / 展开时打开的已有弹窗（日历、倒数日管理） */
  detail?: (id: string) => ModalState;
  /** 详情弹窗宽度 */
  panelWidth?: number;
  /** 只在这些语言下出现在组件商店（例如放假安排、黄历只对中文用户有意义） */
  langs?: Lang[];
  /** 依赖扩展接口，不在网页版的组件商店里出现 */
  extensionOnly?: boolean;
  /** 右键菜单里的额外操作 */
  menu?: () => MenuEntry[];
  /** 预览用的是演示数据，在组件商店里标注「示例」 */
  sample?: boolean;
  /** 不放到桌面也能从本机搜索直接打开。数据必须是所有卡片共用的 */
  standalone?: boolean;
  /** 能否换渐变配色，默认可以 */
  skins?: boolean;
  /** 能单独选择的材质，默认全部。自带背景的组件填空数组 */
  surfaces?: readonly WidgetStyle[];
  // 各组件的配置类型不同，登记表里只关心读写规则
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  config?: WidgetConfig<any>;
  network?: WidgetNetwork[];
}

export interface WidgetDef extends WidgetMeta {
  readonly name: string;
  readonly desc: string;
  component: LazyExoticComponent<ComponentType<WidgetProps>>;
  /** 单击 / 展开时在通用详情弹窗里显示的面板（按需加载） */
  panel?: LazyExoticComponent<ComponentType<PanelProps>>;
  messages?: Record<Lang, Record<string, string>>;
}

type Vars = Record<string, string | number>;

/** 组件自己的文案。英文少一条或多一条都编译不过 */
export function widgetMessages<M extends Record<string, string>>(messages: {
  zh: M;
  en: Record<keyof NoInfer<M>, string>;
}) {
  const text = (key: keyof M, vars?: Vars) => interpolate(messages[getLang()][key], vars);
  return Object.assign(text, { messages: messages as Record<Lang, Record<string, string>> });
}

interface WidgetText {
  (key: 'name' | 'desc'): string;
  messages: Record<Lang, Record<string, string>>;
}

export function defineWidget({
  t,
  card,
  panel,
  ...meta
}: WidgetMeta & {
  t: WidgetText;
  card: () => Promise<{ default: ComponentType<WidgetProps> }>;
  panel?: () => Promise<{ default: ComponentType<PanelProps> }>;
}): WidgetDef {
  return {
    ...meta,
    get name() {
      return t('name');
    },
    get desc() {
      return t('desc');
    },
    messages: t.messages,
    component: lazy(card),
    panel: panel && lazy(panel),
  };
}
