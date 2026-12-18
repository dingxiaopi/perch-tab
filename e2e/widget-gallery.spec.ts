import { expect, ready, test } from './fixtures';
import { WIDGET_KINDS } from '../src/store/types';

test('add every widget from the Chinese gallery and reload a compact desktop', async ({
  page,
  errors,
}) => {
  await ready(page);
  await page.mouse.click(1120, 100, { button: 'right' });
  await page.getByText('添加组件', { exact: true }).click();
  const cards = page.getByRole('dialog').getByRole('article');
  await expect(cards).toHaveCount(WIDGET_KINDS.length);
  for (const card of await cards.all()) {
    const add = card.getByRole('button', { name: '添加', exact: true });
    await add.focus();
    await add.press('Enter');
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-tile-box] .wskin')).toHaveCount(WIDGET_KINDS.length);
  await page.evaluate(() => {
    const settings = JSON.parse(localStorage['lifetab:settings']);
    Object.assign(settings.state, { iconSize: 44, iconGap: 18, clockLunar: false });
    localStorage['lifetab:settings'] = JSON.stringify(settings);
  });
  await page.reload();
  const widgets = page.locator('[data-tile-box] .wskin');
  await expect(widgets).toHaveCount(WIDGET_KINDS.length);
  const alm = page.locator('.wskin[aria-label="黄历"]');
  await expect(alm).toContainText('宜');
  await expect(alm).toContainText('忌');
  expect(
    await alm.locator('.almanac').evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
  ).toBeTruthy();
  await alm.press('Enter');
  await expect(page.getByRole('dialog').getByText('宜', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('live feeds stay scoped to each list and share refresh state with details', async ({
  page,
  errors,
}) => {
  let offline = false;
  await page.route('https://uapis.cn/**', async (route) => {
    const type = new URL(route.request().url()).searchParams.get('type');
    await route.fulfill({
      json: {
        type,
        list: [
          { title: 'Unsafe', url: 'javascript:alert(1)' },
          { title: 'Test ' + type, url: 'https://example.org/' + type, hot_value: '3.2万' },
        ],
      },
    });
  });
  await page.route('https://raw.githubusercontent.com/**', async (route) => {
    if (offline) return route.abort();
    const since = route.request().url().split('/').at(-2);
    await route.fulfill({
      json: {
        since,
        generated_at: '2026-12-15T01:00:00Z',
        list: [{ full_name: 'demo/' + since, stars: 151, delta_stars: 12, language: 'TypeScript' }],
      },
    });
  });
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = ['hot', 'trending'].map((kind) => ({
      id: kind,
      type: 'widget',
      kind,
      size: '4x2',
    }));
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
  });
  await page.reload();
  const hot = page.locator('[data-tile-id="hot"]');
  const tr = page.locator('[data-tile-id="trending"]');
  await expect(hot.getByRole('link')).toHaveText(/Test weibo/);
  await hot.getByRole('button', { name: '知乎' }).click();
  await expect(hot.getByRole('link')).toHaveAttribute('href', 'https://example.org/zhihu');
  await expect(tr.getByRole('link')).toHaveAttribute('href', 'https://github.com/demo/daily');
  await tr.getByRole('button', { name: '本周' }).click();
  await expect(tr.getByRole('link')).toContainText('+12');
  await tr.getByRole('button', { name: '展开' }).click();
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('demo/weekly');
  await detail.getByRole('button', { name: '本月' }).click();
  await expect(detail).toContainText('demo/monthly');
  await expect(tr.getByRole('link')).toHaveAttribute('href', 'https://github.com/demo/monthly');
  offline = true;
  await detail.getByRole('button', { name: '刷新' }).click();
  await expect(detail).toContainText('显示缓存');
  await expect(tr).toContainText('显示缓存');
  await expect(detail).toContainText('demo/monthly');
  await page.keyboard.press('Escape');
  await expect(detail).toHaveCount(0);
  await hot.getByRole('button', { name: '展开' }).click();
  await expect(detail).toContainText('Test zhihu');
  await page.setViewportSize({ width: 390, height: 790 });
  await detail.getByRole('combobox', { name: '榜单' }).selectOption('v2ex');
  await expect(detail.getByRole('link', { name: /Test v2ex/ })).toBeVisible();
  await detail.getByRole('button', { name: '管理' }).click();
  await detail.getByRole('switch', { name: 'V2EX' }).click();
  await detail.getByRole('button', { name: '返回' }).click();
  await expect(hot.locator('a')).toHaveAttribute('href', 'https://example.org/v2ex');
  expect(errors).toEqual([]);
});

test('热搜榜在桌面和详情中独立滚动，滚到末尾不切组，换榜回到顶部', async ({ page, errors }) => {
  await page.route('https://uapis.cn/**', async (route) => {
    const type = new URL(route.request().url()).searchParams.get('type');
    await route.fulfill({
      json: {
        type,
        list: Array.from({ length: 40 }, (_, i) => ({
          title: type + ' ' + i,
          url: 'https://example.org/' + i,
        })),
      },
    });
  });
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = [{ id: 'hot', type: 'widget', kind: 'hot', size: '4x2' }];
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
  });
  await page.reload();
  const hot = page.locator('[data-tile-id="hot"]');
  const list = hot.locator('ol');
  await expect(hot.getByRole('link')).toHaveCount(40);
  await list.hover();
  await page.mouse.wheel(0, 2000);
  await expect(hot.getByRole('link').last()).toBeInViewport();
  await page.mouse.wheel(0, 300);
  await hot.getByRole('button', { name: '知乎' }).click();
  await expect(hot.getByRole('link').first()).toContainText('zhihu 0');
  await expect(hot.getByRole('link').first()).toBeInViewport();
  await hot.getByRole('button', { name: '展开' }).click();
  const panel = page.getByRole('dialog');
  await panel.locator('ol').hover();
  await page.mouse.wheel(0, 2000);
  await expect(panel.locator('ol a').last()).toBeInViewport();
  expect(errors).toEqual([]);
});
