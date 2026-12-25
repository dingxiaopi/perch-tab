import { expect, ready, test } from './fixtures';

test('每张热搜卡独立订阅、排序和记忆榜单。筛选保留原排名，可加入稍后读', async ({
  page,
  errors,
}) => {
  await page.route('https://charts.test/**', async (route) => {
    const type = new URL(route.request().url()).pathname.slice(1);
    await route.fulfill({
      json: {
        data: ['今日新闻', '本地资讯', '周末阅读'].map((title, i) => ({
          title: type + ' ' + title,
          url: 'https://example.org/' + type + '/' + i,
        })),
      },
    });
  });
  await ready(page);
  await page.evaluate(() => {
    localStorage['lifetab:data'] = JSON.stringify({
      version: 1,
      state: {
        hot: {
          api: 'https://charts.test',
          sources: ['weibo', 'zhihu', 'baidu', 'toutiao', 'bilibili', 'douyin', 'juejin', 'sspai'],
        },
      },
    });
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = ['a', 'b', 'reading'].map((id) => ({
      id,
      type: 'widget',
      kind: id === 'reading' ? 'reading' : 'hot',
      size: '4x2',
    }));
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
  });
  await page.reload();
  const a = page.locator('[data-tile-id="a"]');
  const b = page.locator('[data-tile-id="b"]');
  const card = page.locator('[data-tile-id="reading"]');
  await a.getByRole('button', { name: '展开' }).click();
  const hot = page.getByRole('dialog', { name: '热搜榜' });
  await hot.getByRole('button', { name: '上移 知乎' }).click();
  await hot.getByRole('switch', { name: '百度' }).click();
  await hot.getByRole('button', { name: '知乎', exact: true }).click();
  await hot.getByRole('searchbox').fill('周末');
  await expect(hot.locator('ol a')).toHaveText('3zhihu 周末阅读');
  await hot.getByRole('button', { name: '加入稍后读' }).click();
  await expect(card).toContainText('zhihu 周末阅读');
  await page.reload();
  await expect(a.locator('button[aria-pressed]').first()).toHaveText('知乎');
  await expect(a).toContainText('zhihu 周末阅读');
  await expect(a).not.toContainText('百度');
  await expect(b.locator('button[aria-pressed]').first()).toHaveText('微博');
  await expect(b).toContainText('weibo 周末阅读');
  await expect(b).toContainText('百度');
  await expect(card.getByRole('link')).toHaveAttribute('href', 'https://example.org/zhihu/2');
  await card.getByRole('button', { name: '标为已读' }).click();
  await expect(card).toContainText('已全部读完');
  expect(errors).toEqual([]);
});

test('稍后读支持右键、批量添加、去重、编辑、筛选与撤销，刷新不丢失', async ({ page, errors }) => {
  await ready(page);
  await page.locator('[data-tile-id="a"]').click({ button: 'right' });
  await page.getByText('加入稍后读', { exact: true }).click();
  await page.getByRole('status').getByRole('button', { name: '查看清单' }).click();
  const d = page.getByRole('dialog', { name: '稍后读' });
  await expect(d.getByRole('link')).toContainText('Alpha');
  const input = d.getByPlaceholder(/粘贴一个/);
  await input.fill('javascript:alert(1)');
  await input.press('Enter');
  await expect(d.getByRole('alert')).toBeVisible();
  await input.fill(
    '[学习笔记](https://example.org/notes#1) example.org/notes#2 https://a.example.com/',
  );
  await input.press('Enter');
  await expect(d.getByRole('link')).toHaveCount(3);
  const row = d.getByRole('listitem').filter({ hasText: '学习笔记' });
  await row.getByLabel('标为已读').click();
  await d.getByRole('button', { name: '已读 1', exact: true }).click();
  await expect(d.getByRole('link')).toHaveCount(1);
  await row.getByLabel('修改标题').click();
  const title = d.getByRole('textbox', { name: '修改标题' });
  await title.fill('周末计划表');
  await title.press('Enter');
  await d.getByLabel('从稍后读移除').click();
  await expect(d.getByRole('link')).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect(d.getByRole('link')).toContainText('周末计划表');
  await page.reload();
  await page.getByRole('button', { name: '稍后读', exact: true }).click();
  await d.getByRole('searchbox').fill('计划');
  await expect(d.getByRole('link')).toHaveAttribute('href', 'https://example.org/notes#1');
  await expect(d.getByLabel('标为未读')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(d).toHaveCount(0);
  await page.keyboard.press('/');
  await page.getByRole('combobox', { name: '本机搜索' }).fill('周末计划表');
  await expect(page.getByRole('option', { name: /周末计划表.*稍后读/ })).toBeVisible();
  expect(errors).toEqual([]);
});
