import { expect, ready, test } from './fixtures';
import type { Page } from '@playwright/test';

async function desk(page: Page, items: object[], storage: Record<string, object> = {}) {
  await ready(page);
  await page.evaluate(
    ([items, storage]) => {
      const saved = JSON.parse(localStorage['lifetab:desktop']);
      saved.state.groups[0].items = items;
      localStorage['lifetab:desktop'] = JSON.stringify(saved);
      for (const [key, state] of Object.entries(storage))
        localStorage['lifetab:' + key] = JSON.stringify({ version: 1, state });
    },
    [items, storage] as const,
  );
  await page.reload();
}
const widget = (kind: string, size: string) => ({
  id: `${kind}-${size}`,
  type: 'widget',
  kind,
  size,
});

test('常用文本：添加、点击复制、编辑、排序，删除可撤销', async ({ page, context, errors }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await desk(page, [widget('snippets', '2x2'), widget('snippets', '4x2')]);
  const card = page.locator('[data-tile-id="snippets-2x2"]');
  await expect(card).toContainText('点一下就复制');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '常用文本' });
  const text = panel.getByRole('textbox', { name: '要复制的内容' });
  const label = panel.getByRole('textbox', { name: '名称（可不填）' });
  await label.fill('邮箱');
  await text.fill('me@example.com');
  await panel.getByRole('button', { name: '添加', exact: true }).click();
  await text.fill('第一行\n  第二行');
  await text.press('ControlOrMeta+Enter');
  await expect(panel.getByRole('listitem')).toHaveCount(2);

  await panel.getByRole('button', { name: '上移「第一行」' }).click();
  await expect(panel.getByRole('listitem').first()).toContainText('第一行');
  await panel.getByRole('button', { name: '编辑「邮箱」的内容' }).click();
  await text.fill('new@example.com');
  await panel.getByRole('button', { name: '保存' }).click();
  await expect(panel.getByRole('listitem').nth(1)).toContainText('new@example.com');
  await panel.getByRole('button', { name: '删除「第一行」' }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect(panel.getByRole('listitem').first()).toContainText('第一行');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/snip-panel.png' });
  await page.keyboard.press('Escape');

  // 卡片上直接复制，换行和缩进原样保留，不会打开详情
  await card.getByRole('button', { name: '复制「第一行」' }).click();
  await expect(card.getByRole('status')).toHaveText('已复制');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('第一行\n  第二行');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // 每张卡片各存各的
  await expect(page.locator('[data-tile-id="snippets-4x2"]')).toContainText('点一下就复制');
  await page.reload();
  await expect(card).toContainText('邮箱');
  expect(errors).toEqual([]);
});

test('项目卡片：跟随最近的项目，可固定，勾选待办，点开进入该项目', async ({ page, errors }) => {
  const sizes = ['2x2', '4x2', '2x4', '4x4'];
  const project = (id: string, name: string, extra = {}) => ({
    id,
    name,
    next: '',
    links: [],
    updatedAt: 1,
    ...extra,
  });
  await desk(
    page,
    sizes.map((s) => widget('project', s)),
    {
      projects: {
        items: [
          project('a', '论文', {
            next: '补参考文献',
            todoIds: ['1', '2'],
            links: [{ url: 'https://example.org/doc', title: '资料' }],
          }),
          project('b', '搬家'),
        ],
      },
      data: {
        todos: [
          { id: '1', text: '画图', done: false, createdAt: 1 },
          { id: '2', text: '访谈', done: true, createdAt: 1 },
        ],
      },
    },
  );
  for (const size of sizes) {
    const tile = page.locator(`[data-tile-id="project-${size}"]`);
    await expect(tile).toContainText('论文');
    await expect(tile).toContainText('补参考文献');
    await expect(tile).toContainText('1/2');
    await expect(tile.getByRole('link', { name: '资料' })).toHaveAttribute(
      'href',
      'https://example.org/doc',
    );
  }
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/project-card.png' });
  const wide = page.locator('[data-tile-id="project-4x2"]');
  await wide.getByRole('button', { name: '完成「画图」' }).click();
  await expect(wide).toContainText('2/2');
  await expect
    .poll(() =>
      page.evaluate(() => typeof JSON.parse(localStorage['lifetab:data']).state.todos[0].doneAt),
    )
    .toBe('number');

  const small = page.locator('[data-tile-id="project-2x2"]');
  await small.getByLabel('选择显示的项目').selectOption({ label: '搬家' });
  await expect(small).toContainText('还没写下一步');
  await expect(wide).toContainText('论文');
  await page.reload();
  await expect(small).toContainText('搬家');
  await small.locator('.wskin').press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect
    .poll(() =>
      dialog.locator('input').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value)),
    )
    .toContain('搬家');
  expect(errors).toEqual([]);
});

test('依赖扩展的组件不出现在网页版的组件商店', async ({ page }) => {
  await desk(page, [widget('bookmarks', '2x2'), widget('project', '2x2')]);
  await expect(page.locator('[data-tile-id="bookmarks-2x2"]')).toContainText('选择书签文件夹');
  await expect(page.locator('[data-tile-id="project-2x2"]')).toContainText('还没有项目');
  await page.getByRole('button', { name: '添加', exact: true }).first().click();
  await page.getByRole('menuitem', { name: '添加组件' }).click();
  const store = page.getByRole('dialog');
  await expect(store.getByRole('article').filter({ hasText: '常用文本' })).toHaveCount(1);
  await expect(store.getByRole('article').filter({ hasText: '书签文件夹' })).toHaveCount(0);
});
