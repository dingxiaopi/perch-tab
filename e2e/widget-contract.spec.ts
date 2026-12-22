/** 对全部组件生效的界面检查，新组件登记后自动纳入。规则见 docs/WIDGETS.md */
import { createServer } from 'vite';
import type { WidgetDef } from '../src/widgets/define';
import { expect, ready, test } from './fixtures';

type Meta = Pick<WidgetDef, 'kind' | 'name' | 'sizes' | 'skins' | 'surfaces' | 'extensionOnly'> & {
  opens: boolean;
};
let widgets: Meta[];

test.beforeAll(async () => {
  // 登记表用到构建期变量，交给 Vite 加载，保证和实际代码一致
  const vite = await createServer({
    server: { middlewareMode: true, watch: null, ws: false },
    appType: 'custom',
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { WIDGET_LIST } = (await vite.ssrLoadModule('/src/widgets/registry.tsx')) as {
      WIDGET_LIST: WidgetDef[];
    };
    widgets = WIDGET_LIST.map((d) => ({
      kind: d.kind,
      name: d.name,
      sizes: d.sizes,
      skins: d.skins,
      surfaces: d.surfaces,
      extensionOnly: d.extensionOnly,
      opens: !!(d.panel || d.detail),
    }));
  } finally {
    await vite.close();
  }
});

for (const style of ['glass', 'light', 'dark'])
  test(`every widget fits every size (${style})`, async ({ page, errors }) => {
    test.slow();
    await ready(page);
    const items = widgets.flatMap((w) =>
      w.sizes.map((size) => ({ id: `${w.kind}-${size}`, type: 'widget', kind: w.kind, size })),
    );
    await page.evaluate(
      ([items, style]) => {
        const desk = JSON.parse(localStorage['lifetab:desktop']);
        desk.state.groups[0].items = items;
        localStorage['lifetab:desktop'] = JSON.stringify(desk);
        const settings = JSON.parse(localStorage['lifetab:settings']);
        settings.state.widgetStyle = style;
        localStorage['lifetab:settings'] = JSON.stringify(settings);
      },
      [items, style] as const,
    );
    await page.reload();
    for (const { id } of items) {
      const tile = page.locator(`[data-tile-id="${id}"]`);
      const card = tile.locator('.wskin');
      await card.scrollIntoViewIfNeeded();
      await expect(card.locator('> *').first()).toBeVisible();
      await expect(tile.getByRole('alert')).toHaveCount(0);
      // 卡片外壳不能比格子大，内容也不能把外壳撑出滚动区域
      const overflow = await card.evaluate((el) => {
        const shell = el.firstElementChild as HTMLElement;
        const a = el.getBoundingClientRect();
        const b = shell.getBoundingClientRect();
        return b.width > a.width + 2 || b.height > a.height + 2;
      });
      expect(overflow, id).toBe(false);
    }
    expect(errors).toEqual([]);
  });

test('previews use sample data only, and every detail view opens and closes', async ({
  page,
  errors,
}) => {
  test.slow();
  await ready(page);
  const requests: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost') && /^http/.test(r.url())) requests.push(r.url());
  });
  const stored = () => page.evaluate(() => localStorage['lifetab:data']);
  const before = await stored();
  await page.mouse.click(1120, 100, { button: 'right' });
  await page.getByText('添加组件', { exact: true }).click();
  const cards = page.getByRole('dialog').getByRole('article');
  // 依赖扩展接口的组件不在网页版的组件商店里
  await expect(cards).toHaveCount(widgets.filter((w) => !w.extensionOnly).length);
  for (const card of await cards.all()) await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(requests).toEqual([]);
  expect(await stored()).toEqual(before);

  await page.evaluate(
    (items) => {
      const desk = JSON.parse(localStorage['lifetab:desktop']);
      desk.state.groups[0].items = items;
      localStorage['lifetab:desktop'] = JSON.stringify(desk);
    },
    widgets.map((w) => ({ id: w.kind, type: 'widget', kind: w.kind, size: w.sizes[0] })),
  );
  await page.reload();
  for (const w of widgets.filter((w) => w.opens)) {
    const card = page.locator(`[data-tile-id="${w.kind}"] .wskin`);
    await card.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog, w.kind).toBeVisible();
    await expect(dialog.getByRole('button').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog, w.kind).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('a widget from a newer version keeps its place and data', async ({ page, errors }) => {
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = [
      { id: 'new', type: 'widget', kind: 'from-newer-version', size: '4x2' },
      { id: 'todo', type: 'widget', kind: 'todo', size: '2x2' },
    ];
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
    localStorage['lifetab:data'] = JSON.stringify({
      version: 1,
      state: { widgetData: { 'from-newer-version': { cards: { new: { keep: 'me' } } } } },
    });
  });
  await page.reload();
  const tile = page.locator('[data-tile-id="new"]');
  await expect(tile).toContainText('更新栖点后可继续使用');
  // 改动别的内容会整体写回，未知组件和它的数据都要还在
  await page.locator('[data-tile-id="todo"]').click({ button: 'right' });
  await page.getByRole('menuitem', { name: '移除组件' }).click();
  await expect(page.locator('[data-tile-id="todo"]')).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage['lifetab:desktop']).state.groups[0].items),
    )
    .toEqual([expect.objectContaining({ id: 'new', kind: 'from-newer-version', size: '4x2' })]);
  expect(await page.evaluate(() => localStorage['lifetab:data'])).toContain('"keep":"me"');
  await tile.click({ button: 'right' });
  await page.getByRole('menuitem', { name: '移除组件' }).click();
  await expect(tile).toHaveCount(0);
  expect(errors).toEqual([]);
});
