import { test, expect, ready } from './fixtures';
import type { Page } from '@playwright/test';

async function studio(page: Page) {
  await page.keyboard.press('Alt+Comma');
  await page.getByRole('button', { name: '桌面与场景' }).click();
  await expect(page.getByText('桌面模板', { exact: true })).toBeVisible();
}
const active = '[data-page="active"]';
test('模板新增独立分组，可以撤销，保留其他分组', async ({ page, errors }) => {
  await ready(page);
  await page.mouse.click(1170, 90, { button: 'right' });
  await page.getByText('桌面与场景', { exact: true }).click();
  await page.getByRole('button', { name: '添加「开发工作台」分组' }).click();
  await expect(page.locator(active + ' [data-tile-id]')).toHaveCount(6);
  await expect(page.locator(active).getByText('GitHub')).toBeVisible();
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(page.locator(active + ' [data-tile-id]')).toHaveCount(4);
  await expect(page.getByTitle('开发工作台')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('自由拖放保留空位、适应窄屏、刷新持久化', async ({ page, errors }) => {
  await ready(page);
  await studio(page);
  await page.getByRole('switch', { name: '自由布局' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const tile = page.locator('[data-tile-id="a"]');
  const box = (await tile.boundingBox())!;
  async function drag() {
    await page.mouse.move(box.x + 25, box.y + 25);
    await page.mouse.down();
    await page.mouse.move(box.x + 25 + 94 * 8, box.y + 25 + 94 * 2, { steps: 12 });
    await page.mouse.up();
    await expect(tile).toHaveCSS('grid-row-start', '3');
    await expect(tile).toHaveCSS('grid-column-start', '9');
  }
  await drag();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(tile).toHaveCSS('grid-row-start', '1');
  await page.waitForTimeout(500);
  await drag();
  await page.setViewportSize({ width: 800, height: 800 });
  await expect(tile).toHaveCSS('grid-column-start', '1');
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(tile).toHaveCSS('grid-column-start', '9');
  await page.reload();
  await expect(tile).toHaveCSS('grid-row-start', '3');
  await expect(page.locator('[data-tile-id="b"]')).toHaveCSS('grid-column-start', '2');
  expect(errors).toEqual([]);
});

test('自适应配色跟随分组壁纸，关闭后恢复默认', async ({ page, errors }) => {
  await ready(page);
  await studio(page);
  const root = page.locator('html');
  await page.getByRole('switch', { name: '壁纸自适应配色' }).click();
  await expect(root).toHaveAttribute('data-adaptive', 'true');
  const hue = () => root.evaluate((el) => el.style.getPropertyValue('--wall-hue'));
  const original = await hue();
  await page.getByTitle('暮色', { exact: true }).click();
  await expect.poll(hue).not.toBe(original);
  await page.getByLabel('当前分组').selectOption('g2');
  await expect.poll(hue).toBe(original);
  await page.getByRole('switch', { name: '壁纸自适应配色' }).click();
  await expect.poll(hue).toBe('');
  expect(errors).toEqual([]);
});

test('定时切换仅在当日到点、首次加载生效，保留手动选择', async ({ page, errors }) => {
  await ready(page);
  await studio(page);
  await page.getByLabel('重复日期').selectOption('all');
  await page.getByLabel('切换时间').fill('00:00');
  await page.getByLabel('切换到分组').selectOption('g2');
  await page.getByRole('dialog').getByRole('button', { name: '添加', exact: true }).click();
  await page.keyboard.press('Escape');
  const id = page.locator(active);
  await expect(id).toHaveAttribute('data-drop-area', 'g2');
  await page.keyboard.press('Alt+ArrowUp');
  await expect(id).toHaveAttribute('data-drop-area', 'g1');
  await studio(page);
  await page.keyboard.press('Escape');
  await expect(id).toHaveAttribute('data-drop-area', 'g1');
  await page.reload();
  await expect(id).toHaveAttribute('data-drop-area', 'g2');
  expect(errors).toEqual([]);
});

test('跨过定时时间时延后到编辑结束再切换', async ({ page, errors }) => {
  await page.clock.install({ time: new Date('2026-12-16T08:59:10+08:00') });
  await ready(page);
  await studio(page);
  const target = page.getByLabel('切换到分组');
  await target.selectOption('g2');
  await page.getByRole('dialog').getByRole('button', { name: '添加', exact: true }).click();
  await page.keyboard.press('Escape');
  const id = page.locator(active);
  await expect(id).toHaveAttribute('data-drop-area', 'g1');
  await studio(page);
  await page.clock.fastForward(60000);
  await expect(id).toHaveAttribute('data-drop-area', 'g1');
  await page.keyboard.press('Escape');
  await expect(id).toHaveAttribute('data-drop-area', 'g2');
  expect(errors).toEqual([]);
});
