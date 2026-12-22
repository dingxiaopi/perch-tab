import type { Page } from '@playwright/test';
import { expect, ready, test } from './fixtures';

async function place(page: Page, kinds: string[], widgetData: object = {}) {
  await ready(page);
  await page.evaluate(
    ([kinds, widgetData]) => {
      const desk = JSON.parse(localStorage['lifetab:desktop']);
      desk.state.groups[0].items = kinds.map((kind) => ({
        id: kind,
        type: 'widget',
        kind,
        size: '4x2',
      }));
      localStorage['lifetab:desktop'] = JSON.stringify(desk);
      localStorage['lifetab:data'] = JSON.stringify({ version: 1, state: { widgetData } });
    },
    [kinds, widgetData] as const,
  );
  await page.reload();
}
/** 打开详情，等面板加载完并自动获得焦点 */
async function openCard(page: Page, kind: string) {
  await page.locator(`[data-tile-id="${kind}"] .wskin`).press('Enter');
  await expect(page.getByRole('dialog').locator('[data-autofocus]')).toBeFocused();
}
const saved = (page: Page, kind: string) =>
  page.evaluate(
    (kind) => JSON.parse(localStorage['lifetab:data']).state.widgetData[kind]?.shared,
    kind,
  );

test('2048：键盘合并、刷新后继续、最高分显示在卡片上', async ({ page, errors }) => {
  const cells = Array(16).fill(0);
  cells[0] = cells[3] = 1024;
  await place(page, ['game2048'], { game2048: { shared: { cells, score: 100, best: 100 } } });
  await openCard(page, 'game2048');
  const dialog = page.getByRole('dialog');
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.getByText('达成 2048！')).toBeVisible();
  await dialog.getByRole('button', { name: '继续玩' }).click();
  await expect(dialog.getByText('达成 2048！')).toHaveCount(0);
  await page.keyboard.press('d');
  // 新数字随机出现，可能挡在最右边，所以只要求 2048 离开了最左列
  await expect
    .poll(async () => (await saved(page, 'game2048')).cells.indexOf(2048))
    .toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-tile-id="game2048"]')).toContainText('2148');
  await openCard(page, 'game2048');
  await expect(dialog.getByRole('img')).toHaveAccessibleName(/最大数字 2048/);
  // 撤销只退一步
  const start = (await saved(page, 'game2048')).cells;
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await saved(page, 'game2048')).cells).not.toEqual(start);
  await dialog.getByRole('button', { name: '撤销' }).click();
  await expect.poll(async () => (await saved(page, 'game2048')).cells).toEqual(start);
  await expect(dialog.getByRole('button', { name: '撤销' })).toBeDisabled();
  // 鼠标拖动也能走
  const before = (await saved(page, 'game2048')).cells;
  const box = (await dialog.getByRole('img').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 200, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await saved(page, 'game2048')).cells).not.toEqual(before);
  expect(errors).toEqual([]);
});

test('扫雷：插旗、踩雷、重开和获胜纪录', async ({ page, errors }) => {
  const mines = [71, 72, 73, 74, 75, 76, 77, 78, 79, 80];
  const shared = { level: 'easy', mines, open: [], flags: [], seconds: 12, best: {} };
  await place(page, ['minesweeper'], { minesweeper: { shared } });
  await expect(page.locator('[data-tile-id="minesweeper"]')).toContainText('点开继续');
  await openCard(page, 'minesweeper');
  const board = page.locator('[data-game="minesweeper"]');
  const cell = (i: number) => board.locator(`[data-cell="${i}"]`);
  await cell(80).click({ button: 'right' });
  await expect(cell(80)).toHaveAccessibleName(/已插旗/);
  await cell(80).click();
  await expect(board).toHaveAttribute('data-status', 'playing');
  await cell(79).click();
  await expect(board).toHaveAttribute('data-status', 'lost');
  await page.getByRole('button', { name: '新游戏' }).click();
  await expect(board).toHaveAttribute('data-status', 'ready');
  // 键盘：方向键移动，F 插旗，回车翻开
  await cell(0).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('f');
  await expect(cell(1)).toHaveAccessibleName(/已插旗/);
  await page.keyboard.press('f');
  await page.keyboard.press('Enter');
  await expect(board).not.toHaveAttribute('data-status', /ready|lost/);
  await expect.poll(async () => (await saved(page, 'minesweeper')).mines).toHaveLength(10);

  expect(errors).toEqual([]);
});

test('扫雷：获胜记录最佳用时，窄屏困难棋盘不撑破页面', async ({ page, errors }) => {
  const mines = [71, 72, 73, 74, 75, 76, 77, 78, 79, 80];
  const shared = { level: 'easy', mines, open: [], flags: [], seconds: 12, best: {} };
  await place(page, ['minesweeper'], { minesweeper: { shared } });
  await openCard(page, 'minesweeper');
  const board = page.locator('[data-game="minesweeper"]');
  await board.locator('[data-cell="0"]').click();
  await expect(board).toHaveAttribute('data-status', 'won');
  await expect(page.getByRole('status')).toContainText('全部找到了');
  await expect
    .poll(async () => (await saved(page, 'minesweeper')).best.easy)
    .toBeGreaterThanOrEqual(12);
  await page.setViewportSize({ width: 390, height: 790 });
  await page.getByRole('dialog').getByText('困难', { exact: true }).click();
  await expect(board.locator('[data-cell]')).toHaveCount(252);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});

test('贪吃蛇：开始、暂停、失焦自动暂停、撞墙结束后重开', async ({ page, errors }) => {
  await place(page, ['snake'], { snake: { shared: { best: 3, speed: 'fast' } } });
  await expect(page.locator('[data-tile-id="snake"]')).toContainText('最高分 3');
  await openCard(page, 'snake');
  const board = page.locator('[data-game="snake"]');
  await expect(board).toHaveAttribute('data-phase', 'ready');
  await page.keyboard.press('ArrowUp');
  await expect(board).toHaveAttribute('data-phase', 'playing');
  await page.keyboard.press('Space');
  await expect(board).toHaveAttribute('data-phase', 'paused');
  await page.keyboard.press('Space');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(board).toHaveAttribute('data-phase', 'paused');
  await page.keyboard.press('Space');
  await expect(board).toHaveAttribute('data-phase', 'over', { timeout: 8000 });
  await page.getByRole('button', { name: '再来一局' }).click();
  await expect(board).toHaveAttribute('data-phase', 'playing');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await saved(page, 'snake')).best).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test('习惯打卡：添加、打卡、补卡、删除可撤销，每张卡片独立', async ({ page, errors }) => {
  await place(page, ['habit']);
  const tile = page.locator('[data-tile-id="habit"]');
  await expect(tile).toContainText('添加第一个习惯');
  await openCard(page, 'habit');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '阅读 20 分钟' }).click();
  const draft = dialog.getByRole('textbox').first();
  await expect(draft).toBeFocused();
  await expect(draft).toHaveValue('阅读 20 分钟');
  await draft.fill('阅读');
  await page.keyboard.press('Enter');
  await expect(dialog.locator('li')).toHaveCount(1);
  const rename = dialog.locator('li').getByRole('textbox');
  await rename.fill('新名字');
  await rename.press('Escape');
  await expect(rename).toHaveValue('阅读');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  // 直接在卡片上打卡，不会打开详情
  await tile.getByRole('button', { name: '完成「阅读」' }).click();
  await expect(tile).toContainText('今天全部完成');
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(tile).toContainText('今天全部完成');

  await openCard(page, 'habit');
  await dialog
    .locator('li')
    .getByRole('button', { name: /，阅读$/ })
    .nth(33)
    .click();
  await expect(dialog).toContainText('连续 2 天');
  await dialog.getByRole('button', { name: '删除「阅读」' }).click();
  await expect(dialog.locator('li')).toHaveCount(0);
  await page.getByRole('button', { name: '撤销' }).click();
  await expect(dialog).toContainText('连续 2 天');
  expect(errors).toEqual([]);
});

test.describe('触屏', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 790 } });

  test('扫雷长按插旗、轻点翻开', async ({ page, errors }) => {
    const mines = [71, 72, 73, 74, 75, 76, 77, 78, 79, 80];
    const shared = { level: 'easy', mines, open: [], flags: [], seconds: 0, best: {} };
    await place(page, ['minesweeper'], { minesweeper: { shared } });
    await openCard(page, 'minesweeper');
    const cell = page.locator('[data-cell="72"]');
    await cell.scrollIntoViewIfNeeded();
    const box = (await cell.boundingBox())!;
    const touchPoints = [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }];
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    await expect(cell).toHaveAccessibleName(/已插旗/);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    // 松手后仍是插旗状态，没有被补发的点击或菜单事件取消
    await page.locator('[data-cell="71"]').tap();
    await expect(page.locator('[data-game="minesweeper"]')).toHaveAttribute('data-status', 'lost');
    await expect(cell).toHaveAccessibleName(/已插旗/);
    expect(errors).toEqual([]);
  });
});

test('三款棋盘游戏只在有进度时确认重开，Esc 取消后可以继续', async ({ page, errors }) => {
  await place(page, ['sudoku', 'minesweeper', 'game2048'], {
    game2048: { shared: { cells: [4, 2, 2, ...Array(13).fill(0)], score: 4, best: 8 } },
  });
  const dialog = page.getByRole('dialog');
  const action = (name: string) => dialog.getByRole('button', { name, exact: true });
  for (const kind of ['sudoku', 'minesweeper', 'game2048']) {
    await openCard(page, kind);
    if (kind === 'sudoku') {
      await page.keyboard.press('n');
      await page.keyboard.press('4');
      await expect.poll(async () => (await saved(page, kind))?.notes.some(Boolean)).toBe(true);
      const before = (await saved(page, kind)).puzzle;
      await action('简单').click();
      expect((await saved(page, kind)).puzzle).toBe(before);
      await expect(dialog.getByRole('alert')).toHaveCount(0);
    }
    if (kind === 'minesweeper') {
      await page.keyboard.press('f');
      await expect.poll(async () => (await saved(page, kind))?.flags).toEqual([0]);
    }
    const before = await saved(page, kind);
    const restart = action(kind === 'sudoku' ? '困难' : '新游戏');
    await restart.click();
    await expect(action('取消')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(restart).toBeVisible();
    await expect(dialog.locator('[data-autofocus]')).toBeFocused();
    expect(await saved(page, kind)).toEqual(before);
    await restart.click();
    await action('重新开始').click();
    if (kind === 'sudoku') {
      await expect(action('困难')).toHaveAttribute('aria-pressed', 'true');
      await expect(action('候选数')).toHaveAttribute('aria-pressed', 'false');
    } else if (kind === 'minesweeper') {
      await expect(dialog.locator('[data-cell="0"]')).toHaveAccessibleName(/未翻开/);
      await expect.poll(async () => (await saved(page, kind))?.flags).toEqual([]);
    } else await expect.poll(() => saved(page, kind)).toMatchObject({ score: 0, best: 8 });
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('小窗口可完整看到扫雷初级棋盘和 2048 工具栏', async ({ page, errors }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await place(page, ['minesweeper', 'game2048']);
  const d = page.getByRole('dialog');
  for (const kind of ['minesweeper', 'game2048']) {
    await openCard(page, kind);
    await expect(d.getByRole('button', { name: '新游戏' })).toBeInViewport({ ratio: 1 });
    await expect(d.locator('[data-game]')).toBeInViewport({ ratio: 0.99 });
    if (kind === 'minesweeper')
      await expect(d.locator('[data-cell="80"]')).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press('Escape');
    await expect(d).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
