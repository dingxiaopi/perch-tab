/**
 * 新规范组件的配置，统一存在 lifetab:data 的 widgetData 里。
 * 这里只管外层结构。每个组件的内容由它自己的 read 校验，所以不认识的组件也能原样保留。
 */
export interface StoredWidget {
  /** 写入时按组件定义记下。旧版本不认识这个组件时，仍知道该不该同步 */
  sync?: true;
  shared?: unknown;
  cards?: Record<string, unknown>;
}
export type WidgetData = Record<string, StoredWidget>;

/**
 * 参与同步的组件，与各组件定义里的 sync: true 一致（契约测试会核对）。
 * 读入时据此补上标记，开启同步之前就存下的数据也能一起同步。
 */
export const SYNCED_KINDS: readonly string[] = ['habit'];

const KIND = /^[a-z][a-z0-9-]{0,31}$/;
/** 组件标识是否合法。合法但没有登记的，多半来自更新的版本 */
export const isWidgetKind = (v: unknown): v is string => typeof v === 'string' && KIND.test(v);

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function readWidgetData(raw: unknown): WidgetData {
  if (!isObj(raw)) return {};
  const out: WidgetData = {};
  for (const [kind, v] of Object.entries(raw)) {
    if (!isWidgetKind(kind) || !isObj(v)) continue;
    const entry: StoredWidget = {};
    if (
      !['rss', 'snippets', 'bookmarks'].includes(kind) &&
      (v.sync === true || SYNCED_KINDS.includes(kind))
    )
      entry.sync = true;
    if (v.shared !== undefined) entry.shared = v.shared;
    if (isObj(v.cards)) entry.cards = v.cards;
    out[kind] = entry;
  }
  return out;
}

const pick = (data: WidgetData, synced: boolean): WidgetData =>
  Object.fromEntries(Object.entries(data).filter(([, v]) => !!v.sync === synced));

/** 上传到云端的部分 */
export const syncedWidgetData = (data: WidgetData) => pick(data, true);

/** 应用云端内容：只替换参与同步的组件，本机专用的保持不动 */
export const applySyncedWidgetData = (local: WidgetData, remote: unknown): WidgetData => ({
  ...pick(local, false),
  ...syncedWidgetData(readWidgetData(remote)),
});
