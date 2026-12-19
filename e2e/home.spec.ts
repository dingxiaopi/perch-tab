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
