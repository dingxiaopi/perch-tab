import { expect, test } from '@playwright/test';

test.use({ locale: 'zh-CN' });
test.beforeEach(async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost)/, (route) => route.abort());
});

test('新用户的双榜和常用入口在笔记本首屏完整显示，窄窗口按整组换行', async ({ page }) => {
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
      const tile = (label: string) =>
        tiles.find((t) => t.querySelector('.tile-label')?.textContent === label)!;
      return {
        full: tiles.every(
          (t) =>
            t.offsetTop + t.offsetHeight <= el.clientHeight &&
            t.offsetLeft >= 0 &&
            t.offsetLeft + t.offsetWidth <= el.clientWidth,
        ),
        stacked: tile('热搜榜').offsetLeft === tile('GitHub Trending').offsetLeft,
        aligned: tile('一言').offsetTop === tile('GitHub Trending').offsetTop,
        rows: getComputedStyle(el.querySelector('.desk-grid')!).gridTemplateRows.split(' ').length,
        paired:
          tile('热搜榜').offsetTop === tile('一言').offsetTop &&
          tile('待办').offsetTop === tile('GitHub Trending').offsetTop,
      };
    });
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1200, 800],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(layout)
      .toEqual({ full: true, stacked: true, aligned: true, rows: 4, paired: false });
  }
  await page.setViewportSize({ width: 960, height: 768 });
  await expect.poll(layout).toMatchObject({ rows: 6, paired: true });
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
  await page.getByRole('button', { name: '搜索引擎：必应' }).click();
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
  const bing = search.getByRole('button', { name: '搜索引擎：必应' });
  await input.fill('git');
  await expect(search.getByRole('option').first()).toContainText('GitHub');
  await input.press('ArrowDown');
  await bing.click();
  await input.press('ArrowRight');
  await input.press('Escape');
  await expect(bing).toHaveAttribute('aria-expanded', 'false');
  await expect(input).toHaveValue('git');
  await input.press('Alt+ArrowDown');
  await input.press('ArrowRight');
  await input.press('Enter');
  await expect(search.getByRole('button', { name: '搜索引擎：百度' })).toBeVisible();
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
