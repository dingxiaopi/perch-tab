import { protect, reveal } from '@/lib/privateStorage';
/**
 * 跨设备同步（可选，默认关闭，仅插件版）。
 *
 * 借助 chrome.storage.sync：用户在 Chrome 里登录并开启同步后，数据随浏览器账号同步——
 * 栖点自己仍然没有服务器、没有账号。
 *
 * - 四个命名空间各自独立：desktop（布局）、settings（设置）、data（待办/便签/倒数日/城市）、
 *   widgets（声明了 sync 的组件，例如习惯打卡）。改一条待办不会重写整个桌面。
 *   widgets 单独存放，不认识它的旧版本不会读到，也就不会误删。
 * - 改动 3 秒后合并上传；内容指纹没变就跳过（chrome.storage.sync 每分钟最多 120 次写入）。
 * - 不同步：搜索历史（隐私）、番茄钟运行状态、本机上传的壁纸、本机上传的图片图标
 *   （图片图标换成占位符，应用时若本机有同一图标就保留本机图片）。
 * - 冲突：以上次同步的内容为基准做三方合并（lib/merge3.ts），两台设备各自新增、修改、删除的
 *   条目都保留；同一个值两边都改了才以云端为准，便签正文则两份都留。
 * - Chrome 离线时也会接受写入，联网后可能被另一台设备的版本整个换掉。所以元数据里记录
 *   「写入时见过哪些设备的哪次改动」，据此判断本机上次上传的内容对方到底有没有看到。
 */
import { create } from 'zustand';
import { sanitizeGroups } from '@/lib/schema';
import { merge3, type OnConflict } from '@/lib/merge3';
import { snapshotBeforeChange } from '@/lib/snapshots';
import { decodeChunks, encodeChunks, fingerprint, stableStringify } from '@/lib/syncCodec';
import { uid } from '@/lib/utils';
import { applySyncedWidgetData, syncedWidgetData } from '@/lib/widgetData';
import { sanitizeData, useData } from './data';
import { useDesktop } from './desktop';
import { sanitizeSettings, useSettings, type Settings } from './settings';
import type { Group } from './types';
import { isUnreadable } from './storage';
import { useUI } from './ui';
import { t } from '@/i18n';

/* ───────── 存储区抽象（测试里用内存实现） ───────── */

export interface SyncArea {
  get(keys: string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string[]): Promise<void>;
  onChanged(fn: (keys: string[]) => void): () => void;
}

export function chromeSyncArea(): SyncArea | null {
  if (typeof chrome === 'undefined' || !chrome.storage?.sync) return null;
  const area = chrome.storage.sync;
  return {
    get: (keys) => area.get(keys),
    set: (items) => area.set(items),
    remove: (keys) => area.remove(keys),
    onChanged: (fn) => {
      const l = (changes: Record<string, unknown>, name: string) => {
        if (name === 'sync') fn(Object.keys(changes));
      };
      chrome.storage.onChanged.addListener(l);
      return () => chrome.storage.onChanged.removeListener(l);
    },
  };
}

/* ───────── 命名空间 ───────── */

export type Namespace = 'desktop' | 'settings' | 'data' | 'widgets';
const NAMESPACES: Namespace[] = ['desktop', 'settings', 'data', 'widgets'];

interface Meta {
  /** 块数 */
  n: number;
  /** 内容指纹 */
  h: string;
  /** 写入时间 */
  at: number;
  /** 写入设备 */
  d: string;
  /** 写入时已经包含的各设备改动：设备 → 时间戳 */
  v?: Record<string, number>;
}

const metaKey = (ns: Namespace) => `lt:${ns}`;
const chunkKey = (ns: Namespace, i: number) => `lt:${ns}:${i}`;

/** 本机上传的图片（dataURL）不同步，换成占位符 */
const LOCAL_IMAGE = 'local:';

function stripGroups(groups: Group[]): Group[] {
  const strip = <T extends { type: string; icon?: { src?: string } }>(it: T): T =>
    it.type === 'site' && it.icon?.src?.startsWith('data:')
      ? { ...it, icon: { ...it.icon, src: LOCAL_IMAGE } }
      : it;
  return groups.map((g) => ({
    ...g,
    items: g.items.map((it) =>
      it.type === 'folder' ? { ...it, children: it.children.map(strip) } : strip(it),
    ),
  }));
}

/** 占位符还原为本机图片；本机没有这个图标时退回自动图标 */
function restoreGroups(remote: unknown, local: Group[]): unknown {
  if (!Array.isArray(remote)) return remote;
  const localSrc = new Map<string, string>();
  for (const g of local)
    for (const it of g.items) {
      const sites = it.type === 'folder' ? it.children : it.type === 'site' ? [it] : [];
      for (const s of sites) if (s.icon.src) localSrc.set(s.id, s.icon.src);
    }
  const fix = (it: Record<string, unknown>) => {
    const icon = it.icon as { src?: string; mode?: string } | undefined;
    if (icon?.src !== LOCAL_IMAGE) return it;
    const src = localSrc.get(it.id as string);
    return { ...it, icon: src ? { ...icon, src } : { ...icon, src: undefined, mode: 'auto' } };
  };
  return remote.map((g: Record<string, unknown>) => ({
    ...g,
    items: Array.isArray(g.items)
      ? g.items.map((it: Record<string, unknown>) =>
          it?.type === 'folder' && Array.isArray(it.children)
            ? { ...it, children: it.children.map(fix) }
            : fix(it),
        )
      : g.items,
  }));
}

const SETTINGS_EXCLUDE: Array<keyof Settings> = ['minimal', 'notify'];

function snapshot(ns: Namespace): unknown {
  switch (ns) {
    case 'desktop':
      return stripGroups(useDesktop.getState().groups);
    case 'settings': {
      const s = useSettings.getState();
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(sanitizeSettings(s)) as Array<keyof Settings>)
        if (!SETTINGS_EXCLUDE.includes(k)) out[k] = s[k];
      // 本机上传的壁纸存在 IndexedDB，别的设备拿不到
      if (s.wallpaper.type === 'upload') delete out.wallpaper;
      return out;
    }
    case 'data': {
      const d = useData.getState();
      return {
        todos: d.todos,
        notes: d.notes,
        countdowns: d.countdowns,
        countdownsByWidget: d.countdownsByWidget,
        city: d.city,
        offWork: d.offWork,
        zones: d.zones,
        fx: d.fx,
        hot: { sources: d.hot.sources },
        hotByWidget: Object.fromEntries(
          Object.entries(d.hotByWidget).map(([id, c]) => [id, { sources: c.sources }]),
        ),
      };
    }
    case 'widgets':
      return syncedWidgetData(useData.getState().widgetData);
  }
}

function apply(ns: Namespace, value: unknown, silent: boolean) {
  switch (ns) {
    case 'desktop': {
      const groups = sanitizeGroups(restoreGroups(value, useDesktop.getState().groups));
      if (!groups) return;
      const st = useDesktop.getState();
      st.checkpoint();
      st.replaceGroups(groups);
      if (!groups.some((g) => g.id === st.activeGroupId))
        useDesktop.setState({ activeGroupId: groups[0]!.id });
      if (!silent)
        useUI.getState().toast(t('cloud.applied'), {
          label: t('common.undo'),
          run: () => useDesktop.getState().undo(),
        });
      return;
    }
    case 'settings':
      useSettings.getState().patch(sanitizeSettings(value));
      return;
    case 'data': {
      const current = useData.getState();
      const data = sanitizeData(value, current);
      // Only accept fields produced by the sync projection. Older clients included private URLs.
      const allowed = snapshot('data') as object;
      for (const field of Object.keys(data)) {
        if (!Object.hasOwn(allowed, field)) Reflect.deleteProperty(data, field);
      }
      if (data.hot) data.hot.api = current.hot.api;
      if (data.hotByWidget) {
        for (const [id, c] of Object.entries(data.hotByWidget))
          c.api = current.hotByWidget[id]?.api ?? '';
        for (const [id, c] of Object.entries(current.hotByWidget))
          if (c.api && !Object.hasOwn(data.hotByWidget, id)) data.hotByWidget[id] = c;
      }
      useData.setState(data);
      return;
    }
    case 'widgets':
      useData.setState((s) => ({ widgetData: applySyncedWidgetData(s.widgetData, value) }));
      return;
  }
}

/* ───────── 合并基准 ───────── */

interface Baseline {
  /** 最近一次从云端得到的内容 */
  base?: string;
  /** 之后由本机上传的内容（旧 → 新），对方可能只看到了其中前几次 */
  pushed: Array<{ json: string; at: number }>;
  seen: Record<string, number>;
}

const baselineKey = (ns: Namespace) => `lifetab:cloud-base:${ns}`;

/** 每次都从存储里读：同一台设备的多个标签页共用一份 */
function readBaseline(ns: Namespace): Baseline {
  try {
    const raw = JSON.parse(
      reveal(baselineKey(ns), localStorage.getItem(baselineKey(ns)) ?? '{}'),
    ) as Partial<Baseline>;
    return { ...raw, pushed: raw.pushed ?? [], seen: raw.seen ?? {} };
  } catch {
    return { pushed: [], seen: {} };
  }
}

function writeBaseline(ns: Namespace, value: Baseline) {
  try {
    localStorage.setItem(baselineKey(ns), protect(baselineKey(ns), JSON.stringify(value)));
  } catch {
    // 存不下时删掉旧基准：用错误的基准合并会误删，没有基准则退回「以云端为准」
    localStorage.removeItem(baselineKey(ns));
  }
}

/**
 * 云端这一版本机还没见过吗？各设备的时钟不一定准，所以看的是「见没见过」，不比较先后。
 * 没有合并基准时（旧版本升级上来）仍按时间判断，以免旧的云端内容盖掉本机改动。
 */
function isFresh(ns: Namespace, meta: Meta): boolean {
  const { base, pushed, seen } = readBaseline(ns);
  if (base === undefined && !pushed.length)
    return meta.at > (useCloud.getState().syncedAt[ns] ?? 0);
  return seen[meta.d] !== meta.at;
}

/**
 * 和这一版云端内容的共同起点：对方写入时见过的、本机最后一次上传。
 * 都没见过时用更早的基准——起点偏旧只会多留内容，偏新则会误删。
 */
function originFor(baseline: Baseline, meta: Meta, device: string): string | undefined {
  const acked = meta.v?.[device] ?? 0;
  return (
    baseline.pushed.findLast((x) => x.at <= acked)?.json ??
    baseline.base ??
    baseline.pushed[0]?.json
  );
}

const PUSHES_KEPT = 5;
/** 超出份数时丢掉中间的，始终保留最早一份作为兜底的起点 */
const keepPushes = (list: Baseline['pushed']) =>
  list.length > PUSHES_KEPT ? [list[0]!, ...list.slice(1 - PUSHES_KEPT)] : list;

function clearBaselines() {
  for (const ns of NAMESPACES) localStorage.removeItem(baselineKey(ns));
}

/** 同一张便签两边都写了：一份包含另一份时取长的，否则都留下 */
const keepBothNotes: OnConflict = (path, local, remote) => {
  if (path[0] !== 'notes' || path[2] !== 'text') return remote;
  if (typeof local !== 'string' || typeof remote !== 'string') return remote;
  if (remote.includes(local)) return remote;
  if (local.includes(remote)) return local;
  return `${remote}\n\n———\n\n${local}`;
};

const isDays = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x));

/** 两边都改过的日期列表（打卡记录）逐天合并：各自新增的都留下，任一方取消的都去掉 */
const mergeDays: OnConflict = (_path, local, remote, base) => {
  if (!isDays(local) || !isDays(remote)) return remote;
  const before = new Set(isDays(base) ? base : []);
  const [l, r] = [new Set(local), new Set(remote)];
  return [...new Set([...local, ...remote])]
    .filter((day) => !before.has(day) || (l.has(day) && r.has(day)))
    .sort();
};

/** 同一个图标在两台设备上被移到不同分组时会出现两次，只留第一处 */
function dropDuplicates(groups: unknown): unknown {
  if (!Array.isArray(groups)) return groups;
  const seen = new Set<string>();
  const unique = (items: unknown): unknown =>
    Array.isArray(items)
      ? items
          .filter((x: { id?: string }) => {
            if (!x?.id || seen.has(x.id)) return !x?.id;
            seen.add(x.id);
            return true;
          })
          .map((x: { children?: unknown }) =>
            x.children ? { ...x, children: unique(x.children) } : x,
          )
      : items;
  return groups.map((g: { items?: unknown }) => ({ ...g, items: unique(g.items) }));
}

/* ───────── 状态 ───────── */

const STATE_KEY = 'lifetab:cloud';

export interface CloudState {
  enabled: boolean;
  device: string;
  /** 每个命名空间最后一次同步（上传或应用）对应的云端时间戳 */
  syncedAt: Partial<Record<Namespace, number>>;
  busy: boolean;
  error: string | null;
}

function loadState(): Pick<CloudState, 'enabled' | 'device' | 'syncedAt'> {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY) ?? '{}') as Partial<CloudState>;
    return {
      enabled: raw.enabled === true,
      device: typeof raw.device === 'string' ? raw.device : uid('d'),
      syncedAt: raw.syncedAt && typeof raw.syncedAt === 'object' ? raw.syncedAt : {},
    };
  } catch {
    return { enabled: false, device: uid('d'), syncedAt: {} };
  }
}

export const useCloud = create<CloudState>()(() => ({
  ...loadState(),
  busy: false,
  error: null,
}));

useCloud.subscribe((s) => {
  try {
    localStorage.setItem(
      STATE_KEY,
      JSON.stringify({ enabled: s.enabled, device: s.device, syncedAt: s.syncedAt }),
    );
  } catch {
    /* noop */
  }
});

const markSynced = (ns: Namespace, at: number) =>
  useCloud.setState((s) => ({ syncedAt: { ...s.syncedAt, [ns]: at }, error: null }));

function describeError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/QUOTA_BYTES/i.test(msg)) return t('cloud.quota');
  if (/MAX_WRITE_OPERATIONS/i.test(msg)) return t('cloud.rate');
  return t('cloud.failed');
}

/* ───────── 引擎 ───────── */

function hasLegacyUrls(value: unknown) {
  const data = value as { hot?: unknown; hotByWidget?: Record<string, unknown> };
  return [data?.hot, ...Object.values(data?.hotByWidget ?? {})].some(
    (c) => !!c && typeof c === 'object' && 'api' in c,
  );
}

export const PUSH_DELAY = 3000;

export class CloudSync {
  private lastHash: Partial<Record<Namespace, string>> = {};
  private timers: Partial<Record<Namespace, ReturnType<typeof setTimeout>>> = {};
  private applying = false;
  private disposers: Array<() => void> = [];

  constructor(private area: SyncArea) {}

  private local(ns: Namespace) {
    const json = stableStringify(snapshot(ns));
    return { json, h: fingerprint(json) };
  }

  private async readRemote(ns: Namespace): Promise<{ meta: Meta; value: unknown } | null> {
    const metaRaw = (await this.area.get([metaKey(ns)]))[metaKey(ns)] as Meta | undefined;
    if (!metaRaw || typeof metaRaw.n !== 'number') return null;
    const keys = Array.from({ length: metaRaw.n }, (_, i) => chunkKey(ns, i));
    const got = await this.area.get(keys);
    const chunks = keys.map((k) => got[k]);
    if (chunks.some((c) => typeof c !== 'string')) return null; // 还没传完整
    const json = await decodeChunks(chunks as string[]);
    if (fingerprint(json) !== metaRaw.h) return null;
    return { meta: metaRaw, value: JSON.parse(json) };
  }

  async push(ns: Namespace) {
    if (this.local(ns).h === this.lastHash[ns]) return;
    const old = (await this.area.get([metaKey(ns)]))[metaKey(ns)] as Meta | undefined;
    const { device } = useCloud.getState();
    // 另一台设备刚写过、本机还没应用：先合并，再上传合并后的结果
    if (old && old.d !== device && isFresh(ns, old)) await this.pull(ns, true);
    const { json, h } = this.local(ns);
    if (old?.h === h) {
      this.lastHash[ns] = h;
      markSynced(ns, old.at);
      return;
    }
    const chunks = await encodeChunks(json);
    const baseline = readBaseline(ns);
    // 同一台设备的时间戳严格递增，才能用来区分先后两次写入
    const at = Math.max(Date.now(), (baseline.seen[device] ?? 0) + 1);
    const seen = { ...baseline.seen, [device]: at };
    const meta: Meta = { n: chunks.length, h, at, d: device, v: seen };
    const items: Record<string, unknown> = {};
    chunks.forEach((c, i) => (items[chunkKey(ns, i)] = c));
    // 元数据和块在同一次 set 里写入：对方收到变更时数据是完整的
    items[metaKey(ns)] = meta;
    await this.area.set(items);
    if (old && old.n > chunks.length)
      await this.area.remove(
        Array.from({ length: old.n - chunks.length }, (_, i) => chunkKey(ns, chunks.length + i)),
      );
    this.lastHash[ns] = h;
    writeBaseline(ns, {
      base: baseline.base,
      pushed: keepPushes([...baseline.pushed, { json, at }]),
      seen,
    });
    markSynced(ns, meta.at);
  }

  /**
   * replace：不合并，直接用云端内容替换本机（第一次开启同步时）。
   * 组件数据例外：没有共同起点时也合并，两台设备此前各自的打卡记录都留下。
   */
  async pull(ns: Namespace, silent = false, replace = false): Promise<boolean> {
    const remote = await this.readRemote(ns);
    if (!remote) return false;
    const { meta } = remote;
    const { device } = useCloud.getState();
    const baseline = readBaseline(ns);
    const local = this.local(ns);
    const widgets = ns === 'widgets';
    const origin = originFor(baseline, meta, device) ?? (widgets ? '{}' : undefined);
    const changed =
      (!replace || widgets) && origin !== undefined && local.json !== origin && local.h !== meta.h;
    let value = remote.value;
    if (changed) {
      value = merge3(
        JSON.parse(origin),
        JSON.parse(local.json),
        remote.value,
        widgets ? mergeDays : keepBothNotes,
      );
      if (ns === 'desktop') value = dropDuplicates(value);
    }
    if (local.h !== meta.h) {
      this.applying = true;
      try {
        apply(ns, value, silent);
      } finally {
        this.applying = false;
      }
    }
    // A legacy remote record should be overwritten by the clean projection, even on first sync.
    const legacy = ns === 'data' && hasLegacyUrls(remote.value);
    const merged = legacy || (changed && fingerprint(stableStringify(value)) !== meta.h);
    const now = this.local(ns);
    // 合并出了云端没有的内容，需要上传；否则按本机规则重新计算指纹，避免规范化差异导致回传
    this.lastHash[ns] = merged ? meta.h : now.h;
    writeBaseline(ns, {
      base: merged && !legacy ? stableStringify(remote.value) : now.json,
      pushed: [],
      seen: { ...baseline.seen, ...meta.v, [meta.d]: meta.at },
    });
    markSynced(ns, meta.at);
    if (merged) this.schedule(ns);
    return true;
  }

  /** 启动 / 开启时对齐一次：云端在上次同步后有更新 → 应用；否则本地有改动 → 上传 */
  async reconcile(opts: { preferRemote?: boolean } = {}) {
    useCloud.setState({ busy: true });
    try {
      for (const ns of NAMESPACES) {
        const metaRaw = (await this.area.get([metaKey(ns)]))[metaKey(ns)] as Meta | undefined;
        if (metaRaw && (opts.preferRemote || isFresh(ns, metaRaw)))
          await this.pull(ns, !opts.preferRemote, opts.preferRemote);
        await this.push(ns);
      }
    } catch (e) {
      useCloud.setState({ error: describeError(e) });
    } finally {
      useCloud.setState({ busy: false });
    }
  }

  private schedule(ns: Namespace) {
    if (this.applying) return;
    clearTimeout(this.timers[ns]);
    this.timers[ns] = setTimeout(() => {
      this.push(ns).catch((e) => {
        useCloud.setState({ error: describeError(e) });
        // 配额/频率错误：稍后重试
        this.timers[ns] = setTimeout(() => this.schedule(ns), 60_000);
      });
    }, PUSH_DELAY);
  }

  start() {
    this.disposers.push(
      useDesktop.subscribe((s, p) => s.groups !== p.groups && this.schedule('desktop')),
      useSettings.subscribe(() => this.schedule('settings')),
      useData.subscribe(
        (s, p) =>
          (s.todos !== p.todos ||
            s.notes !== p.notes ||
            s.countdowns !== p.countdowns ||
            s.countdownsByWidget !== p.countdownsByWidget ||
            s.city !== p.city ||
            s.offWork !== p.offWork ||
            s.zones !== p.zones ||
            s.fx !== p.fx ||
            s.hotByWidget !== p.hotByWidget ||
            s.hot !== p.hot) &&
          this.schedule('data'),
      ),
      useData.subscribe((s, p) => s.widgetData !== p.widgetData && this.schedule('widgets')),
      this.area.onChanged((keys) => {
        for (const ns of NAMESPACES) {
          if (!keys.includes(metaKey(ns))) continue;
          void this.area.get([metaKey(ns)]).then((r) => {
            const meta = r[metaKey(ns)] as Meta | undefined;
            // 本机（含本机其它标签页）写入的不用应用：本机标签页之间已经通过 localStorage 同步
            if (!meta || meta.d === useCloud.getState().device) return;
            return this.pull(ns).catch((e) => useCloud.setState({ error: describeError(e) }));
          });
        }
      }),
    );
  }

  /** 立即上传尚在等待中的改动 */
  async flush() {
    const pendingNs = NAMESPACES.filter((ns) => this.timers[ns] !== undefined);
    for (const ns of pendingNs) clearTimeout(this.timers[ns]);
    this.timers = {};
    await Promise.all(pendingNs.map((ns) => this.push(ns)));
  }

  stop() {
    for (const t of Object.values(this.timers)) clearTimeout(t);
    this.timers = {};
    for (const d of this.disposers) d();
    this.disposers = [];
  }
}

/* ───────── 对外接口 ───────── */

let engine: CloudSync | null = null;

export const cloudAvailable = () => chromeSyncArea() !== null;

const STORES: Record<Namespace, string> = {
  desktop: 'lifetab:desktop',
  settings: 'lifetab:settings',
  data: 'lifetab:data',
  widgets: 'lifetab:data',
};

/**
 * 本机数据读不出来时，屏幕上是默认内容。照常合并会被当成「用户删光了」，连其他设备上的也删掉。
 * 所以忘掉同步起点，这一部分以云端为准，正好也能把数据找回来。
 */
function forgetUnreadable() {
  for (const ns of NAMESPACES) {
    if (!isUnreadable(STORES[ns])) continue;
    localStorage.removeItem(baselineKey(ns));
    useCloud.setState((s) => ({ syncedAt: { ...s.syncedAt, [ns]: undefined } }));
  }
}

/** 应用启动时调用：已开启则开始同步 */
export function initCloudSync(area: SyncArea | null = chromeSyncArea()) {
  if (!area || engine || !useCloud.getState().enabled) return;
  forgetUnreadable();
  engine = new CloudSync(area);
  engine.start();
  void engine.reconcile();
}

export async function setCloudSync(on: boolean, area: SyncArea | null = chromeSyncArea()) {
  if (!area) return;
  if (!on) {
    engine?.stop();
    engine = null;
    useCloud.setState({ enabled: false, error: null });
    return;
  }
  useCloud.setState({ enabled: true, error: null });
  // 云端内容会替换本机的，先留一份，可在「设置 → 数据 → 自动备份」找回
  if (typeof indexedDB !== 'undefined') await snapshotBeforeChange();
  clearBaselines();
  engine = new CloudSync(area);
  engine.start();
  // 开启时如果云端已有数据（别的设备先开了同步），以云端为准，桌面布局可撤销
  await engine.reconcile({ preferRemote: true });
}

export async function syncNow() {
  await engine?.flush();
  await engine?.reconcile();
}
