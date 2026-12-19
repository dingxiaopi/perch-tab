/**
 * 跨设备同步（可选，默认关闭，仅插件版）。
 *
 * 借助 chrome.storage.sync：用户在 Chrome 里登录并开启同步后，数据随浏览器账号同步——
 * 栖点自己仍然没有服务器、没有账号。
 *
 * - 三个命名空间各自独立：desktop（布局）、settings（设置）、data（待办/便签/倒数日/城市）。
 *   改一条待办不会重写整个桌面。
 * - 改动 3 秒后合并上传；内容指纹没变就跳过（chrome.storage.sync 每分钟最多 120 次写入）。
 * - 不同步：搜索历史（隐私）、番茄钟运行状态、本机上传的壁纸、本机上传的图片图标
 *   （图片图标换成占位符，应用时若本机有同一图标就保留本机图片）。
 * - 冲突：以最后写入为准。启动时若云端在上次同步后有更新 → 应用云端；否则本地有改动 → 上传。
 */
import { create } from 'zustand';
import { sanitizeGroups } from '@/lib/schema';
import { decodeChunks, encodeChunks, fingerprint, stableStringify } from '@/lib/syncCodec';
import { uid } from '@/lib/utils';
import { sanitizeData, useData } from './data';
import { useDesktop } from './desktop';
import { sanitizeSettings, useSettings, type Settings } from './settings';
import type { Group } from './types';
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

export type Namespace = 'desktop' | 'settings' | 'data';
const NAMESPACES: Namespace[] = ['desktop', 'settings', 'data'];

interface Meta {
  /** 块数 */
  n: number;
  /** 内容指纹 */
  h: string;
  /** 写入时间 */
  at: number;
  /** 写入设备 */
  d: string;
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

const SETTINGS_EXCLUDE: Array<keyof Settings> = ['minimal'];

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
        hot: d.hot,
        hotByWidget: d.hotByWidget,
      };
    }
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
    case 'data':
      useData.setState(sanitizeData(value, useData.getState()));
      return;
  }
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
    const { json, h } = this.local(ns);
    if (h === this.lastHash[ns]) return;
    const old = (await this.area.get([metaKey(ns)]))[metaKey(ns)] as Meta | undefined;
    if (old?.h === h) {
      this.lastHash[ns] = h;
      markSynced(ns, old.at);
      return;
    }
    const chunks = await encodeChunks(json);
    const meta: Meta = { n: chunks.length, h, at: Date.now(), d: useCloud.getState().device };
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
    markSynced(ns, meta.at);
  }

  async pull(ns: Namespace, silent = false): Promise<boolean> {
    const remote = await this.readRemote(ns);
    if (!remote) return false;
    this.lastHash[ns] = remote.meta.h;
    if (this.local(ns).h !== remote.meta.h) {
      this.applying = true;
      try {
        apply(ns, remote.value, silent);
      } finally {
        this.applying = false;
      }
      // 应用后按本机规则重新计算指纹，避免规范化差异导致回传
      this.lastHash[ns] = this.local(ns).h;
    }
    markSynced(ns, remote.meta.at);
    return true;
  }

  /** 启动 / 开启时对齐一次：云端在上次同步后有更新 → 应用；否则本地有改动 → 上传 */
  async reconcile(opts: { preferRemote?: boolean } = {}) {
    useCloud.setState({ busy: true });
    try {
      for (const ns of NAMESPACES) {
        const metaRaw = (await this.area.get([metaKey(ns)]))[metaKey(ns)] as Meta | undefined;
        const since = useCloud.getState().syncedAt[ns] ?? 0;
        if (metaRaw && (opts.preferRemote || metaRaw.at > since)) {
          if (await this.pull(ns, !opts.preferRemote)) continue;
        }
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

/** 应用启动时调用：已开启则开始同步 */
export function initCloudSync(area: SyncArea | null = chromeSyncArea()) {
  if (!area || engine || !useCloud.getState().enabled) return;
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
  engine = new CloudSync(area);
  engine.start();
  // 开启时如果云端已有数据（别的设备先开了同步），以云端为准，桌面布局可撤销
  await engine.reconcile({ preferRemote: true });
}

export async function syncNow() {
  await engine?.flush();
  await engine?.reconcile();
}
