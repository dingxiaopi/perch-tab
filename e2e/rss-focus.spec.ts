import { expect, ready, test } from './fixtures';
import type { Page } from '@playwright/test';

async function desk(page: Page, kind: string, sizes: string[], data: object = {}) {
  await ready(page);
  await page.evaluate(
    ([kind, sizes, data]) => {
      const saved = JSON.parse(localStorage['lifetab:desktop']);
      saved.state.groups[0].items = sizes.map((size) => ({
        id: `${kind}-${size}`,
        type: 'widget',
        kind,
        size,
      }));
      localStorage['lifetab:desktop'] = JSON.stringify(saved);
      localStorage['lifetab:data'] = JSON.stringify({ version: 1, state: data });
    },
    [kind, sizes, data] as const,
  );
  await page.reload();
}
const cors = { 'access-control-allow-origin': '*' };
const item = (title: string, url: string, date: string) =>
  `<item><title><![CDATA[${title}]]></title><link>${url}</link><pubDate>${date}</pubDate></item>`;
const rss = (title: string, ...items: string[]) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><title>${title}</title>${items.join('')}</channel></rss>`;

test('订阅：从网站地址找到 RSS，合并多个来源，失败时保留旧文章，移除可撤销', async ({
  page,
  errors,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+08:00'));
  let online = true;
  let requests = 0;
  await page.route('https://blog.test/**', (route) => {
    requests++;
    return route.request().url().endsWith('/rss.xml')
      ? route.fulfill({
          headers: cors,
          body: rss(
            '小栈',
            item('旧文章', 'https://blog.test/1', 'Mon, 21 Dec 2026 10:00:00 +0800'),
            item(
              '新 <img src=x onerror=alert(1)>文章',
              'https://blog.test/2',
              'Tue, 22 Dec 2026 11:00:00 +0800',
            ),
          ),
        })
      : route.fulfill({
          headers: cors,
          body: '<html><head><link rel="alternate" type="application/rss+xml" href="/rss.xml"></head></html>',
        });
  });
  await page.route('https://news.test/**', (route) =>
    online
      ? route.fulfill({
          headers: cors,
          body: rss('新闻', item('中间', 'https://news.test/a', 'Tue, 22 Dec 2026 09:00:00 +0800')),
        })
      : route.abort(),
  );
  await page.route('https://plain.test/**', (route) =>
    route.fulfill({ headers: cors, body: '<html></html>' }),
  );
  await desk(page, 'rss', ['4x2', '2x2', '2x4', '4x4']);
  const card = page.locator('[data-tile-id="rss-4x2"]');
  await expect(card).toContainText('添加关注的博客或网站');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '订阅' });
  const input = panel.getByRole('textbox', { name: '网站或 RSS 地址' });
  await input.fill('plain.test');
  await input.press('Enter');
  await expect(panel.getByRole('alert')).toContainText('没有在这个网页里找到');
  await input.fill('blog.test');
  await input.press('Enter');
  const list = panel.getByRole('listitem');
  await expect(list).toHaveText([/^新 文章小栈1小时前/, /^旧文章/]);

  await panel.getByRole('button', { name: /^来源/ }).click();
  await input.fill('https://news.test/feed');
  await input.press('Enter');
  await expect(list).toHaveCount(2);
  await input.fill('news.test/feed');
  await input.press('Enter');
  await expect(panel.getByRole('alert')).toContainText('已经添加过');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/rss-sources.png' });
  await page.keyboard.press('Escape');
  await expect(card.getByRole('link')).toHaveText([/新 文章/, /中间/, /旧文章/]);
  await expect(card.getByRole('link').first()).toHaveAttribute('href', 'https://blog.test/2');

  // 半小时内刷新页面不重复请求
  const before = requests;
  await page.reload();
  await expect(card.getByRole('link')).toHaveCount(3);
  expect(requests).toBe(before);

  // 一个来源断开：保留它上次的文章，并标出来
  online = false;
  await card.getByRole('button', { name: '刷新' }).click();
  await expect(card.getByRole('img', { name: '1 个来源更新失败' })).toBeVisible();
  await expect(card.getByRole('link')).toHaveCount(3);
  await card.locator('.wskin').press('Enter');
  await expect(panel).toHaveCSS('opacity', '1');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/rss-panel.png' });
  await panel.getByRole('button', { name: '加入稍后读' }).first().click();
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage['lifetab:data']).state.reading.length))
    .toBe(1);
  await panel.getByRole('button', { name: /^来源/ }).click();
  await expect(list.nth(1)).toContainText('更新失败');
  await panel.getByRole('button', { name: '移除「新闻」' }).click();
  await expect(list).toHaveCount(1);
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect(list).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(card.getByRole('link')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('订阅卡片在各种尺寸下显示文章', async ({ page, errors }) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+08:00'));
  await page.route('https://blog.test/**', (route) =>
    route.fulfill({
      headers: cors,
      body: rss(
        '小栈',
        ...Array.from({ length: 12 }, (_, i) =>
          item(
            `第 ${i + 1} 篇：一个稍微有点长的标题，看看会不会撑破卡片`,
            `https://blog.test/${i}`,
            new Date(Date.UTC(2026, 11, 22 - i)).toUTCString(),
          ),
        ),
      ),
    }),
  );
  const sizes = ['4x2', '2x2', '2x4', '4x4'];
  const source = { sources: [{ url: 'https://blog.test/rss.xml', title: '小栈' }] };
  await desk(page, 'rss', sizes, {
    widgetData: { rss: { cards: Object.fromEntries(sizes.map((s) => ['rss-' + s, source])) } },
  });
  for (const size of sizes)
    await expect(page.locator(`[data-tile-id="rss-${size}"]`).getByRole('link')).toHaveCount(12);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/rss-card.png' });
  expect(errors).toEqual([]);
});

test('专注统计：显示今日、本周和连续天数，详情可查看并打开番茄钟', async ({ page, errors }) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+08:00'));
  await desk(page, 'focus', ['4x2', '2x2'], {
    focusLog: {
      '2026-12-10': { count: 6, minutes: 150 },
      '2026-12-19': { count: 1, minutes: 25 },
      '2026-12-20': { count: 1, minutes: 25 },
      '2026-12-21': { count: 3, minutes: 75 },
      '2026-12-22': { count: 2, minutes: 50 },
    },
  });
  const wide = page.locator('[data-tile-id="focus-4x2"]');
  await expect(wide).toContainText('50 分钟');
  await expect(wide).toContainText('2 小时 5 分');
  await expect(wide).toContainText('4 天');
  await expect(page.locator('[data-tile-id="focus-2x2"]')).toContainText('50 分钟');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/focus-card.png' });
  await wide.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '专注统计' });
  await expect(panel).toContainText('最长连续4 天');
  await expect(panel).toContainText('近 30 天专注5 天');
  await expect(panel).toContainText('近一年累计5 小时 25 分');
  await expect(panel).toHaveCSS('opacity', '1');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/focus-panel.png' });
  await panel.getByRole('button', { name: '打开番茄钟' }).click();
  await expect(page.getByRole('dialog', { name: '番茄钟' })).toBeVisible();
  expect(errors).toEqual([]);
});
