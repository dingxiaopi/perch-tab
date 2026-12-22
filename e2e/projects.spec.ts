import { test, expect, ready } from './fixtures';

test('save a project, link a task, focus, leave a next step and resume after reload', async ({
  page,
  errors,
}) => {
  await ready(page);
  const dialog = page.getByRole('dialog', { name: '接着做' });
  await page.getByRole('button', { name: '接着做' }).click();
  await dialog.getByPlaceholder('项目名称').fill('设计验收');
  await dialog.getByLabel('关联待办').selectOption('t1');
  await dialog
    .getByPlaceholder(/粘贴一个/)
    .fill('example.org https://example.org/ https://example.com/test#intro');
  await dialog.getByRole('button', { name: '添加', exact: true }).click();
  await expect(dialog.getByRole('link')).toHaveCount(2);
  await dialog.getByText('开始专注').click();
  await expect(page).toHaveTitle(/专注/);
  await dialog.getByText('暂停', { exact: true }).click();
  await dialog.getByText('继续专注').click();
  await dialog.getByText('收工留一句').click();
  await dialog.getByLabel('下一步').fill('确定深色方案');
  await page.reload();
  await page.keyboard.press('ControlOrMeta+k');
  await page.locator('#palette-list').waitFor();
  await page.locator('input[role=combobox]').fill('深色方案');
  await page.getByRole('option', { name: /设计验收/ }).click();
  await expect(dialog.getByLabel('下一步')).toHaveValue('确定深色方案');
  await expect(dialog.getByRole('list', { name: '项目待办' }).getByRole('listitem')).toHaveCount(1);
  await expect(dialog.getByRole('link')).toHaveCount(2);
  await dialog.getByRole('button', { name: '删除项目' }).click();
  await expect(dialog.getByPlaceholder('项目名称')).toHaveValue('');
  await page.getByRole('button', { name: '撤销' }).click();
  await expect(dialog.getByPlaceholder('项目名称')).toHaveValue('设计验收');
  expect(errors).toEqual([]);
});
test('local actions and search work without installed widgets or suggestions', async ({
  page,
  errors,
}) => {
  await ready(page);
  const combo = page.locator('input[role=combobox]');
  await page.getByRole('textbox', { name: '搜索', exact: true }).fill('/待办 周五验收');
  await expect(combo).toHaveValue('待办 周五验收');
  await combo.press('Enter');
  await expect(combo).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+k');
  // 「周五」识别为日期，剩下的是任务名
  await combo.fill('验收');
  await combo.press('Enter');
  await expect(
    page.getByRole('dialog', { name: '待办' }).getByRole('textbox', { name: '任务内容' }).first(),
  ).toHaveValue('验收');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+k');
  await combo.fill('128*36');
  await expect(page.getByRole('option').first()).toContainText('4608');
  await combo.fill('15分钟');
  await combo.press('Enter');
  await expect(page.getByRole('dialog', { name: '番茄钟' })).toBeVisible();
  await expect(page).toHaveTitle(/专注/);
  expect(errors).toEqual([]);
});
test('note input survives immediate reload and is searchable', async ({ page }) => {
  await page.addInitScript(() => {
    const k = 'lifetab:desktop';
    const val = localStorage.getItem(k);
    if (!val) return;
    const seed = JSON.parse(val);
    seed.state.groups[0].items = [{ id: 'n1', type: 'widget', kind: 'notes', size: '2x2' }];
    localStorage.setItem(k, JSON.stringify(seed));
  });
  await page.goto('/');
  const note = page.locator('textarea').first();
  await note.fill('深蓝色图标');
  await page.reload();
  await expect(note).toHaveValue('深蓝色图标');
  await page.keyboard.press('ControlOrMeta+k');
  await page.locator('input[role=combobox]').fill('深蓝色');
  await page.getByRole('option', { name: /深蓝色图标/ }).click();
  await expect(page.getByRole('dialog').locator('textarea')).toHaveValue('深蓝色图标');
});

test('desktop slash opens only local search, without sending web suggestions', async ({ page }) => {
  const outgoing: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://localhost')) outgoing.push(request.url());
  });
  await ready(page);
  await page.keyboard.press('/');
  const combo = page.getByPlaceholder('本机搜索');
  await combo.fill('private-draft-938');
  await expect(page.getByText('没有匹配的本机内容')).toBeVisible();
  await combo.press('Enter');
  await expect(combo).toBeVisible();
  expect(outgoing.filter((url) => url.includes('private-draft-938'))).toHaveLength(0);
});

test('search form clears sidebar in a 600px split window', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 768 });
  await ready(page);
  await expect
    .poll(async () =>
      page.evaluate(
        () =>
          document.querySelector('form')!.getBoundingClientRect().left >=
          document.querySelector('aside')!.getBoundingClientRect().right,
      ),
    )
    .toBeTruthy();
});

test('remember the last group only when enabled', async ({ page }) => {
  await ready(page);
  await page.keyboard.press('Alt+Comma');
  await page.getByText('通用', { exact: true }).click();
  await page.getByRole('switch', { name: '新标签页记住上次分组' }).click();
  await page.keyboard.press('Escape');
  await page.locator('aside').getByText('工作', { exact: true }).click();
  await expect(page.locator('[data-page=active]')).toHaveAttribute('data-drop-area', 'g2');
  await page.reload();
  await expect(page.locator('[data-page=active]')).toHaveAttribute('data-drop-area', 'g2');
});
