import { beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeChunks, encodeChunks, fingerprint, stableStringify } from '@/lib/syncCodec';
import { CloudSync, PUSH_DELAY, useCloud, type SyncArea } from './cloud';
import { useData } from './data';
import { useDesktop } from './desktop';
import { useSettings } from './settings';
import { discardPendingWrites } from './storage';
import type { Group, SiteItem } from './types';

/** 内存版 chrome.storage.sync */
function fakeArea() {
  const m = new Map<string, unknown>();
  const listeners = new Set<(keys: string[]) => void>();
  const area: SyncArea & { m: Map<string, unknown>; sets: number } = {
    m,
    sets: 0,
    async get(keys) {
      const out: Record<string, unknown> = {};
      for (const k of keys ?? [...m.keys()]) if (m.has(k)) out[k] = structuredClone(m.get(k));
      return out;
    },
    async set(items) {
      area.sets++;
      for (const [k, v] of Object.entries(items)) m.set(k, structuredClone(v));
      for (const l of listeners) l(Object.keys(items));
    },
    async remove(keys) {
      for (const k of keys) m.delete(k);
    },
    onChanged(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return area;
}

const site = (id: string, src?: string): SiteItem => ({
  id,
  type: 'site',
  name: id,
  url: `https://${id}.com`,
  icon: src ? { mode: 'image', src } : { mode: 'auto' },
});

const groups = (...items: SiteItem[]): Group[] => [{ id: 'g1', name: 'A', icon: 'home', items }];
const ids = () => useDesktop.getState().groups[0]!.items.map((i) => i.id);

/** 模拟另一台设备写入某个命名空间 */
async function writeAsOtherDevice(area: SyncArea, ns: string, value: unknown, at = Date.now()) {
  const json = stableStringify(value);
  const chunks = await encodeChunks(json);
  const items: Record<string, unknown> = {};
  chunks.forEach((c, i) => (items[`lt:${ns}:${i}`] = c));
  items[`lt:${ns}`] = { n: chunks.length, h: fingerprint(json), at, d: 'other-device' };
  await area.set(items);
}

const flushAsync = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  useDesktop.setState({ groups: groups(site('a'), site('b')), activeGroupId: 'g1', undoStack: [] });
  useCloud.setState({ device: 'this-device', syncedAt: {}, error: null });
  for (const ns of ['desktop', 'settings', 'data'])
    localStorage.removeItem('lifetab:cloud-base:' + ns);
  discardPendingWrites();
});

describe('codec', () => {
  it('round-trips through compressed chunks', async () => {
    const json = JSON.stringify({
      text: '你好'.repeat(5000),
      n: Array.from({ length: 999 }, Math.random),
    });
    const chunks = await encodeChunks(json, 1000);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 1000)).toBe(true);
    expect(await decodeChunks(chunks)).toBe(json);
  });

  it('stable stringify ignores key order', () => {
    expect(stableStringify({ b: 1, a: { d: 1, c: 2 } })).toBe(
      stableStringify({ a: { c: 2, d: 1 }, b: 1 }),
    );
  });
});

describe('cloud sync', () => {
  it('pushes once and skips unchanged content', async () => {
    const area = fakeArea();
    const sync = new CloudSync(area);
    await sync.push('desktop');
    expect(area.m.get('lt:desktop')).toMatchObject({ n: 1, d: 'this-device' });
    const sets = area.sets;
    await sync.push('desktop');
    expect(area.sets).toBe(sets);
  });

  it('never uploads local image data, and restores it on apply', async () => {
    const area = fakeArea();
    const sync = new CloudSync(area);
    useDesktop.setState({ groups: groups(site('a', 'data:image/png;base64,AAAA'), site('b')) });
    await sync.push('desktop');
    const chunks = [...area.m.entries()]
      .filter(([k]) => k.startsWith('lt:desktop:'))
      .map(([, v]) => v as string);
    const uploaded = await decodeChunks(chunks);
    expect(uploaded).not.toContain('data:image');

    // 另一台设备重排后回传：本机的图片仍在
    const remote = JSON.parse(uploaded) as Group[];
    remote[0]!.items.reverse();
    await writeAsOtherDevice(area, 'desktop', remote);
    await sync.pull('desktop', true);
    expect(ids()).toEqual(['b', 'a']);
    const a = useDesktop.getState().groups[0]!.items[1] as SiteItem;
    expect(a.icon.src).toBe('data:image/png;base64,AAAA');
  });

  it('falls back to the auto icon when the image only exists on the other device', async () => {
    const area = fakeArea();
    const sync = new CloudSync(area);
    await writeAsOtherDevice(area, 'desktop', groups(site('z', 'local:')));
    await sync.pull('desktop', true);
    expect(useDesktop.getState().groups[0]!.items[0]).toMatchObject({ icon: { mode: 'auto' } });
  });

  it('applies changes from another device live, and they are undoable', async () => {
    const area = fakeArea();
    const sync = new CloudSync(area);
    sync.start();
    await writeAsOtherDevice(area, 'desktop', groups(site('x')));
    await vi.waitFor(() => expect(ids()).toEqual(['x']));
    useDesktop.getState().undo();
    expect(ids()).toEqual(['a', 'b']);
    sync.stop();
  });

  it('ignores its own writes', async () => {
    const area = fakeArea();
    const sync = new CloudSync(area);
    sync.start();
    const spy = vi.spyOn(sync, 'pull');
    await sync.push('desktop');
    await flushAsync();
    expect(spy).not.toHaveBeenCalled();
    sync.stop();
  });

  it('debounces local changes into one upload', async () => {
    vi.useFakeTimers();
    const area = fakeArea();
    const sync = new CloudSync(area);
    sync.start();
    for (let i = 0; i < 5; i++) useDesktop.getState().moveItem('a', 'g1', i % 2);
    expect(area.sets).toBe(0);
    await vi.advanceTimersByTimeAsync(PUSH_DELAY + 10);
    vi.useRealTimers();
    await vi.waitFor(() => expect(area.sets).toBe(1));
    sync.stop();
  });

  it('reconcile: remote newer than last sync wins, otherwise local is uploaded', async () => {
    const area = fakeArea();
    const sync = new CloudSync(area);
    await writeAsOtherDevice(area, 'desktop', groups(site('remote')), 1000);

    useCloud.setState({ syncedAt: { desktop: 2000 } }); // 已经同步过这个版本，之后本地有改动
    await sync.reconcile();
    expect(ids()).toEqual(['a', 'b']);
    expect(area.m.get('lt:desktop')).toMatchObject({ d: 'this-device' });

    await writeAsOtherDevice(area, 'desktop', groups(site('newer')), Date.now() + 10_000);
    await sync.reconcile();
    expect(ids()).toEqual(['newer']);
  });

  it('removes stale chunks when the payload shrinks', async () => {
    const area = fakeArea();
    const sync = new CloudSync(area);
    // 构造一个大的布局（随机名字，压缩不掉）
    const many = Array.from({ length: 400 }, (_, i) => ({
      ...site(`s${i}`),
      name: Math.random().toString(36).repeat(4),
    }));
    useDesktop.setState({ groups: groups(...many) });
    await sync.push('desktop');
    const n = (area.m.get('lt:desktop') as { n: number }).n;
    expect(n).toBeGreaterThan(1);
    useDesktop.setState({ groups: groups(site('a')) });
    await sync.push('desktop');
    expect([...area.m.keys()].filter((k) => k.startsWith('lt:desktop:'))).toEqual(['lt:desktop:0']);
  });

  it('syncs only widget data marked for sync, and never drops local-only data', async () => {
    const area = fakeArea();
    const sync = new CloudSync(area);
    useData.setState({
      widgetData: {
        habit: { cards: { a: { items: ['private'] } } },
        shared: { sync: true, shared: { n: 1 } },
      },
    });
    await sync.push('data');
    const chunks = [...area.m.entries()]
      .filter(([k]) => k.startsWith('lt:data:'))
      .map(([, v]) => v as string);
    const uploaded = JSON.parse(await decodeChunks(chunks));
    expect(uploaded.widgetData).toEqual({ shared: { sync: true, shared: { n: 1 } } });

    // 另一台设备改了同步内容，还多了本机不认识的组件
    uploaded.widgetData.shared.shared.n = 2;
    uploaded.widgetData.future = { sync: true, cards: { z: { any: 'thing' } } };
    await writeAsOtherDevice(area, 'data', uploaded, Date.now() + 1000);
    await sync.pull('data', true);
    expect(useData.getState().widgetData).toEqual({
      habit: { cards: { a: { items: ['private'] } } },
      shared: { sync: true, shared: { n: 2 } },
      future: { sync: true, cards: { z: { any: 'thing' } } },
    });

    // 旧版本上传的内容没有这个字段，本机数据不受影响
    delete uploaded.widgetData;
    await writeAsOtherDevice(area, 'data', uploaded, Date.now() + 2000);
    await sync.pull('data', true);
    expect(Object.keys(useData.getState().widgetData).sort()).toEqual([
      'future',
      'habit',
      'shared',
    ]);
    useData.setState({ widgetData: {} });
  });

  it('syncs settings and subscriptions while keeping reading links and history local', async () => {
    const area = fakeArea();
    const sync = new CloudSync(area);
    useData.setState({
      history: ['secret query'],
      reading: [
        { url: 'https://example.org/private', title: 'local link', read: false, savedAt: 1 },
      ],
      feedChoices: { card: 'weibo' },
      hotByWidget: { card: { sources: ['weibo', 'v2ex'], api: '' } },
    });
    await sync.push('data');
    const chunks = [...area.m.entries()]
      .filter(([k]) => k.startsWith('lt:data:'))
      .map(([, v]) => v as string);
    const uploaded = JSON.parse(await decodeChunks(chunks));
    expect(uploaded).not.toHaveProperty('history');
    expect(uploaded).not.toHaveProperty('reading');
    expect(uploaded).not.toHaveProperty('feedChoices');
    expect(uploaded.hotByWidget.card.sources).toEqual(['weibo', 'v2ex']);

    await writeAsOtherDevice(area, 'settings', { iconSize: 80, iconStyle: 'glass', evil: true });
    await sync.pull('settings', true);
    expect(useSettings.getState().iconSize).toBe(80);
    expect(useSettings.getState().iconStyle).toBe('glass');
  });
});

describe('merging edits from two devices', () => {
  const todo = (id: string, p: object = {}) => ({ id, text: id, done: false, createdAt: 1, ...p });
  const todos = () => useData.getState().todos.map((x) => x.id);

  /** 一台设备：切换到它时载入它自己的本机数据，离开时存回去 */
  function device(name: string, area: SyncArea) {
    const sync = new CloudSync(area);
    let state = { data: useData.getState(), groups: useDesktop.getState().groups, at: {} };
    let baseline: Record<string, string> = {};
    const keys = ['desktop', 'settings', 'data'].map((ns) => 'lifetab:cloud-base:' + ns);
    return async <T>(fn: (sync: CloudSync) => T | Promise<T>): Promise<T> => {
      useData.setState(state.data);
      useDesktop.setState({ groups: state.groups });
      useCloud.setState({ device: name, syncedAt: state.at });
      for (const k of keys)
        if (baseline[k]) localStorage.setItem(k, baseline[k]);
        else localStorage.removeItem(k);
      const result = await fn(sync);
      state = {
        data: useData.getState(),
        groups: useDesktop.getState().groups,
        at: useCloud.getState().syncedAt,
      };
      baseline = Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k) ?? '']));
      sync.stop();
      return result;
    };
  }

  async function pair(area = fakeArea()) {
    useData.setState({ todos: [todo('a'), todo('b')], notes: {} });
    const A = device('A', area);
    const B = device('B', area);
    await A((s) => s.reconcile());
    await B((s) => s.reconcile({ preferRemote: true }));
    await A((s) => s.reconcile());
    return { area, A, B };
  }

  it('keeps additions, edits and deletions made on both devices while apart', async () => {
    const { A, B } = await pair();
    await A(() =>
      useData.setState({ todos: [todo('from-a'), todo('a', { done: true }), todo('b')] }),
    );
    await B(() => useData.setState({ todos: [todo('from-b'), todo('a')] })); // 删除 b
    await A((s) => s.reconcile());
    await B((s) => s.reconcile());
    await A((s) => s.reconcile());
    const a = await A(() => useData.getState().todos);
    const b = await B(() => useData.getState().todos);
    expect(a.map((x) => x.id).sort()).toEqual(['a', 'from-a', 'from-b']);
    expect(a.find((x) => x.id === 'a')!.done).toBe(true);
    expect(b).toEqual(a);
  });

  it('survives Chrome replacing an offline upload with the other device’s version', async () => {
    const { area, A, B } = await pair();
    const before = new Map(area.m);
    // A 离线：上传只进了本地缓存，没有到服务器
    await A((s) => {
      useData.setState({ todos: [todo('offline'), todo('a'), todo('b')] });
      return s.push('data');
    });
    area.m.clear();
    for (const [k, v] of before) area.m.set(k, v);
    await B((s) => {
      useData.setState({ todos: [todo('online'), todo('a'), todo('b')] });
      return s.push('data');
    });
    // A 联网，缓存被换成 B 的版本
    await A((s) => s.reconcile());
    expect((await A(todos)).sort()).toEqual(['a', 'b', 'offline', 'online']);
    await B((s) => s.reconcile());
    expect((await B(todos)).sort()).toEqual(['a', 'b', 'offline', 'online']);
  });

  it('does not bring back a task the other device deleted after seeing it', async () => {
    const { A, B } = await pair();
    await A((s) => {
      useData.setState({ todos: [todo('x'), todo('a'), todo('b')] });
      return s.push('data');
    });
    await B(async (s) => {
      await s.reconcile();
      useData.setState({ todos: useData.getState().todos.filter((t) => t.id !== 'x') });
      await s.push('data');
    });
    await A((s) => s.reconcile());
    expect(await A(todos)).toEqual(['a', 'b']);
  });

  it('merges before uploading when the other device wrote in the meantime', async () => {
    const { A, B } = await pair();
    await B((s) => {
      useData.setState({ todos: [todo('b1'), ...useData.getState().todos] });
      return s.push('data');
    });
    await A((s) => {
      useData.setState({ todos: [todo('a1'), ...useData.getState().todos] });
      return s.push('data');
    });
    await B((s) => s.reconcile());
    expect((await B(todos)).sort()).toEqual(['a', 'a1', 'b', 'b1']);
  });

  it('keeps both versions of a note edited on both devices', async () => {
    const { A, B } = await pair();
    const note = (text: string) => useData.setState({ notes: { n: { text, color: 'pink' } } });
    await A((s) => (note('甲写的'), s.reconcile()));
    await B((s) => (note('乙写的'), s.reconcile()));
    expect(await B(() => useData.getState().notes.n!.text)).toBe('甲写的\n\n———\n\n乙写的');
  });

  it('merges desktops without duplicating an icon moved on both devices', async () => {
    const area = fakeArea();
    const two = (g1: SiteItem[], g2: SiteItem[]): Group[] => [
      { id: 'g1', name: 'A', icon: 'home', items: g1 },
      { id: 'g2', name: 'B', icon: 'home', items: g2 },
      { id: 'g3', name: 'C', icon: 'home', items: [] },
    ];
    useDesktop.setState({ groups: two([site('a'), site('b')], []) });
    const { A, B } = await pair(area);
    await A((s) => {
      useDesktop.setState({ groups: two([site('b'), site('new')], [site('a')]) });
      return s.reconcile();
    });
    await B((s) => {
      const next = two([site('b')], []);
      next[2]!.items = [site('a')];
      useDesktop.setState({ groups: next });
      return s.reconcile();
    });
    const all = await B(() => useDesktop.getState().groups.map((g) => g.items.map((x) => x.id)));
    expect(all).toEqual([['b', 'new'], ['a'], []]);
  });

  it('settles: nothing left to upload after both devices agree', async () => {
    const { area, A, B } = await pair();
    await A(() => useData.setState({ todos: [todo('1'), ...useData.getState().todos] }));
    await B(() => useData.setState({ todos: [todo('2'), ...useData.getState().todos] }));
    for (let i = 0; i < 3; i++) {
      await A((s) => s.reconcile());
      await B((s) => s.reconcile());
    }
    const sets = area.sets;
    await A((s) => s.reconcile());
    await B((s) => s.reconcile());
    expect(area.sets).toBe(sets);
  });
});
