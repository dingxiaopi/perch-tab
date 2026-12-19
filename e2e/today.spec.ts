import { expect, ready, test } from './fixtures';

test('今日视图汇总逾期、今天和未来一周，并能改期', async ({ page, errors }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T10:00:00+08:00'));
  await ready(page);
  await page.evaluate(() => {
    const todo = (id: string, text: string, due: string, time?: string) => ({
      id,
      text,
      due,
      time,
      done: false,
      createdAt: 1,
    });
    localStorage['lifetab:data'] = JSON.stringify({
      version: 1,
      state: {
        todos: [
          todo('a', '报销', '2026-12-10'),
          todo('b', '周会', '2026-12-16', '15:00'),
          todo('c', '交稿', '2026-12-18'),
          todo('d', '太远的事', '2027-01-20'),
        ],
        reading: [{ url: 'https://example.org/a', title: '一篇文章', read: false, savedAt: 1 }],
        focusLog: { '2026-12-15': { count: 2, minutes: 50 } },
      },
    });
    localStorage['lifetab:projects'] = JSON.stringify({
      version: 1,
      state: {
        items: [
          { id: 'p', name: '论文', next: '补参考文献', todoId: 'c', links: [], updatedAt: 1 },
        ],
      },
    });
  });
  await page.reload();
  await page.getByRole('button', { name: '今日', exact: true }).click();
  const d = page.getByRole('dialog', { name: '2026年12月16日' });
  const overdue = d.getByRole('region', { name: '已逾期' });
  const today = d.getByRole('region', { name: '今天' });
  const week = d.getByRole('region', { name: '未来 7 天' });
  await expect(overdue.getByRole('listitem')).toHaveCount(1);
  await expect(today).toContainText('周会');
  await expect(today).toContainText('15:00');
  await expect(week).toContainText('交稿');
  await expect(d).not.toContainText('太远的事');
  await expect(d).toContainText('补参考文献');
  await expect(d.getByRole('region', { name: '专注记录' })).toContainText('50 分钟');
  await expect(d.getByRole('link')).toContainText('一篇文章');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/today.png' });

  await overdue.getByRole('button', { name: '全部移到今天' }).click();
  await expect(overdue).toHaveCount(0);
  await expect(today.getByRole('listitem')).toHaveCount(2);
  await today.getByRole('listitem').filter({ hasText: '报销' }).hover();
  await today
    .getByRole('listitem')
    .filter({ hasText: '报销' })
    .getByRole('button', { name: '推迟到明天' })
    .click();
  await expect(week).toContainText('报销');
  const input = d.getByPlaceholder(/今天要做什么/);
  await input.fill('买菜');
  await input.press('Enter');
  await expect(today).toContainText('买菜');

  // 旧版单条关联升级为列表；项目内可以直接添加待办
  await d.getByRole('button', { name: /接着做/ }).click();
  const project = page.getByRole('dialog', { name: '接着做' });
  const list = project.getByRole('list', { name: '项目待办' });
  await expect(list.getByRole('listitem')).toHaveText(/交稿/);
  await project.getByPlaceholder(/添加项目待办/).fill('每周五 同步进展');
  await project.getByPlaceholder(/添加项目待办/).press('Enter');
  await expect(list.getByRole('listitem')).toHaveCount(2);
  // 重复任务完成后，项目里显示下一次的那条
  await list.getByRole('listitem').nth(1).getByLabel('完成', { exact: true }).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(list.getByRole('listitem').nth(1)).toContainText('12月25日');
  await project.getByLabel(/项目便签/).fill('导师只看摘要');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/project.png' });
  await page.reload();
  await page.keyboard.press('/');
  await page.getByRole('combobox').fill('导师');
  await expect(page.getByRole('option').first()).toContainText('论文');
  expect(errors).toEqual([]);
});
