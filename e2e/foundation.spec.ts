import { expect, ready, test } from './fixtures';

test('待办识别日期，可改回原文，重复任务完成后生成下一条', async ({ page, errors }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T10:00:00+08:00'));
  await ready(page);
  await page.keyboard.press('/');
  const input = page.getByRole('combobox');
  await input.fill('待办 周五交稿');
  await expect(page.getByRole('option').first()).toContainText('新建待办「交稿」');
  await expect(page.getByRole('option').first()).toContainText('12月18日');
  await input.press('Enter');
  await expect(page.getByRole('status')).toContainText('已安排：12月18日');
  await page.getByRole('status').getByRole('button', { name: '保留原文' }).click();

  await page.keyboard.press('/');
  await input.fill('交稿');
  await page
    .getByRole('option', { name: /周五交稿/ })
    .first()
    .click();
  const d = page.getByRole('dialog', { name: '待办' });
  await d.getByPlaceholder('添加待办，回车确认').fill('每天 9:30 站会');
  await d.getByPlaceholder('添加待办，回车确认').press('Enter');
  const rows = d.getByRole('listitem').filter({ hasText: '站会' });
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('今天 09:30');
  await rows.getByLabel('完成', { exact: true }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('12月17日 09:30');
  expect(errors).toEqual([]);
});

test('拼音能找到中文站名', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items[1].name = '微博';
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
  });
  await page.reload();
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('combobox').fill('wb');
  await expect(page.getByRole('option').first()).toContainText('微博');
  // 组件名匹配得更准时仍排第一
  await page.getByRole('combobox').fill('文本工具');
  await expect(page.getByRole('option').first()).toContainText('文本工具');
});

test('自动备份可以恢复，恢复前的数据也会另存', async ({ page, errors }) => {
  await ready(page);
  const openData = async () => {
    await page.getByRole('button', { name: '设置', exact: true }).click();
    await page.getByRole('button', { name: '数据', exact: true }).click();
  };
  await expect
    .poll(() =>
      page.evaluate(async () => {
        // 抢在应用之前打开会建出一个空库，所以先确认它已经存在
        if (!(await indexedDB.databases()).some((x) => x.name === 'lifetab')) return 0;
        return new Promise<number>((resolve) => {
          const req = indexedDB.open('lifetab');
          req.onsuccess = () => {
            const db = req.result;
            const keys = db.transaction('blobs').objectStore('blobs').getAllKeys();
            keys.onsuccess = () => {
              db.close();
              resolve(keys.result.length);
            };
          };
        });
      }),
    )
    .toBe(1);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = desk.state.groups[0].items.slice(0, 1);
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
  });
  await page.reload();
  await expect(page.locator('[data-tile-id="b"]')).toHaveCount(0);
  await openData();
  const section = page.locator('section').filter({ hasText: '自动备份' });
  await section.getByRole('button', { name: '恢复', exact: true }).click();
  await section.getByRole('button', { name: '替换当前数据' }).click();
  await expect(page.locator('[data-tile-id="b"]')).toHaveCount(1);
  await expect(section).toContainText('导入、恢复或重置前的备份');
  expect(errors).toEqual([]);
});

test('专注完成后写入记录，并显示本周合计', async ({ page, errors }) => {
  await page.clock.install({ time: new Date('2026-12-16T10:00:00+08:00') });
  await ready(page);
  await page.keyboard.press('/');
  await page.getByRole('combobox').fill('25分钟');
  await page.getByRole('combobox').press('Enter');
  const d = page.getByRole('dialog', { name: '番茄钟' });
  await expect(d).toContainText('0 分钟');
  await page.clock.runFor('25:02');
  await expect(d.getByRole('region', { name: '专注记录' })).toContainText('本周专注25 分钟');
  expect(errors).toEqual([]);
});
