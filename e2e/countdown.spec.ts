import { expect, ready, test } from './fixtures';

test('旧倒数日保留原数据，编辑、置顶、删除只影响当前卡片', async ({ page, errors }) => {
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = ['first', 'second'].map((id) => ({
      type: 'widget',
      id,
      kind: 'countdown',
      size: '2x2',
    }));
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
    const countdowns = ['出生', '旅行'].map((title, i) => ({
      id: String(i),
      title,
      calendar: 'solar',
      date: i ? '2099-02-01' : '1995-10-30',
      color: '#5b8cff',
      repeat: 'none',
    }));
    localStorage['lifetab:data'] = JSON.stringify({ version: 1, state: { countdowns } });
  });
  await page.reload();
  const first = page.locator('[data-tile-id="first"] .wskin');
  const second = page.locator('[data-tile-id="second"] .wskin');
  await expect(first).toContainText('已过');
  await expect(second).toContainText('旅行');
  await first.press('Enter');
  const dialog = page.getByRole('dialog');
  const birth = dialog.getByRole('listitem').filter({ hasText: '出生' });
  await birth.getByLabel('置顶').click();
  await expect(first.locator('li').first()).toContainText('出生');
  await expect(second.locator('li').first()).toContainText('旅行');
  await birth.getByLabel('编辑').click();
  await dialog.getByRole('textbox').fill('生日');
  await dialog.getByRole('button', { name: '保存' }).click();
  const trip = dialog.getByRole('listitem').filter({ hasText: '旅行' });
  await trip.getByLabel('删除').click();
  await expect(trip).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect(trip).toHaveCount(1);
  await trip.getByLabel('删除').click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(first).toContainText('生日');
  await expect(first).not.toContainText('旅行');
  await expect(second).toContainText('出生');
  await expect(second).toContainText('旅行');

  await page.mouse.click(1120, 100, { button: 'right' });
  await page.getByText('添加组件', { exact: true }).click();
  await dialog
    .getByRole('article', { name: '倒数日' })
    .getByRole('button', { name: '添加', exact: true })
    .click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: '添加倒数日' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('自定义月历支持闰日、农历和键盘关闭下拉，刷新后两张卡片独立', async ({ page, errors }) => {
  await ready(page);
  await page.mouse.click(1120, 100, { button: 'right' });
  await page.getByText('添加组件', { exact: true }).click();
  const dialog = page.getByRole('dialog');
  const add = dialog
    .getByRole('article', { name: '倒数日' })
    .getByRole('button', { name: '添加', exact: true });
  await add.click();
  await add.click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  const cards = page.locator('.wskin[aria-label="倒数日"]');
  await cards.first().click();
  await dialog.getByRole('textbox').fill('生日');
  await dialog.getByLabel('年份').click();
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('textbox')).toHaveValue('生日');
  await dialog.getByLabel('年份').selectOption('2000');
  await dialog.getByLabel('月份').selectOption('2');
  await dialog.getByRole('button', { name: '29', exact: true }).click();
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toContainText('2000年2月29日');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await cards.last().click();
  await dialog.getByRole('textbox').fill('团聚');
  await dialog.getByRole('button', { name: '农历' }).click();
  await dialog.getByLabel('年份').selectOption('2027');
  await dialog.getByLabel('月份').selectOption('1');
  await dialog.getByRole('button', { name: '初一', exact: true }).click();
  await expect(dialog).toContainText('2027年2月6日');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toContainText('团聚');
  await page.reload();
  await expect(cards.first()).toContainText('生日');
  await expect(cards.first()).not.toContainText('团聚');
  await expect(cards.last()).toContainText('团聚');
  await expect(cards.last()).not.toContainText('生日');
  expect(errors).toEqual([]);
});

test('从日历指定卡片添加、编辑倒数日，配色也按卡片独立保存', async ({ page, errors }) => {
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = ['cal', 'first', 'second'].map((id, i) => ({
      id,
      type: 'widget',
      kind: i ? 'countdown' : 'calendar',
      size: i ? '2x2' : '4x2',
    }));
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
  });
  await page.reload();
  await page.locator('[data-tile-id=cal] .wskin').press('Enter');
  const cal = page.getByRole('dialog', { name: '日历' });
  const day = cal.locator('[data-date$="-15"]');
  await day.click();
  await cal.getByLabel('选择倒数日卡片').selectOption('second');
  await cal.getByLabel('添加到倒数日').click();
  const add = page.getByRole('dialog', { name: '添加倒数日' });
  await add.getByRole('textbox').fill('出发去旅行');
  await add.getByText('保存', { exact: true }).click();
  await expect(day.locator('[data-countdown]')).toBeVisible();
  await expect(cal.getByLabel('选择倒数日卡片')).toHaveValue('second');
  await cal.getByText('出发去旅行').click();
  const edit = page.getByRole('dialog', { name: '编辑倒数日' });
  await edit.getByRole('textbox').fill('海边度假');
  await edit.getByText('保存', { exact: true }).click();
  await expect(cal.getByText('海边度假')).toBeVisible();
  await page.keyboard.press('Escape');
  const first = page.locator('[data-tile-id=first] .wskin');
  const second = page.locator('[data-tile-id=second] .wskin');
  await second.click({ button: 'right' });
  await page.getByText('自定义组件', { exact: true }).click();
  await page.getByRole('button', { name: '青潭' }).click();
  await page.getByRole('button', { name: '保存' }).click();
  await expect(second).toHaveAttribute('data-skin', 'lagoon');
  await page.reload();
  await expect(second).toHaveAttribute('data-skin', 'lagoon');
  await expect(first).not.toHaveAttribute('data-skin', 'lagoon');
  await expect(page.locator('[data-tile-id=cal] [data-countdown]')).toHaveCount(1);
  await expect(second).toContainText('海边度假');
  await expect(first).not.toContainText('海边度假');
  expect(errors).toEqual([]);
});

test('卡片上直接置顶，按时间筛选和搜索，新建可快捷跳至下个月月末', async ({ page, errors }) => {
  await page.clock.setFixedTime(new Date('2026-01-31T12:00:00+08:00'));
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = [{ type: 'widget', kind: 'countdown', id: 'cd', size: '2x2' }];
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
    const countdowns = ['生日', '旅行', '新年', '入职', '毕业'].map((title, i) => ({
      id: String(i),
      title,
      calendar: 'solar',
      date: ['2026-01-31', '2026-02-12', '2027-01-01', '2025-04-01', '2024-06-01'][i],
      color: '#5b8cff',
      repeat: 'none',
    }));
    localStorage['lifetab:data'] = JSON.stringify({ version: 1, state: { countdowns } });
  });
  await page.reload();
  const card = page.locator('[data-tile-id=cd]');
  const row = card.getByRole('listitem').filter({ hasText: '旅行' });
  await row.getByRole('button', { name: '置顶' }).click();
  await expect(card.getByRole('listitem').first()).toContainText('旅行');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog');
  await panel.getByRole('button', { name: '已过去' }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(2);
  await panel.getByRole('searchbox').fill('毕业');
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await panel.getByRole('button', { name: '新建' }).click();
  await panel.getByRole('textbox').fill('结算');
  await panel.getByRole('button', { name: '一个月后' }).click();
  await panel.getByRole('button', { name: '保存', exact: true }).click();
  await expect(panel.getByRole('listitem').filter({ hasText: '结算' })).toContainText(
    '2026年2月28日',
  );
  expect(errors).toEqual([]);
});

test('倒数日同格显示公农历与节假日，切换记日方式时保留实际日期', async ({ page, errors }) => {
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = [{ type: 'widget', kind: 'countdown', size: '2x2', id: 'cd' }];
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
    localStorage['lifetab:data'] = JSON.stringify({ version: 1, state: { countdowns: [] } });
  });
  await page.reload();
  await page.locator('[data-tile-id=cd] .wskin').press('Enter');
  const d = page.getByRole('dialog');
  await d.getByLabel('年份').selectOption('2026');
  await d.getByLabel('月份').selectOption('2');
  const cell = (date: string) => d.locator('[data-date="' + date + '"]');
  await expect(cell('2026-02-04')).toContainText('立春');
  await expect(cell('2026-02-14')).toContainText('班');
  await cell('2026-02-07').click();
  await expect(d.getByText('周末', { exact: true })).toBeVisible();
  const spring = cell('2026-02-17');
  await expect(spring).toContainText('休');
  await expect(spring).toContainText('春节');
  await spring.click();
  await expect(d).toContainText('农历正月初一');
  await d.getByRole('button', { name: '农历', exact: true }).click();
  await expect(spring).toHaveAttribute('aria-pressed', 'true');
  await expect(spring).toContainText('2/17');
  await d.getByRole('button', { name: '公历', exact: true }).click();
  await expect(spring).toHaveAttribute('aria-pressed', 'true');
  await d.getByLabel('年份').selectOption('2025');
  await d.getByLabel('月份').selectOption('7');
  await cell('2025-07-25').click();
  await d.getByRole('button', { name: '农历', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('闰月');
  await expect(cell('2025-07-25')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});
