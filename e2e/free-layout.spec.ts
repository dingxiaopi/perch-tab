import type { Page } from '@playwright/test';
import { expect, ready, test } from './fixtures';

const tile = (page: Page, id: string) => page.locator(`[data-page=active] [data-tile-id="${id}"]`);
const at = async (page: Page, id: string) => (await tile(page, id).boundingBox())!;
// 图标 60px，加标签和行距
const ROW = 94;
const settle = (page: Page) => expect(page.locator('.drag-ghost')).toHaveCount(0);

async function drag(page: Page, id: string, dx: number, dy: number) {
  const box = await at(page, id);
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 20 + dx, box.y + 20 + dy, { steps: 12 });
  await page.mouse.up();
  await settle(page);
}

test('无需开启任何设置，拖到空白处就留在那里，其他图标不动', async ({ page, errors }) => {
  await ready(page);
  await page.waitForTimeout(800); // 等入场动画结束再量位置
  const [a, b, c] = [await at(page, 'a'), await at(page, 'b'), await at(page, 'c')];
  const plus = page.locator('[data-page=active] .add-tile');
  const add = (await plus.boundingBox())!;
  await drag(page, 'a', 94 * 2, ROW * 3);
  // 奇数个图标居中时，首次固定会偏移半格
  const check = async () => {
    await expect
      .poll(async () => Math.abs((await at(page, 'a')).y - a.y - ROW * 3))
      .toBeLessThan(4);
    for (const [id, box] of [
      ['b', b],
      ['c', c],
    ] as const)
      expect(Math.abs((await at(page, id)).x - box.x)).toBeLessThan(48);
    expect(Math.abs((await plus.boundingBox())!.x - add.x)).toBeLessThan(48);
  };
  await check();
  await page.reload();
  await check();
  expect(errors).toEqual([]);
});

test('窄窗口里拖动不影响宽屏的位置', async ({ page, errors }) => {
  await ready(page);
  await page.waitForTimeout(800); // 等入场动画结束再量位置
  await drag(page, 'a', 94 * 3, ROW * 3);
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage['lifetab:desktop']).state.groups[0]);
  await expect.poll(async () => (await saved()).positions?.a?.row).toBe(3);
  const { positions } = await saved();
  const column = await tile(page, 'a').evaluate((el) => getComputedStyle(el).gridColumnStart);
  await page.setViewportSize({ width: 700, height: 900 });
  await page.waitForTimeout(400);
  const narrow = await at(page, 'b');
  await drag(page, 'b', 0, ROW * 4);
  await expect
    .poll(async () => Math.abs((await at(page, 'b')).y - narrow.y - ROW * 4))
    .toBeLessThan(4);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(tile(page, 'a')).toHaveCSS('grid-column-start', column);
  await expect(tile(page, 'a')).toHaveCSS('grid-row-start', '4');
  await expect.poll(async () => (await saved()).compact?.b?.row).toBe(4);
  expect((await saved()).positions).toEqual(positions);
  expect(errors).toEqual([]);
});

test('关闭自由布局后恢复自动排列，刷新仍保持关闭', async ({ page, errors }) => {
  await ready(page);
  await page.waitForTimeout(800); // 等入场动画结束再量位置
  const start = await at(page, 'a');
  await page.keyboard.press('Alt+Comma');
  await page.getByRole('button', { name: '桌面与场景' }).click();
  const free = page.getByRole('switch', { name: '自由布局' });
  await expect(free).toBeChecked();
  await free.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(tile(page, 'a')).toBeVisible();
  await drag(page, 'a', 0, ROW * 4);
  await expect.poll(async () => Math.abs((await at(page, 'a')).y - start.y)).toBeLessThan(ROW);
  expect(errors).toEqual([]);
});
