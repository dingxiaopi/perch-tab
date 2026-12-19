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

test('自由布局支持多选微调、整组撤销和边界保护', async ({ page, errors }) => {
  await ready(page);
  await studio(page);
  await page.getByRole('switch', { name: '自由布局' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Alt+e');
  const a = page.locator('[data-tile-id=a]');
  const c = page.locator('[data-tile-id=c]');
  await a.click({ modifiers: ['Shift'] });
  await c.click({ modifiers: ['Shift'] });
  await page.getByRole('button', { name: '下移一格' }).click();
  for (const x of [a, c]) await expect(x).toHaveCSS('grid-row-start', '2');
  await page.keyboard.press('ArrowLeft');
  await expect(c).toHaveCSS('grid-column-start', '3');
  await page.keyboard.press('ArrowRight');
  await expect(a).toHaveCSS('grid-column-start', '2');
  await expect(c).toHaveCSS('grid-column-start', '4');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(a).toHaveCSS('grid-column-start', '1');
  await expect(c).toHaveCSS('grid-column-start', '3');
  await page.reload();
  for (const x of [a, c]) await expect(x).toHaveCSS('grid-row-start', '2');
  expect(errors).toEqual([]);
});

test('壁纸收藏轮换跨刷新生效，手动换图暂停轮换', async ({ page, errors }) => {
  await ready(page);
  const dialog = page.getByRole('dialog');
  const open = async () => {
    await page.keyboard.press('Alt+Comma');
    await dialog.getByText('壁纸', { exact: true }).click();
  };
  const btn = (name: string) => dialog.getByRole('button', { name, exact: true });
  await open();
  await btn('收藏星空').click();
  await expect(btn('收藏壁纸')).toBeDisabled();
  await btn('收藏暮色').click();
  await btn('收藏壁纸').click();
  await page.reload();
  await expect(page.locator('[data-tile-id=a]')).toBeVisible();
  await open();
  await expect(btn('收藏壁纸')).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: /我的收藏.*2/ }).click();
  const first = await btn('星空').getAttribute('aria-pressed');
  await btn('随机换一张').click();
  await expect(btn('星空')).toHaveAttribute('aria-pressed', first === 'true' ? 'false' : 'true');
  await expect(
    dialog.getByRole('button', { name: '关闭', exact: true }).and(dialog.locator('[aria-pressed]')),
  ).toHaveAttribute('aria-pressed', 'true');
  await btn('收藏壁纸').click();
  await btn('取消收藏星空').click();
  await expect(btn('收藏壁纸')).toBeDisabled();
  await expect(btn('暮色')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('全屏预览保留设置，取消不变，应用后保存壁纸和效果', async ({ page, errors }) => {
  await ready(page);
  await page.keyboard.press('Alt+Comma');
  const settings = page.getByRole('dialog', { name: '设置' });
  await settings.getByText('壁纸', { exact: true }).click();
  await settings.getByRole('button', { name: '当前分类' }).click();
  const start = settings.getByLabel('预览暮色', { exact: true });
  await expect(start).toBeAttached();
  const scroll = async () => start.evaluate((el) => el.closest('.overflow-y-auto')?.scrollTop);
  const original = await scroll();
  const full = page.getByRole('dialog', { name: '全屏预览' });
  const change = async () => {
    await start.click();
    await full.getByLabel('效果').click();
    await full.getByLabel('模糊').press('ArrowRight');
    await expect(full.getByLabel('模糊')).toHaveValue('1');
  };
  await change();
  await full.getByLabel('下一张').click();
  await expect(full.getByText('晨雾')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(full.getByText('暮色')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(full).toHaveCount(0);
  await expect(settings.getByRole('button', { name: '当前分类' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await scroll()).toEqual(original);
  await change();
  await full.getByText('设为壁纸').click();
  await expect(full).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-tile-id=a]')).toBeVisible();
  const stored = await page.evaluate(() => JSON.parse(localStorage['lifetab:settings']).state);
  expect(stored).toMatchObject({
    wallpaper: { type: 'gradient', value: 'dusk' },
    wallpaperDaily: false,
    wallpaperBlur: 1,
  });
  expect(errors).toEqual([]);
});

test('小窗口分组子菜单可用键盘操作，移动后从桌面撤销', async ({ page, errors }) => {
  await ready(page);
  await page.setViewportSize({ width: 680, height: 380 });
  const tile = page.locator('[data-page=active] [data-tile-id=a]');
  await tile.click({ button: 'right' });
  const move = page.getByRole('menuitem', { name: '移动到分组' });
  await move.focus();
  await page.keyboard.press('ArrowRight');
  const target = page.getByRole('menuitem', { name: '工作' });
  await expect(target).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(move).toBeFocused();
  await move.click();
  await expect(target).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(tile).toHaveCount(0);
  await page.mouse.click(660, 30, { button: 'right' });
  await page.getByRole('menuitem', { name: /撤销桌面改动/ }).click();
  await expect(tile).toBeVisible();
  expect(errors).toEqual([]);
});

test('离线预览风景图会提示错误，可以继续切换到离线壁纸', async ({ page, errors }) => {
  await ready(page);
  await page.keyboard.press('Alt+Comma');
  await page.getByText('壁纸', { exact: true }).click();
  await page.getByRole('button', { name: '预览云海群山' }).click();
  const preview = page.getByRole('dialog', { name: '全屏预览' });
  await expect(preview.getByText('图片加载失败')).toBeVisible();
  const apply = preview.getByRole('button', { name: '设为壁纸' });
  await expect(apply).toBeDisabled();
  await preview.getByLabel('上一张').click();
  await preview.getByLabel('上一张').click();
  await expect(preview.getByText('飘雪')).toBeVisible();
  await expect(apply).toBeEnabled();
  expect(errors).toEqual([]);
});
