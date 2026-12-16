import { expect, test } from '@playwright/test';

test.use({ locale: 'zh-CN' });

test('first run shows the tour once, and it can be replayed', async ({ page }) => {
  await page.route(/^(?!http:\/\/localhost)/, (route) => route.abort());
  await page.goto('/');
  const tour = page.getByRole('dialog', { name: /欢迎使用栖点/ });
  await expect(tour).toBeVisible();
  for (const title of ['点一下，看更多', '随手整理', '键盘也很好用']) {
    await page.getByRole('button', { name: '下一步' }).click();
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
  }
  await page.getByRole('button', { name: '开始使用' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.reload();
  await page.waitForTimeout(1800);
  await expect(page.getByRole('dialog', { name: /欢迎使用栖点/ })).toHaveCount(0);

  await page.mouse.click(1200, 800);
  await page.keyboard.press('Alt+Comma');
  await page.getByRole('dialog').getByText('关于', { exact: true }).click();
  await page.getByRole('button', { name: '查看', exact: true }).click();
  await expect(page.getByRole('dialog', { name: /欢迎使用栖点/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: /欢迎使用栖点/ })).toHaveCount(0);
});
