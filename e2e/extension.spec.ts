/** 把构建好的扩展装进真实 Chromium，验证新标签页之外的功能。 */
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  chromium,
  expect,
  test as base,
  type Page,
  type BrowserContext,
  type Worker,
} from '@playwright/test';

const dist = fileURLToPath(new URL('../.output/chrome-mv3', import.meta.url));

const test = base.extend<{
  granted: string[];
  context: BrowserContext;
  worker: Worker;
  origin: string;
}>({
  /** 预先授予的可选权限：无头浏览器里没法点授权弹窗，改用一份把它们写进必选权限的副本 */
  granted: [[], { option: true }],
  context: async ({ granted }, use, info) => {
    // 每个测试用自己的副本：Chrome 会往扩展目录写 _metadata 规则缓存，
    // 多个浏览器同时加载同一目录时会互相干扰，偶尔整个扩展都装不上
    const dir = info.outputPath('extension');
    cpSync(dist, dir, { recursive: true, filter: (path) => !path.includes('_metadata') });
    if (granted.length) {
      const file = dir + '/manifest.json';
      const manifest = JSON.parse(readFileSync(file, 'utf8'));
      manifest.permissions.push(...granted);
      writeFileSync(file, JSON.stringify(manifest));
    }
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`, '--lang=zh-CN'],
    });
    await context.route(/^https?:/, (route) =>
      route.request().url().startsWith('https://page.test/')
        ? route.fulfill({ contentType: 'text/html', body: '<title>示例文章</title><p>正文</p>' })
        : route.abort(),
    );
    await context.addInitScript(() => {
      if (!location.protocol.startsWith('chrome-extension') || localStorage.length) return;
      localStorage.setItem('lifetab:onboarded', '1');
      localStorage.setItem('lifetab:notify-asked', '1');
      localStorage.setItem(
        'lifetab:settings',
        JSON.stringify({ version: 3, state: { language: 'zh', suggest: false } }),
      );
    });
    await use(context);
    await context.close();
  },
  worker: async ({ context }, use) => {
    await use(context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')));
  },
  origin: async ({ worker }, use) => use(`chrome-extension://${new URL(worker.url()).host}`),
});

// Verify the actual portable export, without accessing local encryption keys.
async function exported(page: Page, name = 'lifetab:data') {
  await page.bringToFront();
  await page.locator('.search-bar').waitFor();
  const dialog = page.getByRole('dialog');
  if (await dialog.isVisible()) await page.keyboard.press('Escape');
  await page.keyboard.press('Alt+Comma');
  await dialog.getByRole('button', { name: '数据', exact: true }).click();
  const downloaded = page.waitForEvent('download');
  await dialog.getByRole('button', { name: '导出', exact: true }).click();
  const payload = JSON.parse(readFileSync(await (await downloaded).path(), 'utf8'));
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  return payload[name]?.state;
}

const stored = (worker: Worker, key: string) =>
  worker.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key);

test('右键保存的网页和文字，在没有打开新标签页时先进收件箱，打开后并入', async ({
  context,
  worker,
  origin,
}) => {
  await worker.evaluate(() => {
    const click = (info: object, tab?: object) =>
      (
        chrome.contextMenus.onClicked as unknown as { dispatch: (...a: unknown[]) => void }
      ).dispatch(info, tab);
    click({ menuItemId: 'page', pageUrl: 'https://page.test/a?q=1#x' }, { title: '示例文章' });
    click({ menuItemId: 'todo', selectionText: '明天 这是选中的原文' });
    click({ menuItemId: 'link', linkUrl: 'javascript:alert(1)' });
  });
  await expect.poll(() => stored(worker, 'perch:inbox')).toHaveLength(2);

  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(origin + '/newtab.html');
  await page.locator('.search-bar').waitFor();
  // 热搜与趋势卡片也有独立的加载状态，只匹配收件箱通知。
  await expect(
    page.getByRole('status').filter({ hasText: '已并入从其他网页保存的 2 项' }),
  ).toBeVisible();
  await expect.poll(() => stored(worker, 'perch:inbox')).toBeUndefined();
  const data = await exported(page);
  expect(data.reading).toMatchObject([
    { url: 'https://page.test/a?q=1#x', title: '示例文章', read: false },
  ]);
  expect(data.todos[0]).toMatchObject({ text: '明天 这是选中的原文', done: false });
  expect(data.todos[0].due).toBeUndefined();

  // 新标签页开着时立即并入
  await worker.evaluate(() =>
    (chrome.contextMenus.onClicked as unknown as { dispatch: (...a: unknown[]) => void }).dispatch({
      menuItemId: 'link',
      linkUrl: 'https://page.test/link',
    }),
  );
  await expect.poll(async () => (await exported(page)).reading.length).toBe(2);
  expect(errors).toEqual([]);
});

test('页面把搜索内容和提醒同步给后台，取消后闹钟一并取消', async ({ context, worker, origin }) => {
  const page = await context.newPage();
  await page.goto(origin + '/newtab.html');
  await page.locator('.search-bar').waitFor();
  await expect.poll(() => stored(worker, 'perch:mirror')).toMatchObject({ lang: 'zh' });
  expect(
    ((await stored(worker, 'perch:mirror')) as { items: unknown[] }).items.length,
  ).toBeGreaterThan(5);

  await page.evaluate(() => {
    const s = JSON.parse(localStorage['lifetab:settings']);
    s.state.notify = true;
    localStorage['lifetab:settings'] = JSON.stringify(s);
  });
  await page.reload();
  await page.locator('.search-bar').waitFor();
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('combobox').fill('25分钟');
  await page.getByRole('combobox').press('Enter');
  const alarms = () => worker.evaluate(async () => (await chrome.alarms.getAll()).length);
  await expect.poll(alarms).toBe(1);
  await page.getByRole('dialog', { name: '番茄钟' }).getByLabel('重置').click();
  await expect.poll(alarms).toBe(0);
});

test('加密的数据损坏时仍能打开新标签页，并从自动备份恢复', async ({ context, origin }) => {
  await context.addInitScript(() => {
    if (!location.protocol.startsWith('chrome-extension') || localStorage['lifetab:data']) return;
    localStorage['lifetab:data'] = JSON.stringify({
      version: 1,
      state: { todos: [{ id: 'real', text: '真正的待办', done: false, createdAt: 1 }] },
    });
    localStorage['lifetab:desktop'] = JSON.stringify({
      version: 1,
      state: {
        groups: [
          {
            id: 'g',
            name: '主页',
            icon: 'House',
            items: [{ id: 'todo', type: 'widget', kind: 'todo', size: '2x2' }],
          },
        ],
      },
    });
  });
  const page = await context.newPage();
  await page.goto(origin + '/newtab.html');
  const card = page.locator('[data-tile-id="todo"]');
  await expect(card).toContainText('真正的待办');
  // 自动备份在空闲时写入
  await page.keyboard.press('Alt+Comma');
  const settings = page.getByRole('dialog');
  await expect(async () => {
    await settings.getByRole('button', { name: '外观', exact: true }).click();
    await settings.getByRole('button', { name: '数据', exact: true }).click();
    await expect(settings.getByText('每日自动备份').first()).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.evaluate(() => {
    const sealed = localStorage['lifetab:data'];
    if (!sealed.startsWith('perch:v1:')) throw new Error('not encrypted');
    localStorage['lifetab:data'] = sealed.slice(0, -40);
  });
  await page.reload();
  await expect(card).toBeVisible();
  await expect(card).not.toContainText('真正的待办');
  await page
    .getByRole('status')
    .filter({ hasText: '有一部分数据读不出来' })
    .getByRole('button', { name: '查看备份' })
    .click();
  await settings.getByRole('button', { name: '恢复', exact: true }).click();
  await settings.getByRole('button', { name: '替换当前数据' }).click();
  await page.keyboard.press('Escape');
  await expect(card).toContainText('真正的待办');
});

test('工具栏操作直接打开新标签页，不读取当前网页', async ({ context, worker }) => {
  const next = context.waitForEvent('page');
  await worker.evaluate(() =>
    (chrome.action.onClicked as unknown as { dispatch: (tab: object) => void }).dispatch({}),
  );
  const tab = await next;
  await expect(tab.locator('.search-bar')).toBeVisible();
  expect(await stored(worker, 'perch:inbox')).toBeUndefined();
});

test.describe('已授予可选权限', () => {
  test.use({ granted: ['tabs', 'notifications'] });

  test('切换工作区：先存再关，固定的标签页和目标项目已打开的网页不动', async ({
    context,
    worker,
    origin,
  }) => {
    const page = await context.newPage();
    await page.goto(origin + '/newtab.html');
    await page.locator('.search-bar').waitFor();
    await page.evaluate(() => {
      const links = ['https://page.test/target', 'https://page.test/shared'].map((url) => ({
        url,
        title: url,
      }));
      localStorage['lifetab:projects'] = JSON.stringify({
        version: 1,
        state: { items: [{ id: 'p', name: '目标项目', next: '', links, updatedAt: 1 }] },
      });
    });
    await page.reload();
    await page.locator('.search-bar').waitFor();
    // 由 Playwright 打开：后台脚本新建的后台标签页偶尔不会被它接管，一直停在未加载状态
    for (const path of ['old-1', 'old-2', 'shared', 'pinned'])
      await (await context.newPage()).goto('https://page.test/' + path);
    await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ url: 'https://page.test/pinned' });
      await chrome.tabs.update(tab!.id!, { pinned: true });
    });
    await page.bringToFront();
    const urls = () =>
      worker.evaluate(async () =>
        (await chrome.tabs.query({}))
          .map((x) => x.url || x.pendingUrl || '')
          .filter((x) => x.includes('page.test'))
          .map((x) => x.split('/').pop())
          .sort(),
      );
    await expect.poll(urls).toEqual(['old-1', 'old-2', 'pinned', 'shared']);

    await page.getByRole('button', { name: '接着做', exact: true }).click();
    const d = page.getByRole('dialog', { name: '接着做' });
    await d.getByRole('button', { name: '切换到这里' }).click();
    await expect(d).toContainText('当前窗口的 2 个网页会先存进项目');
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/switch.png' });
    await d.getByRole('button', { name: '收起 2 个并切换' }).click();
    await expect.poll(urls).toEqual(['pinned', 'shared', 'target']);
    const projects = (await exported(page, 'lifetab:projects')).items;
    expect(projects).toHaveLength(2);
    expect(
      projects
        .find((x: { id: string }) => x.id !== 'p')
        .links.map((x: { url: string }) => x.url)
        .sort(),
    ).toEqual(['https://page.test/old-1', 'https://page.test/old-2']);
  });

  test('地址栏：按拼音打开网站，或直接记一条待办', async ({ context, worker, origin }) => {
    await worker.evaluate(async () => {
      await chrome.storage.local.set({
        'perch:mirror': {
          lang: 'zh',
          engine: 'https://search.test/?q=%s',
          items: [{ title: '示例文章', url: 'https://page.test/found' }],
        },
      });
      const calls: chrome.search.QueryInfo[] = [];
      Object.assign(globalThis, { searches: calls });
      chrome.search.query = (async (opts: chrome.search.QueryInfo) => {
        calls.push(opts);
      }) as typeof chrome.search.query;
      const enter = (text: string) =>
        (
          chrome.omnibox.onInputEntered as unknown as { dispatch: (...a: unknown[]) => void }
        ).dispatch(text, 'newForegroundTab');
      enter('slwz');
      enter('没有匹配');
      enter('待办 明天 买菜');
    });
    await expect
      .poll(() =>
        worker.evaluate(async () =>
          (await chrome.tabs.query({}))
            .map((x) => x.pendingUrl || x.url || '')
            .filter((x) => x.includes('.test/'))
            .sort(),
        ),
      )
      .toEqual(['https://page.test/found']);
    await expect
      .poll(() => worker.evaluate(() => Reflect.get(globalThis, 'searches')))
      .toEqual([{ text: '没有匹配', disposition: 'NEW_TAB' }]);
    await expect.poll(() => stored(worker, 'perch:inbox')).toHaveLength(1);
    const page = await context.newPage();
    await page.goto(origin + '/newtab.html');
    await page.locator('.search-bar').waitFor();
    await expect
      .poll(async () => (await exported(page))?.todos[0])
      .toMatchObject({ text: '买菜', due: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
  });

  test('关掉所有栖点页面，到点仍会发系统通知，且只发一次', async ({ context, worker, origin }) => {
    // 正式安装的扩展，闹钟最短间隔是 30 秒；本地加载的没有这个限制，这里仍留足时间
    test.setTimeout(75_000);
    const other = await context.newPage();
    await other.goto('https://page.test/');
    const page = await context.newPage();
    await page.goto(origin + '/newtab.html');
    await page.locator('.search-bar').waitFor();
    await page.evaluate(() => {
      const s = JSON.parse(localStorage['lifetab:settings']);
      s.state.notify = true;
      localStorage['lifetab:settings'] = JSON.stringify(s);
      localStorage['lifetab:data'] = JSON.stringify({
        version: 1,
        state: {
          pomodoro: {
            mode: 'focus',
            endAt: Date.now() + 5000,
            remaining: 0,
            durations: { focus: 25, short: 5, long: 15 },
            doneToday: 0,
            doneDay: '',
          },
        },
      });
    });
    await page.reload();
    await page.locator('.search-bar').waitFor();
    await expect.poll(() => stored(worker, 'perch:scheduled')).toHaveLength(1);
    await page.close();
    const shown = () =>
      worker.evaluate(async () => Object.keys(await chrome.notifications.getAll()).length);
    expect(await shown()).toBe(0);
    await expect.poll(shown, { timeout: 45_000 }).toBe(1);
    expect(await stored(worker, 'perch:scheduled')).toEqual([]);

    // 再打开时页面自己结算，不会再通知一遍
    await worker.evaluate(async () => {
      for (const id of Object.keys(await chrome.notifications.getAll()))
        await chrome.notifications.clear(id);
    });
    const again = await context.newPage();
    await again.goto(origin + '/newtab.html');
    await expect.poll(async () => (await exported(again))?.pomodoro.endAt).toBeNull();
    expect(await shown()).toBe(0);
  });
});

test('扩展网页搜索跟随浏览器，忽略旧引擎和联想设置，保留站内搜索', async ({ context, origin }) => {
  const page = await context.newPage();
  await page.goto(origin + '/newtab.html');
  await page.locator('.search-bar').waitFor();
  await page.evaluate(() => {
    localStorage.setItem(
      'lifetab:settings',
      JSON.stringify({
        version: 2,
        state: {
          language: 'zh',
          engine: 'old',
          suggest: true,
          customEngines: [
            { id: 'old', name: 'Old engine', url: 'https://search.test/?q=%s', color: '#000' },
          ],
        },
      }),
    );
  });
  const leaks: string[] = [];
  page.on('request', (r) => {
    if (/search\.test|suggestion\.baidu|api\.bing|perchsecret/i.test(r.url())) leaks.push(r.url());
  });
  await page.reload();
  await page.locator('.search-bar').waitFor();
  await page.evaluate(() => {
    const calls: chrome.search.QueryInfo[] = [];
    Object.assign(window, { searches: calls });
    chrome.search.query = (async (opts: chrome.search.QueryInfo) => {
      calls.push(opts);
    }) as typeof chrome.search.query;
  });
  const search = page.locator('.search-bar input');
  await search.fill('perchsecret');
  await page.waitForTimeout(350);
  await search.press('Enter');
  const calls = () => page.evaluate(() => Reflect.get(window, 'searches'));
  await expect.poll(calls).toEqual([{ text: 'perchsecret', disposition: 'CURRENT_TAB' }]);
  await search.press('Alt+ArrowDown');
  await expect(page.locator('[data-engines]')).toContainText('GitHub');
  await expect(page.locator('[data-engines]')).not.toContainText(
    /Old engine|百度|Google|必应|DuckDuckGo/,
  );
  await search.press('Escape');
  await search.fill('');
  await search.press('Escape');
  await page.keyboard.press('Control+k');
  const command = page.getByRole('dialog').locator('input').first();
  await command.fill('perchsecret2');
  await page.getByText('用浏览器默认搜索「perchsecret2」').click();
  await expect.poll(calls).toHaveLength(2);
  expect(leaks).toEqual([]);
});

test('旧版每日壁纸迁移后可在本地轮换，不再请求必应或镜像', async ({ context, origin }) => {
  const page = await context.newPage();
  const remote: string[] = [];
  page.on('request', (r) => {
    if (/HPImageArchive|bing.img.run/.test(r.url())) remote.push(r.url());
  });
  await page.goto(origin + '/newtab.html');
  await page.locator('.search-bar').waitFor();
  await page.locator('.search-bar').waitFor();
  await page.evaluate(() => {
    localStorage.setItem(
      'lifetab:settings',
      JSON.stringify({
        version: 2,
        state: { wallpaper: { type: 'bing', value: 'today' }, favorites: ['wall:bing:today'] },
      }),
    );
  });
  await page.reload();
  await page.locator('.search-bar').waitFor();
  await page.locator('.search-bar').waitFor();
  await page.keyboard.press('Alt+Comma');
  const dialog = page.getByRole('dialog');
  await dialog.getByText('壁纸', { exact: true }).first().click();
  await expect(dialog.getByText('手动选择壁纸会暂停每日轮换')).toBeVisible();
  await expect(dialog.getByText('每日必应')).toHaveCount(0);
  expect(remote).toEqual([]);
});

test('自定义数据只请求指定主机，拒绝后不访问地址', async ({ context, origin }) => {
  const page = await context.newPage();
  const requests: string[] = [];
  page.on('request', (r) => {
    if (r.url().startsWith('https://api.test/')) requests.push(r.url());
  });
  await page.addInitScript(() => {
    localStorage.setItem(
      'lifetab:desktop',
      JSON.stringify({
        version: 1,
        state: {
          groups: [
            {
              id: 'g1',
              name: '主页',
              icon: 'House',
              items: [{ id: 'custom', kind: 'custom', type: 'widget', size: '2x2' }],
            },
          ],
        },
      }),
    );
    localStorage.setItem('lifetab:onboarded', '1');
    const calls: chrome.permissions.Permissions[] = [];
    Object.assign(window, { grants: calls });
    chrome.permissions.request = (async (opts: chrome.permissions.Permissions) => {
      calls.push(opts);
      return false;
    }) as typeof chrome.permissions.request;
  });
  await page.goto(origin + '/newtab.html');
  await page.locator('.search-bar').waitFor();
  await page.locator('.wskin[aria-label="自定义数据"]').click();
  const url = page.getByLabel('粘贴返回 JSON 的 https 地址');
  await url.fill('https://api.test/x');
  await url.press('Enter');
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, 'grants')))
    .toEqual([{ origins: ['https://api.test/*'] }]);
  await expect(page.getByText('需要允许访问这个网站才能读取数据')).toBeVisible();
  expect(requests).toEqual([]);
});

test('四个管理入口直接打开 Chrome 原生页面，无需读取书签、历史或扩展', async ({
  context,
  origin,
  worker,
}) => {
  const { permissions } = await worker.evaluate(() => chrome.permissions.getAll());
  for (const name of ['history', 'management', 'bookmarks'])
    expect(permissions).not.toContain(name);
  const tab = await context.newPage();
  await tab.goto(origin + '/newtab.html');
  await tab.evaluate(() => {
    const items = Object.entries({
      扩展管理: 'extensions',
      书签管理: 'bookmarks',
      历史记录: 'history',
      浏览器设置: 'settings',
    }).map(([name, path]) => ({
      id: path,
      type: 'site',
      name,
      url: 'chrome://' + path + '/',
      icon: { mode: 'auto' },
    }));
    const groups = [{ id: 'home', name: '主页', icon: 'House', items }];
    localStorage['lifetab:desktop'] = JSON.stringify({ version: 1, state: { groups } });
  });
  await tab.reload();
  for (const [name, path] of Object.entries({
    扩展管理: 'extensions',
    书签管理: 'bookmarks',
    历史记录: 'history',
    浏览器设置: 'settings',
  })) {
    const newPage = context.waitForEvent('page');
    await tab.locator('[data-page=active]').getByTitle(name).click();
    const target = await newPage;
    await expect(target).toHaveURL('chrome://' + path + '/');
    await expect(tab).toHaveURL(origin + '/newtab.html');
    await expect(tab.getByRole('dialog')).toHaveCount(0);
    await target.close();
    await tab.bringToFront();
  }
});

test('习惯打卡写入浏览器同步，另一台设备开启后按天合并', async ({ context, worker, origin }) => {
  const setup = (device: string, days: string[]) => ({
    'lifetab:cloud': JSON.stringify({ enabled: true, device, syncedAt: {} }),
    // 没有同步标记，等同升级前存下的数据
    'lifetab:data': JSON.stringify({
      version: 1,
      state: {
        widgetData: { habit: { cards: { card: { items: [{ id: 'a', name: '阅读', days }] } } } },
      },
    }),
  });
  const page = await context.newPage();
  await page.goto(`${origin}/newtab.html`);
  const start = async (device: string, days: string[]) => {
    await page.evaluate(
      (items) => {
        for (const key of Object.keys(localStorage))
          if (key.startsWith('lifetab:cloud-base:')) localStorage.removeItem(key);
        for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
      },
      setup(device, days),
    );
    await page.reload();
    await page.locator('.search-bar').waitFor();
  };
  const writer = () =>
    worker.evaluate(
      async () => ((await chrome.storage.sync.get('lt:widgets'))['lt:widgets'] as { d: string })?.d,
    );
  await start('first', ['2026-12-20']);
  await expect.poll(writer).toBe('first');
  await start('second', ['2026-12-21']);
  // 合并出了云端没有的一天，会再上传一次
  await expect.poll(writer, { timeout: 15_000 }).toBe('second');
  expect((await exported(page)).widgetData.habit.cards.card.items[0].days).toEqual([
    '2026-12-20',
    '2026-12-21',
  ]);
});

test('最近关闭的标签页：未授权时先说明，拒绝后可以重试', async ({ context, worker, origin }) => {
  const { permissions } = await worker.evaluate(() => chrome.permissions.getAll());
  expect(permissions).not.toContain('sessions');
  const page = await context.newPage();
  // 无头浏览器点不了授权弹窗，这里模拟用户拒绝
  await page.addInitScript(() => {
    const asked: unknown[] = [];
    Object.assign(window, { asked });
    chrome.permissions.request = (async (p: unknown) => {
      asked.push(p);
      return false;
    }) as typeof chrome.permissions.request;
  });
  await page.goto(origin + '/newtab.html');
  await page.locator('.search-bar').waitFor();
  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('最近关闭');
  await page.keyboard.press('Enter');
  const d = page.getByRole('dialog', { name: '最近关闭的标签页' });
  await expect(d).toContainText('栖点只读取本机最近关闭的标签页');
  expect(await page.evaluate(() => Reflect.get(window, 'asked'))).toEqual([]);
  await d.getByRole('button', { name: '开启' }).click();
  await expect(d.getByRole('status')).toContainText('没有获得授权');
  expect(await page.evaluate(() => Reflect.get(window, 'asked'))).toEqual([
    { permissions: ['sessions', 'tabs'] },
  ]);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/closed-ask.png' });
});

test.describe('已授权读取最近关闭的标签页', () => {
  test.use({ granted: ['tabs', 'sessions'] });

  test('列出并恢复关闭的网页和窗口，不写入存储', async ({ context, worker, origin }) => {
    const page = await context.newPage();
    await page.goto(origin + '/newtab.html');
    await page.locator('.search-bar').waitFor();
    const closed = await context.newPage();
    await closed.goto('https://page.test/closed-tab');
    await closed.close();
    // 关闭新标签页不应出现在列表里
    const blank = await context.newPage();
    await blank.goto(origin + '/newtab.html');
    await blank.close();

    await page.bringToFront();
    await page.keyboard.press('ControlOrMeta+k');
    await page.keyboard.type('误关');
    await page.keyboard.press('Enter');
    const d = page.getByRole('dialog', { name: '最近关闭的标签页' });
    const rows = d.getByRole('listitem');
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText('page.test');
    await expect(rows).toContainText('刚刚');

    // 面板开着时关掉一个窗口，列表自动更新
    const opened = [context.waitForEvent('page'), context.waitForEvent('page')];
    const id = await worker.evaluate(
      async () =>
        (await chrome.windows.create({ url: ['https://page.test/w1', 'https://page.test/w2'] }))!
          .id!,
    );
    await Promise.all(opened);
    await expect
      .poll(() =>
        worker.evaluate(
          async (windowId) =>
            (await chrome.tabs.query({ windowId })).map((x) => x.status + ' ' + x.url),
          id,
        ),
      )
      .toEqual(['complete https://page.test/w1', 'complete https://page.test/w2']);
    await worker.evaluate((windowId) => chrome.windows.remove(windowId), id);
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText('窗口 · 2 个网页');
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/closed.png' });

    const urls = () =>
      worker.evaluate(async () =>
        (await chrome.tabs.query({}))
          .map((x) => x.pendingUrl || x.url || '')
          .filter((x) => x.includes('page.test'))
          .map((x) => x.split('/').pop())
          .sort(),
      );
    expect(await urls()).toEqual([]);
    await rows.last().getByRole('button').click();
    await expect.poll(urls).toEqual(['closed-tab']);
    await expect(rows).toHaveCount(1);
    await rows.getByRole('button').click();
    await expect.poll(urls).toEqual(['closed-tab', 'w1', 'w2']);
    await expect(d).toContainText('没有最近关闭的网页');

    const saved = await page.evaluate(
      async () => JSON.stringify(localStorage) + JSON.stringify(await chrome.storage.local.get()),
    );
    expect(saved).not.toContain('closed-tab');
  });
});

test.describe('书签组件', () => {
  test.use({ granted: ['bookmarks'] });

  test('选择文件夹后显示在桌面，并跟随浏览器更新', async ({ context, worker, origin }) => {
    const ids = await worker.evaluate(async () => {
      const work = await chrome.bookmarks.create({ parentId: '1', title: '工作' });
      const docs = await chrome.bookmarks.create({ parentId: work.id, title: '文档' });
      const add = (parentId: string, title: string, url: string) =>
        chrome.bookmarks.create({ parentId, title, url });
      await add(work.id, '看板', 'https://page.test/board');
      await add(work.id, '小脚本', 'javascript:alert(1)');
      await add(docs.id, '接口说明', 'https://page.test/api');
      return { work: work.id, docs: docs.id };
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(origin + '/newtab.html');
    await page.locator('.search-bar').waitFor();
    await page.evaluate(() => {
      const items = [{ id: 'bm', type: 'widget', kind: 'bookmarks', size: '4x2' }];
      localStorage['lifetab:desktop'] = JSON.stringify({
        version: 1,
        state: { groups: [{ id: 'g', name: '主页', icon: 'House', items }] },
      });
    });
    await page.reload();
    await page.locator('.search-bar').waitFor();
    const card = page.locator('[data-tile-id="bm"]');
    await expect(card).toContainText('选择书签文件夹');
    await card.locator('.wskin').press('Enter');
    const panel = page.getByRole('dialog', { name: '书签' });
    // 顶层文件夹的名字由浏览器语言决定，按位置进入书签栏
    await panel.getByRole('listitem').first().getByRole('button').click();
    await panel.getByRole('button', { name: '打开文件夹「工作」' }).click();
    await expect(panel.getByRole('link')).toHaveCount(1);
    await panel.getByRole('button', { name: '显示这个文件夹' }).click();
    await expect(panel).toContainText('正在桌面显示');
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/bm-panel.png' });
    await page.keyboard.press('Escape');

    const link = card.getByRole('link');
    await expect(link).toHaveText(/看板/);
    await expect(link).toHaveAttribute('href', 'https://page.test/board');
    await expect(card).toContainText('文档');
    await expect(card).not.toContainText('小脚本');

    await worker.evaluate(async ({ work, docs }) => {
      await chrome.bookmarks.create({
        parentId: work,
        title: '新加的',
        url: 'https://page.test/new',
      });
      await chrome.bookmarks.removeTree(docs);
    }, ids);
    await expect(card).toContainText('新加的');
    await expect(card).not.toContainText('文档');
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/bm-card.png' });

    await page.reload();
    await page.locator('.search-bar').waitFor();
    await expect(card).toContainText('新加的');
    await worker.evaluate((id) => chrome.bookmarks.removeTree(id), ids.work);
    await expect(card).toContainText('找不到原来的文件夹');
    // 书签内容不写入本机存储
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('page.test/new');
    expect(errors).toEqual([]);
  });
});

test('书签组件未授权时先说明用途，不读取书签', async ({ context, origin }) => {
  const page = await context.newPage();
  await page.goto(origin + '/newtab.html');
  await page.locator('.search-bar').waitFor();
  await page.evaluate(() => {
    const items = [{ id: 'bm', type: 'widget', kind: 'bookmarks', size: '2x2' }];
    localStorage['lifetab:desktop'] = JSON.stringify({
      version: 1,
      state: { groups: [{ id: 'g', name: '主页', icon: 'House', items }] },
    });
  });
  await page.reload();
  await page.locator('.search-bar').waitFor();
  await page.locator('[data-tile-id="bm"] .wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '书签' });
  await expect(panel.getByRole('button', { name: '允许读取书签' })).toBeVisible();
  await expect(panel).toContainText('不修改、不保存、不上传');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/bm-ask.png' });
});
test('从旧备份恢复的四类来源须逐项重新连接，明文导出排除私人字段', async ({
  context,
  origin,
  worker,
}) => {
  const page = await context.newPage();
  const calls: string[] = [];
  await page.route(/^https?:/, (route) => {
    const url = new URL(route.request().url());
    calls.push(url.hostname);
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { value: 'Confirmed' },
    });
  });
  await page.goto(origin + '/newtab.html');
  await page.locator('.search-bar').waitFor();
  expect((await worker.evaluate(() => chrome.permissions.getAll())).origins).toEqual([]);
  const shortcuts = page.locator('.hot-card');
  await expect(shortcuts.getByRole('link')).toHaveCount(8);
  const weibo = shortcuts.getByRole('link', { name: '前往微博' });
  await expect(weibo).toHaveAttribute('href', 'https://s.weibo.com/top/summary');
  await expect(weibo).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(shortcuts.getByRole('button', { name: '授权连接' })).toHaveCount(0);
  expect(calls).not.toContain('uapis.cn');
  const source = 'https://json.test/private-example';
  const desktop = {
    version: 1,
    state: {
      groups: [
        {
          id: 'g',
          name: 'Test',
          icon: 'House',
          items: ['custom', 'rss', 'agenda', 'hot'].map((kind) => ({
            id: kind,
            kind,
            type: 'widget',
            size: kind === 'hot' ? '4x2' : '2x2',
          })),
        },
      ],
    },
  };
  const state = {
    history: ['private-example'],
    customWidgets: { custom: { url: source, path: ['value'] } },
    calendars: [{ id: 'cal', name: 'Test', url: 'https://calendar.test/private-example' }],
    hot: { sources: ['weibo'], api: 'https://charts.test/private-example' },
    widgetData: {
      rss: {
        cards: { rss: { sources: [{ url: 'https://rss.test/private-example', title: 'Test' }] } },
      },
    },
  };
  const backup = {
    app: 'LifeTab',
    version: 2,
    'lifetab:desktop': desktop,
    'lifetab:data': { version: 1, state },
  };
  const openData = async () => {
    await page.keyboard.press('Alt+Comma');
    await page.getByRole('dialog').getByRole('button', { name: '数据', exact: true }).click();
  };
  await openData();
  const input = page.locator('input[type=file][accept="application/json"]');
  await input.setInputFiles({
    name: 'test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.locator('.custom-card')).toBeAttached();
  await page.reload();
  await expect(page.locator('.hot-card')).toContainText('charts.test');
  await expect(page.locator('.custom-card')).toBeVisible();
  expect(calls.filter((x) => x.endsWith('.test'))).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('private-example');
  const plain = await exported(page);
  expect(JSON.stringify(plain)).not.toContain('private-example');
  const move = await context.newPage();
  await move.goto(origin + '/newtab.html');
  await expect(move.locator('.hot-card')).toContainText('charts.test');
  await move.close();
  await page.bringToFront();
  await openData();
  await page.getByRole('button', { name: '设置密码', exact: true }).click();
  await page.getByPlaceholder('备份密码', { exact: true }).fill('test password only');
  await page.getByPlaceholder('再次输入密码').fill('test password only');
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: '加密并下载' }).click();
  const saved = await (await file).path();
  expect(readFileSync(saved, 'utf8')).not.toContain('private-example');
  await input.setInputFiles(saved);
  await page.getByPlaceholder('备份密码', { exact: true }).fill('wrong password');
  await page.getByRole('button', { name: '解密并恢复' }).click();
  await expect(page.getByText('无法恢复，请检查密码和备份文件')).toBeVisible();
  await page.getByPlaceholder('备份密码', { exact: true }).fill('test password only');
  await page.getByRole('button', { name: '解密并恢复' }).click();
  await expect(page.getByPlaceholder('备份密码', { exact: true })).toBeHidden();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('.hot-card')).toContainText('charts.test');
  expect(calls.filter((x) => x.endsWith('.test'))).toEqual([]);
  // In headless Chromium simulate the browser prompt, keeping the real request path.
  await page.evaluate(() => {
    let granted = false;
    chrome.permissions.request = (async ({ origins }: chrome.permissions.Permissions) =>
      (granted = origins?.[0] === 'https://json.test/*')) as typeof chrome.permissions.request;
    chrome.permissions.contains = (async ({ origins }: chrome.permissions.Permissions) =>
      granted && origins?.[0] === 'https://json.test/*') as typeof chrome.permissions.contains;
  });
  await page.locator('.custom-card').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('json.test');
  await dialog.getByRole('button', { name: '授权连接' }).click();
  await expect.poll(() => calls.filter((x) => x.endsWith('.test'))).toEqual(['json.test']);
  await page.reload();
  await expect(page.locator('.hot-card')).toContainText('charts.test');
  await page.locator('.custom-card').click();
  await expect(dialog.getByRole('button', { name: '授权连接' })).toBeVisible();
  expect(calls.filter((x) => x.endsWith('.test'))).toHaveLength(1);
});

test('自建热榜按需授权、撤权停用，恢复权限不跟随跨站重定向', async ({ context, origin }) => {
  const page = await context.newPage();
  const hits: string[] = [];
  await page.addInitScript(() => {
    localStorage['lifetab:data'] = JSON.stringify({
      version: 1,
      state: { hot: { api: 'https://charts.test', sources: ['weibo'] } },
    });
    let allowed = false;
    const pattern = 'https://charts.test/*';
    const matches = (opts: chrome.permissions.Permissions) =>
      opts.origins?.length === 1 && opts.origins[0] === pattern;
    Object.assign(chrome.permissions, {
      request: async (opts: chrome.permissions.Permissions) => (allowed = matches(opts)),
      contains: async (opts: chrome.permissions.Permissions) => allowed && matches(opts),
      remove: async (opts: chrome.permissions.Permissions) => {
        if (!matches(opts)) return false;
        allowed = false;
        return true;
      },
      getAll: async () => ({ origins: allowed ? [pattern] : [], permissions: [] }),
    });
  });
  await page.route('https://charts.test/**', (route) => {
    hits.push('charts');
    if (hits.length > 1)
      return route.fulfill({
        status: 302,
        headers: { 'Access-Control-Allow-Origin': '*', Location: 'https://other.test/' },
      });
    return route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { data: [{ title: '示例榜单', url: 'https://example.com' }] },
    });
  });
  page.on('request', (r) => {
    if (r.url().startsWith('https://other.test/')) hits.push('redirect');
  });
  await page.goto(origin + '/newtab.html');
  const card = page.locator('.hot-card');
  const enable = card.getByRole('button', { name: '授权连接' });
  await expect(enable).toBeVisible();
  expect(hits).toEqual([]);
  await enable.click();
  await expect(card).toContainText('示例榜单');
  await page.keyboard.press('Alt+Comma');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '数据', exact: true }).click();
  await dialog
    .locator('.settings-row')
    .filter({ hasText: 'charts.test' })
    .getByRole('button', { name: '撤回' })
    .click();
  await expect(dialog.locator('.settings-row').filter({ hasText: 'charts.test' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(enable).toBeVisible();
  expect(hits).toEqual(['charts']);
  await enable.click();
  await expect(card.getByRole('status')).toBeVisible();
  expect(hits).toEqual(['charts', 'charts']);
});
