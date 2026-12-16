import type { Page } from '@playwright/test';
import { test, expect, ready } from './fixtures';

async function openPanel(page: Page, entry = '添加组件') {
  await ready(page);
  await page.getByRole('button', { name: '添加', exact: true }).click();
  await page.getByRole('menuitem', { name: entry }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

test('保留目标分组、搜索和尺寸，放大后可以返回，添加后可撤销', async ({ page, errors }) => {
  const d = await openPanel(page);
  const target = d.getByLabel('添加到', { exact: true });
  await target.selectOption('g2');
  await d.getByPlaceholder('搜索组件').fill('天气');
  await d.getByRole('button', { name: '放大预览天气' }).click();
  await d.getByRole('button', { name: '4×2', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(d.getByRole('button', { name: '放大预览天气' })).toBeVisible();
  await d.getByRole('button', { name: '网址导航' }).click();
  await d.getByPlaceholder('搜索网站').fill('GitHub');
  await d.getByRole('button', { name: '组件', exact: true }).click();
  await expect(target).toHaveValue('g2');
  await expect(d.getByPlaceholder('搜索组件')).toHaveValue('天气');
  const card = d.getByRole('article', { name: '天气' });
  await expect(card.getByRole('button', { name: '4×2' })).toHaveAttribute('aria-pressed', 'true');
  await card.getByRole('button', { name: '添加', exact: true }).click();
  await expect(page.locator('[data-page="active"]')).toHaveAttribute('data-drop-area', 'g2');
  await expect(page.locator('[data-page="active"] [data-tile-id]')).toHaveCount(2);
  await page.getByRole('status').getByText('撤销').click();
  await expect(page.locator('[data-page="active"] [data-tile-id]')).toHaveCount(1);
  await d.getByRole('button', { name: '网址导航' }).click();
  await expect(d.getByPlaceholder('搜索网站')).toHaveValue('GitHub');
  expect(errors).toEqual([]);
});

test('网址分组去重，保留自定义草稿，确认后替换，文字图标持久化', async ({ page, errors }) => {
  const d = await openPanel(page, '网址导航');
  const click = (name: string) => d.getByRole('button', { name, exact: true }).click();
  await click('添加 GitHub');
  await expect(d.getByRole('button', { name: '已添加 GitHub' })).toBeDisabled();
  await d.getByLabel('添加到', { exact: true }).selectOption('g2');
  await expect(d.getByRole('button', { name: '添加 GitHub' })).toBeEnabled();
  await click('自定义 GitHub 的图标');
  const name = d.getByPlaceholder('自动识别');
  await expect(name).toHaveValue('GitHub');
  await name.fill('我的仓库');
  await click('暖黄文字图标');
  await d.getByPlaceholder('1–4 个字').fill('代码');
  await click('组件');
  await click('自定义图标');
  await expect(name).toHaveValue('我的仓库');
  await expect(d.getByPlaceholder('1–4 个字')).toHaveValue('代码');
  await click('网址导航');
  await click('自定义 Claude 的图标');
  await expect(name).toHaveValue('我的仓库');
  await click('替换草稿');
  await expect(name).toHaveValue('Claude');
  await click('青色文字图标');
  await d.getByPlaceholder('1–4 个字').fill('写作');
  await click('添加');
  await expect(d).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-drop-area="g2"]').getByText('写作')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('小窗口下用搜索不到的网址创建图标，阻止无效图片并支持上传', async ({ page, errors }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  const d = await openPanel(page, '网址导航');
  await d.getByPlaceholder('搜索网站').fill('notes.example.com');
  await d.getByRole('button', { name: '用此网址创建图标' }).click();
  await expect(d.getByPlaceholder('例如 github.com')).toHaveValue('notes.example.com');
  await d.getByPlaceholder('自动识别').fill('本地图片测试');
  await d.getByRole('button', { name: '图片', exact: true }).click();
  const input = d.locator('input[type=file]');
  await input.setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('bad') });
  await expect(d.getByRole('alert')).toBeVisible();
  await input.setInputFiles('src/public/icon/48.png');
  await expect(d.getByText('已选择图片，点击可更换')).toBeVisible();
  await d.getByRole('button', { name: '添加', exact: true }).click();
  await expect(d).toHaveCount(0);
  await page.reload();
  await expect(page.locator('a[title="本地图片测试"] img')).toHaveAttribute(
    'src',
    /^data:image\/png/,
  );
  expect(errors).toEqual([]);
});

test('编辑已有图标和网址不创建副本，支持撤销', async ({ page, errors }) => {
  await ready(page);
  const tile = page.locator('[data-tile-id="a"]');
  await tile.click({ button: 'right' });
  await page.getByRole('menuitem', { name: '编辑', exact: true }).click();
  const d = page.getByRole('dialog', { name: '编辑图标' });
  await d.getByPlaceholder('例如 github.com').fill('github.com');
  await d.getByPlaceholder('自动识别').fill('项目仓库');
  await d.getByRole('button', { name: '默认图标' }).click();
  await d.getByRole('button', { name: '保存' }).click();
  await expect(d).toHaveCount(0);
  await expect(tile.locator('a')).toHaveAttribute('href', 'https://github.com/');
  await expect(page.locator('[data-page="active"] [data-tile-id]')).toHaveCount(4);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(tile.locator('a')).toHaveAttribute('href', 'https://a.example.com/');
  expect(errors).toEqual([]);
});

test('批量添加去重、跳过无效项、改名和一键撤销', async ({ page, errors }) => {
  const d = await openPanel(page, '批量添加');
  const button = (name: string) => d.getByRole('button', { name, exact: true });
  await d
    .getByRole('textbox', { name: '粘贴网址' })
    .fill(
      'a.example.com github.com github.com/ [我的文档](https://docs.example.com/guide) javascript:alert(0)',
    );
  await expect(d.getByText('已跳过 2 个重复网址')).toBeVisible();
  await expect(d.getByText('忽略了 1 项无效内容')).toBeVisible();
  await d.getByLabel('修改我的文档的名称').fill('团队文档');
  await button('网站库').click();
  await button('选择Claude').click();
  await d.getByRole('checkbox', { name: '选择GitHub' }).uncheck();
  await button('组件').click();
  await button('批量添加').click();
  await expect(d.getByLabel('修改我的文档的名称')).toHaveValue('团队文档');
  await button('添加 2 个网站').click();
  const items = page.locator('[data-page="active"] [data-tile-id]');
  await expect(items).toHaveCount(6);
  await expect(page.getByTitle('团队文档')).toHaveAttribute(
    'href',
    'https://docs.example.com/guide',
  );
  await page.getByRole('status').getByText('撤销').click();
  await expect(items).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('收藏组件、网站和配色在刷新后保留，并可通过批量添加创建文件夹', async ({ page, errors }) => {
  const d = await openPanel(page);
  const click = (name: string) => d.getByRole('button', { name, exact: true }).click();
  await click('收藏天气');
  await click('网址导航');
  await click('收藏GitHub');
  await click('自定义图标');
  await click('#ff9500');
  await click('收藏配色');
  await page.reload();
  await page.getByRole('button', { name: '添加', exact: true }).click();
  await page.getByRole('menuitem', { name: '添加组件' }).click();
  await click('收藏');
  await expect(d.getByRole('article')).toHaveCount(1);
  await expect(d.getByRole('article', { name: '天气' })).toBeVisible();
  await click('网址导航');
  await click('收藏');
  await expect(d.getByRole('button', { name: '取消收藏GitHub' })).toBeVisible();
  await click('批量添加');
  await click('选择GitHub');
  await click('选择Claude');
  await click('使用配色 #ff9500');
  await d.getByRole('switch', { name: '放入新文件夹' }).click();
  await d.getByRole('textbox', { name: '文件夹名称' }).fill('开发常用');
  await click('添加 2 个网站');
  await expect(page.getByText('开发常用', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('开发常用', { exact: true })).toBeVisible();
  const folder = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lifetab:desktop')!).state.groups[0].items.at(-1),
  );
  expect(folder.children.map((s: { icon: { bg: string } }) => s.icon.bg)).toEqual([
    '#ff9500',
    '#ff9500',
  ]);
  expect(errors).toEqual([]);
});

test('窄窗口多链接粘贴自动进入批量预览，切换分组不会覆盖单个图标草稿', async ({ page, errors }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  const d = await openPanel(page, '添加网站');
  const input = d.getByRole('textbox', { name: '网址', exact: true });
  await input.fill('example.org');
  await input.evaluate((el) => {
    const data = new DataTransfer();
    data.setData('text/plain', 'a.example.com github.com');
    el.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }),
    );
  });
  await expect(d.getByRole('button', { name: '添加 1 个网站' })).toBeEnabled();
  await d.getByRole('button', { name: '自定义图标' }).click();
  await expect(input).toHaveValue('example.org');
  await d.getByRole('button', { name: '批量添加' }).click();
  await d.getByLabel('添加到', { exact: true }).selectOption('g2');
  await d.getByRole('button', { name: '查看清单 ↓' }).click();
  await expect(d.getByRole('checkbox', { name: '选择GitHub' })).toBeInViewport();
  await d.getByRole('button', { name: '添加 2 个网站' }).click();
  await expect(page.locator('[data-drop-area="g2"] [data-tile-id]')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('命令面板打开批量添加，项目可全部选入并排除分组中已有网页', async ({ page, errors }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'lifetab:projects',
      JSON.stringify({
        version: 1,
        state: {
          items: [
            {
              id: 'p1',
              name: '工作流',
              next: '',
              updatedAt: 1,
              links: [
                { url: 'https://a.example.com/', title: '已添加' },
                { url: 'https://docs.example.com/guide#read', title: '阅读' },
                { url: 'https://docs.example.com/guide#write', title: '写作' },
              ],
            },
          ],
        },
      }),
    );
  });
  await ready(page);
  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.insertText('批量添加');
  await page.getByText('批量添加', { exact: true }).click();
  const d = page.getByRole('dialog', { name: '添加组件' });
  await d.getByRole('button', { name: '项目', exact: true }).click();
  await expect(d.getByRole('button', { name: '选择已添加' })).toBeDisabled();
  await d.getByRole('button', { name: '全部选入' }).click();
  await d.getByRole('button', { name: '添加 2 个网站' }).click();
  await expect(page.getByTitle('阅读')).toHaveAttribute(
    'href',
    'https://docs.example.com/guide#read',
  );
  await expect(page.getByTitle('写作')).toHaveAttribute(
    'href',
    'https://docs.example.com/guide#write',
  );
  expect(errors).toEqual([]);
});
