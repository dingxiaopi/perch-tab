import { expect, ready, test } from './fixtures';

const ICS = `BEGIN:VCALENDAR
X-WR-CALNAME:团队日历
BEGIN:VEVENT
UID:1
DTSTART;TZID=Asia/Shanghai:20261201T100000
RRULE:FREQ=WEEKLY;BYDAY=WE,FR
SUMMARY:例会
END:VEVENT
END:VCALENDAR`.replace(/\n/g, '\r\n');

test('订阅日历显示在今日和月历，离线时保留上次内容，移除可撤销', async ({ page, errors }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+08:00'));
  let online = true;
  await page.route('https://calendar.test/**', (route) =>
    online
      ? route.fulfill({ body: ICS, headers: { 'access-control-allow-origin': '*' } })
      : route.abort(),
  );
  await ready(page);
  await page.getByRole('button', { name: '今日', exact: true }).click();
  await page.getByRole('button', { name: '日历订阅' }).click();
  const d = page.getByRole('dialog', { name: '日历订阅' });
  const input = d.getByPlaceholder(/粘贴 ICS/);
  await input.fill('http://calendar.test/a.ics');
  await input.press('Enter');
  await expect(d.getByRole('alert')).toContainText('https');
  await input.fill('webcal://calendar.test/a.ics?token=secret');
  await input.press('Enter');
  await expect(d.getByRole('listitem')).toContainText('团队日历');
  await page.keyboard.press('Escape');

  online = false;
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00+08:00'));
  await page.reload();
  await page.getByRole('button', { name: '今日', exact: true }).click();
  const week = page.getByRole('region', { name: '未来 7 天' });
  await expect(week.getByText('例会')).toHaveCount(3);
  await expect(week).toContainText('10:00');
  // 进场动画结束后确实可见，而不只是存在于页面里
  await expect(page.getByRole('dialog')).toHaveCSS('opacity', '1');
  await expect(week.getByText('例会').first()).toBeInViewport();
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/agenda.png' });
  await week.getByRole('button', { name: /12月18日/ }).click();
  const calendar = page.getByRole('dialog', { name: '日历' });
  await expect(calendar.getByRole('region', { name: '日程' })).toContainText('例会');
  await expect(calendar.locator('[data-date="2026-12-18"] [data-subscribed]')).toBeVisible();
  await expect(calendar.locator('[data-date="2026-12-17"] [data-subscribed]')).toHaveCount(0);

  await calendar.getByRole('button', { name: '日历订阅' }).click();
  await expect(d.getByRole('listitem')).toContainText('更新失败');
  await d.getByRole('button', { name: '移除「团队日历」' }).click();
  await expect(d.getByRole('listitem')).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect(d.getByRole('listitem')).toContainText('团队日历');
  expect(errors).toEqual([]);
});

test('导入 .ics 文件，拒绝其他文件', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+08:00'));
  await ready(page);
  // 待办里零散包含 i、c、s，不能排到完全匹配的操作前面
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('combobox').fill('待办 Press Tab to switch engines');
  await page.getByRole('combobox').press('Enter');
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('combobox').fill('ics');
  await expect(page.getByRole('option', { name: /switch engines/ })).toBeVisible();
  await page.getByRole('combobox').press('Enter');
  const d = page.getByRole('dialog', { name: '日历订阅' });
  const file = d.locator('input[type=file]');
  await file.setInputFiles({
    name: 'x.ics',
    mimeType: 'text/calendar',
    buffer: Buffer.from('<p>'),
  });
  await expect(d.getByRole('alert')).toBeVisible();
  await file.setInputFiles({ name: 'x.ics', mimeType: 'text/calendar', buffer: Buffer.from(ICS) });
  await expect(d.getByRole('listitem')).toContainText('从文件导入');
});
