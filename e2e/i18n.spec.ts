import { expect, test } from '@playwright/test';

test.describe('English browser, first run', () => {
  test.use({ locale: 'en-US', timezoneId: 'America/New_York' });

  test.beforeEach(async ({ page }) => {
    await page.route(/^(?!http:\/\/localhost)/, (route) => route.abort());
  });

  test('gets an English UI, an English default layout and no lunar library', async ({ page }) => {
    const scripts: string[] = [];
    page.on('request', (r) => scripts.push(r.url()));
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByPlaceholder('Search Google or type a URL')).toBeVisible();
    // 英文默认布局：Reddit 在，微博不在
    await expect(page.locator('a[title="Reddit"]').first()).toBeVisible();
    await expect(page.locator('a[title="微博"]')).toHaveCount(0);
    await expect(page.getByText('To-do', { exact: true }).first()).toBeVisible();

    await page.waitForTimeout(1500); // 空闲预加载跑完
    expect(scripts.some((u) => /lunar-javascript/.test(u))).toBe(false);
    expect(errors).toEqual([]);
  });

  test('switches to Chinese in settings, and back', async ({ page }) => {
    await page.goto('/');
    await page.mouse.click(1200, 800);
    await page.keyboard.press('Alt+Comma');
    const dialog = page.getByRole('dialog', { name: 'Settings' });
    await dialog.getByText('General', { exact: true }).click();
    await dialog
      .getByRole('radio', { name: '中文' })
      .or(dialog.getByText('中文', { exact: true }))
      .click();

    // 设置弹窗保持打开、停在同一个页签，文案即时切换
    const zhDialog = page.getByRole('dialog', { name: '设置' });
    await expect(zhDialog).toBeVisible();
    await expect(zhDialog.getByRole('heading', { name: '通用' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await zhDialog.getByText('English', { exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  });
});
