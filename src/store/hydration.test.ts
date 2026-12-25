/**
 * 回归测试：store 在「模块加载时」同步读入本地数据。
 * 之前 settings 的校验函数用到一个定义在 create() 之后的常量，读入时抛错被 zustand 静默吞掉，
 * 结果每次打开新标签页设置都回到默认。其它测试都在模块加载之后才手动 rehydrate，所以没发现。
 * 这里每次都重新导入模块，走真实的启动路径。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const write = (key: string, state: unknown) =>
  localStorage.setItem(key, JSON.stringify({ version: 1, state }));

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

describe('hydration on startup', () => {
  it('says so when saved data cannot be read, instead of quietly showing defaults', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('lifetab:data', '{"version":1,"state":{"todos":[{"id":"real"');
    const { useData } = await import('./data');
    const { useUI } = await import('./ui');
    const { isUnreadable } = await import('./storage');
    expect(useData.getState().todos).toHaveLength(3);
    expect(isUnreadable('lifetab:data')).toBe(true);
    await vi.waitFor(() => expect(useUI.getState().toasts).toHaveLength(1));
    useUI.getState().toasts[0]!.action!.run();
    expect(useUI.getState().modal).toMatchObject({
      type: 'settings',
      tab: 'data',
      section: 'backups',
    });
    // 恢复以后重新读入就不再算损坏
    write('lifetab:data', { todos: [{ id: 'real', text: 'x', done: false, createdAt: 1 }] });
    await useData.persist.rehydrate();
    expect(useData.getState().todos.map((x) => x.id)).toEqual(['real']);
    expect(isUnreadable('lifetab:data')).toBe(false);
    log.mockRestore();
  });

  it.each(['glass', 'mono', 'app', 'glyph'] as const)(
    'restores the %s icon style from a backup',
    async (iconStyle) => {
      const { useSettings } = await import('./settings');
      const { collectBackup, parseBackup, writeBackup } = await import('@/lib/backup');
      useSettings.getState().set('iconStyle', iconStyle);
      const saved = JSON.stringify(collectBackup());
      useSettings.getState().set('iconStyle', iconStyle === 'app' ? 'glyph' : 'app');
      writeBackup(parseBackup(saved));
      await useSettings.persist.rehydrate();
      expect(useSettings.getState().iconStyle).toBe(iconStyle);
    },
  );

  it('v3 opens sites separately once and respects later preferences across reloads and restores', async () => {
    localStorage.setItem(
      'lifetab:settings',
      JSON.stringify({
        version: 2,
        state: { openInNewTab: false, searchNewTab: false, iconSize: 64 },
      }),
    );
    const { useSettings } = await import('./settings');
    expect(useSettings.getState()).toMatchObject({
      openInNewTab: true,
      searchNewTab: false,
      iconSize: 64,
    });
    useSettings.getState().set('openInNewTab', false);
    const { collectBackup, parseBackup, writeBackup } = await import('@/lib/backup');
    const saved = JSON.stringify(collectBackup());
    useSettings.getState().set('openInNewTab', true);
    writeBackup(parseBackup(saved));
    await useSettings.persist.rehydrate();
    expect(useSettings.getState().openInNewTab).toBe(false);
  });

  it('settings with every kind of value', async () => {
    write('lifetab:settings', {
      wallpaper: { type: 'live', value: 'stars' },
      iconSize: 72,
      customEngines: [{ id: 'x', name: 'X', url: 'https://x.com/?q=%s', color: '#000' }],
      language: 'en',
      standbyAuto: true,
    });
    const { useSettings } = await import('./settings');
    expect(useSettings.persist.hasHydrated()).toBe(true);
    expect(useSettings.getState()).toMatchObject({
      wallpaper: { type: 'live', value: 'stars' },
      iconSize: 72,
      language: 'en',
      standbyAuto: true,
    });
  });

  it('a full settings snapshot written by the app itself', async () => {
    // 先用默认值完整写一份（和应用自己保存的格式一致），再重新加载
    const first = await import('./settings');
    first.useSettings.getState().set('iconSize', 80);
    (await import('./storage')).flushStorage();
    vi.resetModules();
    const { useSettings } = await import('./settings');
    expect(useSettings.persist.hasHydrated()).toBe(true);
    expect(useSettings.getState().iconSize).toBe(80);
  });

  it('v1 → v2 turns off the search-focus blur but keeps other settings', async () => {
    write('lifetab:settings', { focusBlur: true, iconSize: 70 });
    const { useSettings } = await import('./settings');
    expect(useSettings.getState()).toMatchObject({ focusBlur: false, iconSize: 70 });
  });

  it('preserves valid todo dates and keeps tasks with damaged dates unscheduled', async () => {
    write('lifetab:data', {
      todos: ['2028-02-29', '2027-02-29', {}, undefined].map((due, i) => ({
        id: String(i),
        text: 'task',
        done: false,
        createdAt: 1,
        due,
      })),
    });
    const { useData } = await import('./data');
    expect(useData.getState().todos.map((t) => t.due)).toEqual([
      '2028-02-29',
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('desktop', async () => {
    write('lifetab:desktop', {
      groups: [
        {
          id: 'g',
          name: 'G',
          icon: 'House',
          items: [{ id: 's', type: 'site', name: 'A', url: 'https://a.com' }],
        },
      ],
    });
    const { useDesktop } = await import('./desktop');
    expect(useDesktop.persist.hasHydrated()).toBe(true);
    expect(useDesktop.getState().groups[0]!.items[0]!.id).toBe('s');
  });

  it('validates reading links and isolates damaged per-card subscriptions', async () => {
    write('lifetab:data', {
      reading: [
        null,
        { url: 'javascript:alert(1)' },
        { url: 'https://user:password@example.org/' },
        { url: 'https://example.org', title: 'Article', read: true, savedAt: 1e30 },
        { url: 'https://example.org/' },
        { url: 'https://example.org/#2' },
      ],
      hot: { sources: ['weibo'], api: '' },
      hotByWidget: { a: null, b: { sources: ['zhihu', 'zhihu', 1], api: 'bad' } },
      feedChoices: { b: 'zhihu', c: 42 },
    });
    const { useData, hotFor } = await import('./data');
    const state = useData.getState();
    expect(state.reading).toEqual([
      { url: 'https://example.org/', title: 'Article', read: true, savedAt: 0 },
      { url: 'https://example.org/#2', title: 'example.org', read: false, savedAt: 0 },
    ]);
    expect(state.feedChoices).toEqual({ b: 'zhihu' });
    expect(hotFor(state, 'a')).toEqual(state.hot);
    expect(hotFor(state, 'b')).toEqual({ sources: ['zhihu'], api: '' });
  });

  it('widget data', async () => {
    write('lifetab:data', {
      todos: [{ id: 't', text: 'hi', done: false, createdAt: 1 }],
      offWork: { start: '10:00' },
      hot: { sources: ['zhihu'], api: '' },
    });
    const { useData } = await import('./data');
    expect(useData.persist.hasHydrated()).toBe(true);
    expect(useData.getState().todos[0]!.text).toBe('hi');
    expect(useData.getState().offWork).toMatchObject({ start: '10:00', end: '18:00' });
    expect(useData.getState().hot.sources).toEqual(['zhihu']);
  });
});
