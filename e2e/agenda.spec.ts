import { expect, ready, test } from './fixtures';
import type { Page } from '@playwright/test';

const LONG = '把季度复盘的结论整理成一页并发给团队确认，再约下周的评审时间，会前把数据补齐';

async function seed(page: Page, items: object[], state: object) {
  await ready(page);
  await page.evaluate(
    ([items, state]) => {
      const desk = JSON.parse(localStorage['lifetab:desktop']);
      desk.state.groups[0].items = items;
      localStorage['lifetab:desktop'] = JSON.stringify(desk);
      localStorage['lifetab:data'] = JSON.stringify({ version: 1, state });
    },
    [items, state] as const,
  );
  await page.reload();
}
const card = (kind: string, size: string, id = `${kind}-${size}`) => ({
  id,
  type: 'widget',
  kind,
  size,
});

test('日程卡片汇总订阅日历、待办和倒数日，可以直接勾选', async ({ page, errors }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+08:00'));
  await page.route('https://calendar.test/**', (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      body: [
        'BEGIN:VCALENDAR',
        'BEGIN:VEVENT',
        'UID:1',
        'DTSTART;TZID=Asia/Shanghai:20261216T100000',
        'SUMMARY:例会',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n'),
    }),
  );
  const todo = (id: string, text: string, due: string) => ({
    id,
    text,
    due,
    done: false,
    createdAt: 1,
  });
  const sizes = ['2x2', '4x2', '2x4', '4x4'];
  await seed(page, [...sizes.map((s) => card('agenda', s)), card('countdown', '2x2', 'cd')], {
    todos: [
      todo('a', '报销', '2026-12-10'),
      todo('b', '交稿', '2026-12-17'),
      todo('c', '太远的事', '2027-01-20'),
    ],
    calendars: [{ id: 'x', name: '团队', color: '#4f7cff', url: 'https://calendar.test/a.ics' }],
    countdownsByWidget: {
      cd: [{ id: 'e', title: '旅行', date: '2026-12-18', color: '#ff8a5c' }],
    },
  });
  for (const size of sizes) {
    const tile = page.locator(`[data-tile-id="agenda-${size}"]`);
    await expect(tile).toContainText('例会');
    await expect(tile).toContainText('10:00');
    await expect(tile).toContainText('已逾期');
    await expect(tile).toContainText('明天');
    await expect(tile).toContainText('旅行');
    await expect(tile).not.toContainText('太远的事');
  }
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/agenda-card.png' });
  const wide = page.locator('[data-tile-id="agenda-4x2"]');
  await wide.getByRole('button', { name: '完成「报销」' }).click();
  await expect(wide).not.toContainText('报销');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await wide.locator('.wskin').press('Enter');
  await expect(page.getByRole('dialog', { name: '2026年12月16日' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('没有安排时可以从日程卡片订阅日历', async ({ page, errors }) => {
  await seed(page, [card('agenda', '2x2'), card('agenda', '4x2')], {});
  const tile = page.locator('[data-tile-id="agenda-2x2"]');
  await expect(tile).toContainText('未来 7 天没有安排');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/agenda-empty.png' });
  await tile.getByRole('button', { name: '订阅日历' }).click();
  await expect(page.getByRole('dialog', { name: '日历订阅' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('长待办在竖长卡片和详情里完整显示，仍可编辑', async ({ page, errors }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+08:00'));
  await seed(page, [card('todo', '2x4'), card('todo', '2x2')], {
    todos: [
      { id: 'a', text: LONG, due: '2026-12-10', important: true, done: false, createdAt: 1 },
      { id: 'b', text: '写周报', due: '2026-12-18', time: '15:00', done: false, createdAt: 2 },
    ],
  });
  const text = page.locator('[data-tile-id="todo-2x4"]').getByText(LONG);
  // 日期移到下一行后，文字至少占卡片宽度的一半
  const [box, tile] = await Promise.all([
    text.boundingBox(),
    page.locator('[data-tile-id="todo-2x4"] .wskin').boundingBox(),
  ]);
  expect(box!.width).toBeGreaterThan(tile!.width / 2);
  await page.locator('[data-tile-id="todo-2x4"] .wskin').press('Enter');
  const field = page.getByRole('dialog').getByRole('textbox', { name: '任务内容' }).first();
  await expect(field).toHaveValue(LONG);
  const fits = () =>
    field.evaluate((el) => el.scrollHeight <= el.clientHeight + 1 && el.clientHeight > 30);
  await expect.poll(fits).toBe(true);
  await expect(page.getByRole('dialog')).toHaveCSS('opacity', '1');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/todo-long.png' });
  await field.fill('第一行\n第二行');
  await field.press('Enter');
  await expect(field).toHaveValue('第一行 第二行');
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage['lifetab:data']).state.todos[0].text))
    .toBe('第一行 第二行');
  expect(errors).toEqual([]);
});

test('便签详情列出其中的链接', async ({ page, errors }) => {
  await seed(page, [card('notes', '2x2', 'n')], {
    notes: { n: { text: '会议记录\n文档在https://example.org/doc，周二前看完', color: 'yellow' } },
  });
  await page.locator('[data-tile-id="n"]').getByRole('button', { name: '展开' }).click();
  const links = page.getByRole('dialog').getByRole('list', { name: '便签里的链接' });
  const link = links.getByRole('link');
  await expect(link).toHaveAttribute('href', 'https://example.org/doc');
  await expect(link).toHaveAttribute('target', '_blank');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/note-links.png' });
  await page.getByRole('dialog').getByRole('textbox').fill('没有链接');
  await expect(links).toHaveCount(0);
  expect(errors).toEqual([]);
});
