import { test as base, expect, type Page } from '@playwright/test';

const site = (id: string, name: string) => ({
  id,
  type: 'site',
  name,
  url: `https://${id}.example.com/`,
  icon: { mode: 'text', text: name.slice(0, 1), bg: '#5b8cff' },
});

/** 固定的种子布局：两个分组，没有联网组件，测试结果可复现 */
export const SEED = {
  version: 1,
  state: {
    groups: [
      {
        id: 'g1',
        name: '主页',
        icon: 'House',
        items: [site('a', 'Alpha'), site('b', 'Bravo'), site('c', 'Charlie'), site('d', 'Delta')],
      },
      { id: 'g2', name: '工作', icon: 'Briefcase', items: [site('e', 'Echo')] },
    ],
  },
};

export const test = base.extend<{ errors: string[] }>({
  errors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await use(errors);
  },
  page: async ({ page }, use) => {
    // 断网：只允许访问本地预览服务器
    await page.route(/^(?!http:\/\/localhost)/, (route) => route.abort());
    // 只在首次加载时写入种子数据，刷新后保留测试中的修改
    await page.addInitScript((seed) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.clear();
      localStorage.setItem('lifetab:desktop', JSON.stringify(seed));
      // 引导单独测试，其余用例跳过
      localStorage.setItem('lifetab:onboarded', '1');
      localStorage.setItem(
        'lifetab:settings',
        JSON.stringify({ version: 1, state: { clockShow: false, suggest: false } }),
      );
    }, SEED);
    await use(page);
  },
});

/** 当前分组里可见的图标 id，按显示顺序 */
export async function tileIds(page: Page): Promise<string[]> {
  return page
    .locator('[aria-hidden="false"] [data-tile-id], [data-tile-id]:visible')
    .evaluateAll((els) => [
      ...new Set(
        els
          .filter((e) => (e as HTMLElement).offsetParent !== null)
          .map((e) => e.getAttribute('data-tile-id')!),
      ),
    ]);
}

export async function ready(page: Page) {
  await page.goto('/');
  await expect(page.locator('[data-tile-id="a"]')).toBeVisible();
  // 种子设置是旧版本，启动后会升级并延迟写回。等它写完，测试直接改存储才不会被盖掉
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage['lifetab:settings']).version))
    .toBeGreaterThan(1);
}

/** 改回自动排列：拖动时其他图标依次让位 */
export async function autoLayout(page: Page) {
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    for (const group of desk.state.groups) group.free = false;
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
  });
  await page.reload();
  await expect(page.locator('[data-tile-id="a"]')).toBeVisible();
}

export { expect };
