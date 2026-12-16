import { expect, ready, test } from './fixtures';

test('enters standby from the desktop menu and leaves on a key press', async ({ page }) => {
  await ready(page);
  await page.mouse.click(1200, 820, { button: 'right' });
  await page.getByRole('menuitem', { name: '待机模式' }).click();
  const standby = page.getByRole('dialog', { name: '待机' });
  await expect(standby).toBeVisible();
  // 细微的鼠标抖动不退出
  await page.mouse.move(700, 450);
  await page.mouse.move(705, 452);
  await page.waitForTimeout(600);
  await expect(standby).toBeVisible();
  await page.keyboard.press('a');
  await expect(standby).toHaveCount(0);
  // 退出用的那次按键不应该落进搜索框
  await expect(page.locator('input:focus')).toHaveCount(0);
});

test('enters standby automatically after being idle', async ({ page }) => {
  // 在应用加载前写好设置（加载后再直接改 localStorage，会被应用尚未落盘的写入覆盖）
  await page.addInitScript(() => {
    const s = JSON.parse(localStorage.getItem('lifetab:settings') ?? '{"version":1,"state":{}}');
    s.state.standbyAuto = true;
    s.state.standbyMinutes = 1;
    localStorage.setItem('lifetab:settings', JSON.stringify(s));
  });
  await page.clock.install();
  await page.goto('/');
  await expect(page.locator('[data-tile-id="a"]')).toBeVisible();
  await page.clock.runFor(30_000);
  await expect(page.getByRole('dialog', { name: '待机' })).toHaveCount(0);
  await page.clock.runFor(40_000);
  await expect(page.getByRole('dialog', { name: '待机' })).toBeVisible();
});
