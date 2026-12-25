import { expect, test } from '@playwright/test';

test.use({ locale: 'zh-CN' });
test.beforeEach(async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost)/, (route) => route.abort());
});

test('首页按信息卡片、榜单和常用网站分行，窄窗口自动换行', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('dialog', { name: /欢迎使用栖点/ })).toBeVisible();
  const home = page.locator('[data-page="active"]');
  await expect(home.locator('a[title="GitHub"]')).toHaveAttribute(
    'href',
    /^https:\/\/github\.com\/?$/,
  );
  const layout = () =>
    home.evaluate((el) => {
      const tiles = Array.from(el.querySelectorAll<HTMLElement>('.desk-grid > .tile'));
      return {
        full: tiles.every(
          (t) =>
            t.offsetTop + t.offsetHeight <= el.clientHeight &&
            t.offsetLeft >= 0 &&
            t.offsetLeft + t.offsetWidth <= el.clientWidth,
        ),
        rows: [...new Set(tiles.map((t) => t.offsetTop))]
          .sort((a, b) => a - b)
          .map((y) =>
            tiles
              .filter((t) => t.offsetTop === y)
              .sort((a, b) => a.offsetLeft - b.offsetLeft)
              .map((t) => t.querySelector('.tile-label')?.textContent),
          ),
      };
    });
  // 引导显示时会占去一部分高度，关掉后各尺寸都能一屏放下
  await page.evaluate(() => localStorage.setItem('lifetab:onboarded', '1'));
  await page.reload();
  const rows = [
    ['天气', '日历', '热搜榜', 'AI 资讯'],
    ['GitHub Trending', '一言', '哔哩哔哩', '知乎', '小红书', 'YouTube'],
    ['GitHub', 'Claude', 'ChatGPT', 'DeepSeek'],
    ['待办', '时间进度', '汇率', '节假日倒计时', '效率工具', '淘宝', '网易云音乐', '添加'],
  ];
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1200, 800],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(layout).toEqual({ full: true, rows });
  }
  // 八列时换行，不丢失或裁掉任何一项
  await page.setViewportSize({ width: 960, height: 768 });
  await expect.poll(async () => (await layout()).rows[0]).toEqual(['天气', '日历', '热搜榜']);
  expect((await layout()).rows.flat().sort()).toEqual(rows.flat().sort());
});

test('新布局不会覆盖已经保存的主页', async ({ page }) => {
  await page.addInitScript(() => {
    const group = {
      id: 'home',
      name: '我的主页',
      icon: 'House',
      items: [
        {
          id: 'mySite',
          type: 'site',
          name: '个人站点',
          url: 'https://example.org/',
          icon: { mode: 'auto' },
        },
      ],
    };
    localStorage.setItem(
      'lifetab:desktop',
      JSON.stringify({ version: 1, state: { groups: [group] } }),
    );
  });
  await page.goto('/');
  await expect(page.getByTitle('个人站点')).toBeVisible();
  await expect(page.locator('[data-page="active"] [data-tile-id]')).toHaveCount(1);
});

test('小窗口能切换搜索引擎，文件夹和设置不会横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 610 });
  await page.addInitScript(() => localStorage.setItem('lifetab:onboarded', '1'));
  await page.goto('/');
  await expect(page.locator('aside [aria-current=page]')).toHaveText('主页');
  await page.getByRole('button', { name: '搜索引擎：Google' }).click();
  await expect(page.locator('[data-tour=search] .panel')).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: /百度/ }).first().click();
  await expect(page.getByRole('button', { name: '搜索引擎：百度' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '效率工具' }).click();
  const folder = page.locator('[data-folder-panel]');
  await expect(folder).toBeVisible();
  await expect.poll(() => folder.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '设置', exact: true }).click();
  const settings = page.getByRole('dialog', { name: '设置' });
  await expect(settings).toBeVisible();
  await expect
    .poll(() =>
      settings
        .locator('.settings-row')
        .evaluateAll(
          (rows) => rows.length > 0 && rows.every((el) => el.scrollWidth <= el.clientWidth),
        ),
    )
    .toBe(true);
  await settings.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(settings).toHaveCount(0);
});

test('时钟与搜索框在首屏上方，聚焦不挤动组件，点击日期打开日历', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifetab:onboarded', '1'));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const header = page.locator('main > header');
  const clock = header.getByTitle('打开日历');
  const search = header.locator('.search-bar');
  const grid = page.locator('[data-page=active]');
  await expect(clock).toBeVisible();
  await expect(search).toBeVisible();
  await expect(grid).toBeVisible();
  const bar = (await search.boundingBox())!;
  expect((await clock.boundingBox())!.y).toBeLessThan(60);
  expect(bar.y).toBeLessThan(185);
  expect(bar.width).toBeLessThanOrEqual(550);
  expect(bar.height).toBeLessThanOrEqual(48);
  expect(bar.x + bar.width / 2).toBeCloseTo(720, 0);
  const before = await grid.evaluate((el) => el.clientHeight);
  await search.locator('input').fill('git');
  await expect(header.getByRole('option').first()).toContainText('GitHub');
  expect(await grid.evaluate((el) => el.clientHeight)).toBe(before);
  await expect(search).toHaveCSS('width', bar.width + 'px');
  await clock.getByText(/\d+月\d+日/).click();
  await expect(page.getByRole('dialog', { name: '日历' })).toBeVisible();
});

test('用键盘预选引擎时不会误搜，取消保留原引擎和查询词，窄屏按实际列数移动', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lifetab:onboarded', '1'));
  await page.goto('/');
  const search = page.locator('[data-tour=search]');
  const input = search.locator('input');
  const google = search.getByRole('button', { name: '搜索引擎：Google' });
  await input.fill('git');
  await expect(search.getByRole('option').first()).toContainText('GitHub');
  await input.press('ArrowDown');
  await google.click();
  await input.press('ArrowRight');
  await input.press('Escape');
  await expect(google).toHaveAttribute('aria-expanded', 'false');
  await expect(input).toHaveValue('git');
  await input.press('Alt+ArrowDown');
  await input.press('ArrowRight');
  await input.press('Enter');
  await expect(search.getByRole('button', { name: '搜索引擎：必应' })).toBeVisible();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('git');
  await page.setViewportSize({ width: 360, height: 610 });
  await input.press('Escape');
  await expect(input).toHaveAttribute('placeholder', '搜索 / 网址');
  await input.press('Alt+ArrowDown');
  await expect(search.locator('[data-engines]')).toBeVisible();
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(search.getByRole('button', { name: '搜索引擎：Perplexity' })).toBeVisible();
  await expect(input).toBeFocused();
});

test('四种风格只替换自动图标，偏好可跨标签同步并在刷新后保留', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('lifetab:onboarded', '1');
    const entries = [
      { mode: 'auto' },
      { mode: 'auto', bg: '#105090' },
      { mode: 'text', text: '自定' },
      {
        mode: 'image',
        src:
          'data:image/svg+xml;base64,' +
          btoa(
            '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle r="8" cx="8" cy="8"/></svg>',
          ),
      },
    ];
    const items = entries.map((icon, i) => ({
      type: 'site',
      id: 'gh' + i,
      name: 'GH' + i,
      url: 'https://github.com/' + i,
      icon,
    }));
    localStorage.setItem(
      'lifetab:desktop',
      JSON.stringify({
        version: 1,
        state: { groups: [{ id: 'home', name: '主页', icon: 'House', items }] },
      }),
    );
  });
  await page.goto('/');
  const tile = (i: number) => page.locator(`[data-page="active"] a[title="GH${i}"]`);
  const verifyOverrides = async () => {
    await expect(tile(1).locator('svg')).toHaveCount(1);
    await expect(tile(2).getByText('自定')).toBeVisible();
    await expect(tile(3).locator('img')).toHaveJSProperty('naturalWidth', 16);
  };
  await expect(tile(0).locator('img')).toHaveJSProperty('naturalWidth', 128);
  await verifyOverrides();
  await page.getByRole('button', { name: '设置', exact: true }).click();
  const d = page.getByRole('dialog', { name: '设置' });
  await d.getByRole('button', { name: '图标布局' }).click();
  await expect(d.getByRole('button', { name: '微光', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const second = await page.context().newPage();
  await second.route(/^(?!http:\/\/localhost)/, (route) => route.abort());
  await second.goto('/');
  const remote = second.locator('[data-page="active"] a[title="GH0"]');
  await expect(remote.locator('img')).toBeVisible();
  await page.bringToFront();
  for (const [label, style] of [
    ['磨砂玻璃', 'glass'],
    ['极简单色', 'mono'],
  ] as const) {
    await d.getByRole('button', { name: label, exact: true }).click();
    const selector = `[data-icon-style="${style}"]`;
    await expect(tile(0).locator(selector + ' span')).toHaveCSS('mask-image', /data:image\/svg/);
    await verifyOverrides();
    await expect(remote.locator(selector)).toBeVisible();
    await second.reload();
    await expect(remote.locator(selector)).toBeVisible();
  }
  await second.close();
  await d.getByRole('button', { name: '简约', exact: true }).click();
  await expect(tile(0).locator('svg')).toHaveCount(1);
  await page.reload();
  await expect(tile(0).locator('svg')).toBeVisible();
  await verifyOverrides();
});

test('常用网站在新标签打开，网页版管理入口不拦截桌面', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => {
    const sites = {
      抖音: 'https://www.douyin.com',
      豆包: 'https://www.doubao.com',
      千问: 'https://www.qianwen.com/chat/',
      WorkBuddy: 'https://www.workbuddy.cn/',
      书签管理: 'chrome://bookmarks/',
      浏览器设置: 'chrome://settings/',
    };
    const items = [
      { id: 'hot', type: 'widget', kind: 'hot', size: '4x2' },
      ...Object.entries(sites).map(([name, url], i) => ({
        id: 's' + i,
        type: 'site',
        name,
        url,
        icon: { mode: 'auto' },
      })),
    ];
    const groups = [{ id: 'home', name: '主页', icon: 'House', items }];
    localStorage.setItem('lifetab:onboarded', '1');
    localStorage.setItem('lifetab:desktop', JSON.stringify({ version: 1, state: { groups } }));
  });
  await page.goto('/');
  const home = page.locator('[data-page="active"]');
  // 热搜的来源按钮也叫「抖音」，只匹配桌面上的网站链接。
  const shortcut = (name: string) => home.getByRole('link', { name, exact: true });
  for (const [name, url] of Object.entries({
    抖音: 'https://www.douyin.com',
    豆包: 'https://www.doubao.com',
    千问: 'https://www.qianwen.com/chat/',
    WorkBuddy: 'https://www.workbuddy.cn/',
  })) {
    const entry = shortcut(name);
    await expect(entry).toHaveAttribute('href', url);
    await expect(entry.locator('img')).toHaveJSProperty('naturalWidth', 128);
  }
  await context.route('https://www.douyin.com/**', (route) => route.fulfill({ body: 'OK' }));
  await expect(home.getByRole('button', { name: '抖音', exact: true })).toBeAttached();
  const [site] = await Promise.all([context.waitForEvent('page'), shortcut('抖音').click()]);
  await expect(site).toHaveURL('https://www.douyin.com/');
  await site.close();
  await page.bringToFront();
  await expect(page).toHaveURL('/');
  await shortcut('书签管理').click();
  const notice = page.getByRole('status').filter({ hasText: 'chrome://bookmarks/' });
  await expect(notice).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await notice.getByRole('button', { name: '复制地址' }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('chrome://bookmarks/');
  await shortcut('浏览器设置').press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'chrome://settings/' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
