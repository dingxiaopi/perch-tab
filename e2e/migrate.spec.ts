import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { test, expect, ready } from './fixtures';

const fixture = (name: string) =>
  fileURLToPath(new URL(`../src/lib/fixtures/migrate/${name}`, import.meta.url));

const savedGroups = (page: Page) =>
  page.evaluate(() => {
    const raw = localStorage.getItem('lifetab:desktop');
    return raw ? (JSON.parse(raw).state.groups as { name: string }[]).map((g) => g.name) : [];
  });

test('从命令面板迁移 iTab 备份：预览、导入为新分组、一步撤销', async ({ page, errors }) => {
  await ready(page);
  await page.keyboard.press('ControlOrMeta+k');
  await page.locator('input[role=combobox]').fill('itab');
  await page.getByRole('option', { name: /从 Infinity \/ iTab \/ WeTab 迁移/ }).click();
  const d = page.getByRole('dialog');
  await expect(d.getByText('从其他新标签页迁移').first()).toBeVisible();

  await d.getByLabel('选择或拖入备份文件').setInputFiles(fixture('itab.itabdata'));
  await expect(d.getByText('已识别：iTab 备份')).toBeVisible();
  await expect(d.getByRole('button', { name: /主页/ })).toBeVisible();
  await expect(d.getByText('将新建 2 个分组，导入 6 个网站')).toBeVisible();
  await expect(d.getByText('跳过 1 个已有或重复的网址')).toBeVisible();

  // 取消一个分组，预览随之更新
  await d.getByRole('button', { name: /程序员/ }).click();
  await expect(d.getByText('将新建 1 个分组，导入 4 个网站')).toBeVisible();
  await d.getByRole('button', { name: /程序员/ }).click();

  await d.getByRole('button', { name: '导入', exact: true }).click();
  await expect(d).toHaveCount(0);
  await expect(
    page.getByRole('status').getByText('已从 iTab 迁移 2 个分组、6 个网站'),
  ).toBeVisible();
  await expect.poll(() => savedGroups(page)).toEqual(['主页', '工作', '主页', '程序员']);

  await page.getByRole('status').getByText('撤销').click();
  await expect.poll(() => savedGroups(page)).toEqual(['主页', '工作']);
  expect(errors).toEqual([]);
});

test('无法识别的文件给出提示，入口也在导入书签旁边', async ({ page, errors }) => {
  await ready(page);
  await page.keyboard.press('ControlOrMeta+k');
  await page.locator('input[role=combobox]').fill('导入浏览器书签');
  await page.getByRole('option', { name: '导入浏览器书签', exact: true }).click();
  const d = page.getByRole('dialog');
  await d.getByRole('button', { name: /从其他新标签页迁移/ }).click();
  await expect(d.getByText('已识别', { exact: false })).toHaveCount(0);
  await d.getByLabel('选择或拖入备份文件').setInputFiles({
    name: 'other.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": "world"}'),
  });
  await expect(d.getByRole('alert')).toHaveText(
    '没有识别出这个文件的格式，目前支持 Infinity、iTab、WeTab 的备份',
  );
  expect(errors).toEqual([]);
});
