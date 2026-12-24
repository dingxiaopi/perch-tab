import { expect, ready, test } from './fixtures';

test('保存的数据损坏时给出提示，可以从自动备份恢复', async ({ page, errors }) => {
  await page.addInitScript(() => {
    localStorage['lifetab:data'] ??= JSON.stringify({
      version: 1,
      state: { todos: [{ id: 'real', text: '真正的待办', done: false, createdAt: 1 }] },
    });
  });
  await ready(page);
  const settings = page.getByRole('dialog');
  // 自动备份在空闲时写入，列表只在打开这一页时读取
  await page.keyboard.press('Alt+Comma');
  await expect(async () => {
    await settings.getByRole('button', { name: '外观', exact: true }).click();
    await settings.getByRole('button', { name: '数据', exact: true }).click();
    await expect(settings.getByText('每日自动备份')).toBeVisible({ timeout: 500 });
  }).toPass();

  await page.evaluate(() => {
    localStorage['lifetab:data'] = localStorage['lifetab:data'].slice(0, 60);
  });
  await page.reload();
  const notice = page.getByRole('status').filter({ hasText: '有一部分数据读不出来' });
  await notice.getByRole('button', { name: '查看备份' }).click();
  await expect(settings.getByText('每日自动备份')).toBeInViewport();
  await settings.getByRole('button', { name: '恢复', exact: true }).click();
  await settings.getByRole('button', { name: '替换当前数据' }).click();
  await expect(async () => {
    const todos = await page.evaluate(() => JSON.parse(localStorage['lifetab:data']).state.todos);
    expect(todos).toEqual([expect.objectContaining({ id: 'real', text: '真正的待办' })]);
  }).toPass();
  await page.reload();
  await expect(page.locator('[data-tile-id="a"]')).toBeVisible();
  await expect(notice).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('重置设置可以撤销', async ({ page, errors }) => {
  await ready(page);
  const iconSize = () =>
    page.evaluate(() => JSON.parse(localStorage['lifetab:settings']).state.iconSize);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage['lifetab:settings']);
    s.state.iconSize = 84;
    localStorage['lifetab:settings'] = JSON.stringify(s);
  });
  await page.reload();
  await page.keyboard.press('Alt+Comma');
  const settings = page.getByRole('dialog');
  await settings.getByRole('button', { name: '数据', exact: true }).click();
  await settings.getByRole('button', { name: '重置', exact: true }).last().click();
  await expect.poll(iconSize).not.toBe(84);
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect.poll(iconSize).toBe(84);
  expect(errors).toEqual([]);
});
