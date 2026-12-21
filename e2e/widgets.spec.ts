import { expect, test } from './fixtures';

const w = (id: string, kind: string, size = '2x2') => ({ id, type: 'widget', kind, size });

/** 换成一个全是组件的分组 */
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(
    (items) => {
      localStorage.setItem(
        'lifetab:desktop',
        JSON.stringify({
          version: 1,
          state: { groups: [{ id: 'g', name: 'W', icon: 'House', items }] },
        }),
      );
    },
    [
      w('cal', 'calendar'),
      w('wea', 'weather'),
      w('todo', 'todo'),
      w('fx', 'fx'),
      w('off', 'offwork'),
      w('world', 'worldclock'),
      w('hol', 'holiday'),
      w('alm', 'almanac'),
    ],
  );
  await page.reload();
  await expect(page.locator('[data-tile-id="cal"]')).toBeVisible();
});

test('a single click opens the calendar', async ({ page }) => {
  await page.locator('[data-tile-id="cal"] [data-tile-box]').click();
  await expect(page.getByRole('dialog', { name: '日历' })).toBeVisible();
});

test('a single click opens the weather detail', async ({ page }) => {
  await page.locator('[data-tile-id="wea"] [data-tile-box]').click({ position: { x: 100, y: 60 } });
  const dialog = page.getByRole('dialog', { name: '天气' });
  await expect(dialog).toBeVisible();
  // 测试环境断网：详情页给出重试，而不是空白
  await expect(dialog.getByRole('button', { name: '重试' })).toBeVisible();
});

test('typing in a widget does not open it', async ({ page }) => {
  await page.locator('[data-tile-id="todo"] input').click();
  await page.keyboard.type('买牛奶');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[data-tile-id="todo"]')).toContainText('买牛奶');
});

test('the to-do detail edits the same list', async ({ page }) => {
  await page.locator('[data-tile-id="todo"] [data-tile-box]').click({ position: { x: 60, y: 14 } });
  const dialog = page.getByRole('dialog', { name: '待办' });
  await expect(dialog).toBeVisible();
  await dialog.getByPlaceholder('添加待办，回车确认').fill('写周报');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-tile-id="todo"]')).toContainText('写周报');
});

test('dragging a widget does not open it', async ({ page }) => {
  const box = (await page.locator('[data-tile-id="cal"]').boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 60, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('keyboard: Enter on a focused widget opens it', async ({ page }) => {
  await page.locator('[data-tile-id="cal"] [role="button"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: '日历' })).toBeVisible();
});

test('new widgets render and open their panels', async ({ page, errors }) => {
  await expect(page.locator('[data-tile-id="hol"]')).toContainText(/假期|放假/);
  await expect(page.locator('[data-tile-id="alm"]')).toContainText('宜');
  await expect(page.locator('[data-tile-id="off"]')).toContainText(/下班|休息日/);
  await expect(page.locator('[data-tile-id="world"]')).toContainText('纽约');

  await page.locator('[data-tile-id="off"] [data-tile-box]').click();
  const panel = page.getByRole('dialog', { name: '下班倒计时' });
  await panel.getByLabel('下班时间').fill('20:30');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-tile-id="off"]')).toContainText('20:30');

  await page.locator('[data-tile-id="world"] [data-tile-box]').click();
  const world = page.getByRole('dialog', { name: '世界时钟' });
  await world.getByPlaceholder('搜索城市').fill('悉尼');
  await world.getByRole('button', { name: /悉尼/ }).click();
  // 加到列表末尾；上移到第一位后组件上就能看到
  const mine = world.locator('ul').first();
  await expect(mine).toContainText('悉尼');
  await mine.locator('li').last().getByRole('button', { name: '上移' }).click();
  await mine.locator('li').nth(2).getByRole('button', { name: '上移' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-tile-id="world"]')).toContainText('悉尼');
  expect(errors).toEqual([]);
});

test('重要待办排在前面，撤销清理时保留新增待办', async ({ page, errors }) => {
  await page.locator('[data-tile-id="todo"] .wskin').press('Enter');
  const dialog = page.getByRole('dialog', { name: '待办' });
  const input = dialog.getByPlaceholder('添加待办，回车确认');
  await input.fill('先做这件事');
  await input.press('Enter');
  await dialog.getByLabel('标为重要').first().click();
  await dialog.getByRole('button', { name: '清除已完成' }).click();
  await input.fill('新的任务');
  await input.press('Enter');
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect(dialog.getByRole('listitem').first().locator('input')).toHaveValue('先做这件事');
  await expect(dialog.getByRole('listitem').nth(1).locator('input')).toHaveValue('新的任务');
  await expect(dialog.getByText('已完成 1 项')).toBeVisible();
  expect(errors).toEqual([]);
});

test('日历新增、待办改期、刷新后勾选同步到日历标记', async ({ page, errors }) => {
  const cal = page.locator('[data-tile-id="cal"] [data-tile-box]');
  const dialog = page.getByRole('dialog');
  await cal.click();
  const date = dialog.locator('[data-date][aria-pressed=true]');
  const month = (await date.getAttribute('data-date'))!.slice(0, 7);
  const day = (n: number) => dialog.locator(`[data-date="${month}-${n}"]`);
  await day(11).click();
  await dialog.getByLabel('添加当天待办').fill('确认设计稿');
  await page.keyboard.press('Enter');
  await expect(day(11).locator('[data-pending]')).toBeVisible();
  await dialog.getByText('确认设计稿').click();
  const schedule = dialog
    .getByRole('listitem')
    .filter({ has: page.locator('input[value="确认设计稿"]') })
    .getByLabel('安排日期');
  await dialog.getByRole('button', { name: '标为重要', exact: true }).first().click();
  await dialog.getByRole('button', { name: '重要', exact: true }).click();
  await expect(schedule).toBeVisible();
  await dialog.getByRole('button', { name: '全部', exact: true }).click();
  await schedule.click();
  await dialog.getByRole('button', { name: '12', exact: true }).click();
  await dialog.getByRole('button', { name: '保存', exact: true }).click();
  await expect(schedule).toHaveAttribute('title', month + '-12');
  await page.reload();
  await cal.click();
  await expect(day(11).locator('[data-pending]')).toHaveCount(0);
  await expect(day(12).locator('[data-pending]')).toBeVisible();
  await day(12).click();
  await dialog.getByRole('button', { name: '完成', exact: true }).click();
  await expect(day(12).locator('[data-pending]')).toHaveCount(0);
  await expect(dialog.getByText('1 / 1')).toBeVisible();
  await dialog.getByText('确认设计稿').click();
  await schedule.click();
  await dialog.getByRole('button', { name: '移除日期' }).click();
  await expect(schedule).toHaveAttribute('title', '安排日期');
  expect(errors).toEqual([]);
});

test('单张组件外观独立保存，支持恢复全局样式', async ({ page, errors }) => {
  const dialog = page.getByRole('dialog');
  const tile = page.locator('[data-tile-id="todo"]');
  await page.evaluate(() => {
    const desktop = JSON.parse(localStorage.getItem('lifetab:desktop')!);
    desktop.state.groups[0].items.push({ id: 'todo2', type: 'widget', kind: 'todo', size: '2x2' });
    localStorage.setItem('lifetab:desktop', JSON.stringify(desktop));
  });
  await page.reload();
  const other = page.locator('[data-tile-id="todo2"] .wskin');
  const original = await other.getAttribute('data-wstyle');
  const edit = async () => {
    await tile.click({ button: 'right' });
    await page.getByText('自定义组件', { exact: true }).click();
  };
  await edit();
  await dialog.getByLabel('组件名称').fill('工作清单');
  await dialog.getByRole('button', { name: '深色' }).click();
  await dialog.getByRole('slider', { name: '组件圆角' }).press('End');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(tile.locator('.wskin')).toHaveAttribute('data-wstyle', 'dark');
  await page.reload();
  await expect(tile.locator('.wskin')).toHaveAttribute('aria-label', '工作清单');
  await expect(tile.locator('.wcard')).toHaveCSS('border-radius', '36px');
  await expect(other).toHaveAttribute('data-wstyle', original!);
  await edit();
  await dialog.getByRole('button', { name: '恢复默认' }).click();
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(tile.locator('.wskin')).toHaveAttribute('data-wstyle', original!);
  expect(errors).toEqual([]);
});
