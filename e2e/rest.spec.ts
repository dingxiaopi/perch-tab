/** 白噪音、数独，以及新组件的备份恢复和跨标签页 */
import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, ready, test } from './fixtures';

async function place(page: Page, kinds: string[], state: object = {}) {
  await ready(page);
  await page.evaluate(
    ([kinds, state]) => {
      const desk = JSON.parse(localStorage['lifetab:desktop']);
      desk.state.groups[0].items = kinds.map((kind) => ({
        id: kind,
        type: 'widget',
        kind,
        size: '4x2',
      }));
      localStorage['lifetab:desktop'] = JSON.stringify(desk);
      localStorage['lifetab:data'] = JSON.stringify({ version: 1, state });
    },
    [kinds, state] as const,
  );
  await page.reload();
}
async function openCard(page: Page, kind: string) {
  await page.locator(`[data-tile-id="${kind}"] .wskin`).press('Enter');
  await expect(page.getByRole('dialog').locator('[data-autofocus]')).toBeFocused();
}
const stored = (page: Page, kind: string) =>
  page.evaluate((kind) => JSON.parse(localStorage['lifetab:data']).state.widgetData?.[kind], kind);

/** 在输出前接一个分析器，测量真正送往扬声器的音量 */
async function listen(page: Page) {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (...args: unknown[]) => AudioNode;
    const taps: AnalyserNode[] = [];
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (args[0] instanceof AudioDestinationNode) {
        const tap = new AnalyserNode(this.context, { fftSize: 8192 });
        connect.call(this, tap);
        taps.push(tap);
      }
      return connect.apply(this, args);
    } as typeof AudioNode.prototype.connect;
    Object.assign(window, {
      loudness: () =>
        taps
          .filter((x) => x.context.state === 'running')
          .reduce((sum, tap) => {
            const v = new Float32Array(tap.fftSize);
            tap.getFloatTimeDomainData(v);
            return sum + Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length);
          }, 0),
    });
  });
}
const loudness = (page: Page) =>
  page.evaluate(() => (window as unknown as { loudness: () => number }).loudness());

test('白噪音：点选即播放，音量和停止真实生效，刷新后记住选择但不自动出声', async ({
  page,
  errors,
}) => {
  await listen(page);
  await place(page, ['ambient']);
  const tile = page.locator('[data-tile-id="ambient"]');
  await tile.getByRole('button', { name: '雨声' }).click();
  await expect(tile.getByRole('button', { name: '停止' })).toBeVisible();
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.01);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await openCard(page, 'ambient');
  const d = page.getByRole('dialog');
  await d.getByRole('button', { name: '篝火' }).click();
  await expect
    .poll(async () => (await stored(page, 'ambient')).shared.active)
    .toEqual(['rain', 'fire']);
  await d.getByRole('slider', { name: '总音量' }).fill('0');
  await expect.poll(() => loudness(page)).toBeLessThan(0.001);
  await d.getByRole('slider', { name: '总音量' }).fill('80');
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.01);
  await d.getByRole('button', { name: '15 分钟' }).click();
  await expect(d).toContainText(/1[45]:\d\d 后停止/);
  await page.keyboard.press('Escape');
  await expect(d).toHaveCount(0);
  await openCard(page, 'ambient');
  await expect(d.getByRole('button', { name: '15 分钟' })).toHaveAttribute('aria-pressed', 'true');
  await expect(d).toContainText(/1[45]:\d\d 后停止/);
  await d.getByRole('button', { name: '停止', exact: true }).click();
  await expect(d).not.toContainText('后停止');
  await expect.poll(() => loudness(page)).toBeLessThan(0.001);

  await page.reload();
  await expect(tile.getByRole('button', { name: '篝火' })).toHaveAttribute('aria-pressed', 'true');
  await expect(tile.getByRole('button', { name: '播放' })).toBeVisible();
  expect(await loudness(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('白噪音：随番茄钟播放和停止，另一个标签页播放时让出', async ({ page, context, errors }) => {
  await listen(page);
  await place(page, ['ambient', 'pomodoro'], {
    widgetData: {
      ambient: { shared: { active: ['wind'], volumes: {}, master: 70, follow: true } },
    },
  });
  const tile = page.locator('[data-tile-id="ambient"]');
  const pomo = page.locator('[data-tile-id="pomodoro"]');
  const stop = tile.getByRole('button', { name: '停止' });
  const start = tile.getByRole('button', { name: '播放' });
  await expect(start).toBeVisible();
  await pomo.getByRole('button', { name: '开始' }).click();
  await expect(stop).toBeVisible();
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.005);
  await pomo.getByRole('button', { name: '暂停' }).click();
  await expect(start).toBeVisible();
  await pomo.getByRole('button', { name: '继续' }).click();
  await expect(stop).toBeVisible();

  const other = await context.newPage();
  await other.goto('/');
  const otherTile = other.locator('[data-tile-id="ambient"]');
  await otherTile.getByRole('button', { name: '播放' }).click();
  await expect(otherTile.getByRole('button', { name: '停止' })).toBeVisible();
  await expect(start).toBeVisible();
  expect(errors).toEqual([]);
});

test('白噪音：定时到点后停止', async ({ page, errors }) => {
  await page.clock.install();
  await place(page, ['ambient']);
  await openCard(page, 'ambient');
  const d = page.getByRole('dialog');
  // 没在播放时选定时，会直接开始
  await d.getByRole('button', { name: '15 分钟' }).click();
  await expect(d.getByRole('button', { name: '停止', exact: true })).toBeVisible();
  await page.clock.runFor('14:50');
  await expect(d.getByRole('button', { name: '停止', exact: true })).toBeVisible();
  await page.clock.runFor('00:15');
  await expect(d.getByRole('button', { name: '播放', exact: true })).toBeVisible();
  await expect(d.getByRole('button', { name: '不限' })).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('数独：填数、候选数、撤销、提示和完成', async ({ page, errors }) => {
  const solution =
    '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
  const puzzle = '5300' + solution.slice(4, 77) + '0179';
  const cells = Array.from(puzzle, Number);
  await place(page, ['sudoku'], {
    widgetData: {
      sudoku: {
        shared: { level: 'easy', puzzle, solution, cells, notes: [], seconds: 61, hints: 0 },
      },
    },
  });
  await expect(page.locator('[data-tile-id="sudoku"]')).toContainText('已填 0%');
  await openCard(page, 'sudoku');
  const d = page.getByRole('dialog');
  const board = d.locator('[data-game="sudoku"]');
  const cell = (i: number) => board.locator(`[data-cell="${i}"]`);
  await expect(cell(2)).toBeFocused();
  await page.keyboard.press('n');
  await page.keyboard.press('4');
  await page.keyboard.press('5');
  await expect(cell(2)).toHaveText('45');
  await page.keyboard.press('n');
  await page.keyboard.press('5');
  await expect(cell(2)).toHaveAccessibleName(/有重复/);
  await page.keyboard.press('u');
  await expect(cell(2)).toHaveText('45');
  await d.getByRole('button', { name: /^填 4/ }).click();
  await expect(cell(2)).toHaveAccessibleName('第 1 行第 3 列，已填 4');
  // 题目给出的数字不能改
  await cell(0).click();
  await page.keyboard.press('9');
  await expect(cell(0)).toHaveText('5');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('6');
  await expect(board).toHaveAttribute('data-won', 'false');
  await page.keyboard.press('Escape');
  await page.reload();
  await openCard(page, 'sudoku');
  await expect(cell(3)).toHaveText('6');
  await cell(77).click();
  await d.getByRole('button', { name: '提示' }).click();
  await expect(board).toHaveAttribute('data-won', 'true');
  await expect(d.getByRole('status')).toContainText('用了 1 次提示');
  await expect
    .poll(async () => (await stored(page, 'sudoku')).shared)
    .toMatchObject({
      wins: 1,
      best: {},
    });

  await d.getByRole('button', { name: '每日一题' }).click();
  await expect(board).toHaveAttribute('data-won', 'false');
  await expect(cell(80)).toBeVisible();
  const first = (await board.textContent())!;
  await d.getByRole('button', { name: '困难' }).click();
  await expect.poll(() => board.textContent()).not.toBe(first);
  await d.getByRole('button', { name: '每日一题' }).click();
  await expect.poll(() => board.textContent()).toBe(first);
  await page.setViewportSize({ width: 390, height: 790 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(d.getByRole('button', { name: '提示' })).toBeInViewport();
  expect(errors).toEqual([]);
});

test('游戏和白噪音没放到桌面也能从搜索打开', async ({ page, errors }) => {
  await ready(page);
  for (const [query, name] of [
    ['扫雷', '扫雷'],
    ['sudoku', '数独'],
    ['白噪音', '白噪音'],
  ] as const) {
    await page.keyboard.press('/');
    await page.keyboard.type(query);
    await expect(page.getByRole('option').or(page.locator('[data-idx="0"]')).first()).toContainText(
      name,
    );
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('今日视图可以直接打卡，与桌面卡片一致', async ({ page, errors }) => {
  await place(page, ['habit'], {
    widgetData: {
      habit: {
        cards: {
          habit: { items: [{ id: 'a', name: '阅读', days: [] }] },
          // 已删除卡片留下的数据不应出现
          gone: { items: [{ id: 'b', name: '旧习惯', days: [] }] },
        },
      },
    },
  });
  await page.getByRole('button', { name: '今日', exact: true }).click();
  const section = page.getByRole('dialog').getByRole('region', { name: '习惯打卡' });
  await expect(section.getByRole('button')).toHaveCount(1);
  await section.getByRole('button', { name: '完成「阅读」' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-tile-id="habit"]')).toContainText('今天全部完成');
  expect(errors).toEqual([]);
});

test('新组件的数据随备份导出和恢复，并在标签页之间更新', async ({ page, context, errors }) => {
  const habit = { items: [{ id: 'a', name: '阅读', days: ['2026-12-01'] }] };
  await place(page, ['habit', 'game2048'], {
    widgetData: { habit: { cards: { habit } }, future: { cards: { x: { keep: 1 } } } },
  });
  const other = await context.newPage();
  await other.goto('/');
  const tile = (p: Page) => p.locator('[data-tile-id="habit"]');
  await expect(tile(other)).toContainText('阅读');
  await tile(page).getByRole('button', { name: '完成「阅读」' }).click();
  await expect(tile(other)).toContainText('今天全部完成');
  // 另一个标签页接着改，不会把刚才的内容覆盖掉
  await tile(other).getByRole('button', { name: '完成「阅读」' }).click();
  await expect(tile(page)).toContainText('0/1');
  await other.close();

  await page.keyboard.press('Alt+Comma');
  const d = page.getByRole('dialog');
  await d.getByRole('button', { name: '数据', exact: true }).click();
  const download = page.waitForEvent('download');
  await d.getByRole('button', { name: /导出/ }).first().click();
  const file = await (await download).path();
  expect(await readFile(file, 'utf8')).toContain('2026-12-01');
  await page.evaluate(() => {
    const data = JSON.parse(localStorage['lifetab:data']);
    data.state.widgetData = {};
    localStorage['lifetab:data'] = JSON.stringify(data);
  });
  await page.reload();
  await expect(tile(page)).toContainText('添加第一个习惯');
  await page.keyboard.press('Alt+Comma');
  await d.getByRole('button', { name: '数据', exact: true }).click();
  await page.locator('input[type=file][accept="application/json"]').setInputFiles(file);
  await expect(tile(page)).toContainText('阅读', { timeout: 10_000 });
  expect((await stored(page, 'future')).cards.x).toEqual({ keep: 1 });
  expect(errors).toEqual([]);
});

test('动画引擎晚于搜索面板就绪时，关掉打开的组件不会残留透明弹窗', async ({ page, errors }) => {
  let release = () => {};
  await page.route(/motionFeatures/, async (route) => {
    await new Promise<void>((resolve) => (release = resolve));
    await route.continue();
  });
  for (const name of ['扫雷', '数独', '白噪音']) {
    const requested = page.waitForRequest(/motionFeatures/);
    await ready(page);
    await requested;
    await page.keyboard.press('/');
    await page.keyboard.type(name);
    await expect(page.locator('[data-idx="0"]')).toContainText(name);
    release();
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name }).waitFor();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
