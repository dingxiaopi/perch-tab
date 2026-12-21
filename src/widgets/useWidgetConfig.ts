import { useCallback, useMemo } from 'react';
import type { WidgetData } from '@/lib/widgetData';
import { useData } from '@/store/data';
import type { WidgetConfig } from './define';

export function storedConfig<T>(data: WidgetData, config: WidgetConfig<T>, id: string): unknown {
  const entry = Object.hasOwn(data, config.kind) ? data[config.kind] : undefined;
  if (config.scope === 'shared') return entry?.shared;
  return entry?.cards && Object.hasOwn(entry.cards, id) ? entry.cards[id] : undefined;
}

export const parseConfig = <T>(config: WidgetConfig<T>, raw: unknown): T =>
  (raw === undefined ? null : config.read(raw)) ?? config.initial();

export function writeConfig<T>(
  data: WidgetData,
  config: WidgetConfig<T>,
  id: string,
  value: T,
): WidgetData {
  const { sync: _sync, ...entry } = data[config.kind] ?? {};
  return {
    ...data,
    [config.kind]: {
      ...entry,
      ...(config.sync && { sync: true as const }),
      ...(config.scope === 'shared'
        ? { shared: value }
        : { cards: { ...entry.cards, [id]: value } }),
    },
  };
}

/** 在 React 之外读取配置 */
export const readWidgetConfig = <T>(config: WidgetConfig<T>, id: string): T =>
  parseConfig(config, storedConfig(useData.getState().widgetData, config, id));

/** 在 React 之外更新配置。返回原来的对象表示不改 */
export function updateWidgetConfig<T>(config: WidgetConfig<T>, id: string, fn: (prev: T) => T) {
  useData.setState((s) => {
    const prev = parseConfig(config, storedConfig(s.widgetData, config, id));
    const next = fn(prev);
    return next === prev ? s : { widgetData: writeConfig(s.widgetData, config, id, next) };
  });
}

/** 配置变化时回调，包括其他标签页的修改 */
export const watchWidgetConfig = <T>(config: WidgetConfig<T>, run: () => void) =>
  useData.subscribe((s, p) => {
    if (s.widgetData[config.kind] !== p.widgetData[config.kind]) run();
  });

/** 读写组件配置，用法同 useState。卡片、详情和其他标签页看到的是同一份。 */
export function useWidgetConfig<T extends object>(config: WidgetConfig<T>, id: string) {
  const raw = useData((s) => storedConfig(s.widgetData, config, id));
  const value = useMemo(() => parseConfig(config, raw), [config, raw]);
  const set = useCallback(
    (next: T | ((prev: T) => T)) =>
      updateWidgetConfig(config, id, typeof next === 'function' ? next : () => next),
    [config, id],
  );
  return [value, set] as const;
}
