import { expect, ready, test } from './fixtures';

test('自定义数据：读取、点选字段、显示在桌面，接口失效时保留上次的值', async ({ page, errors }) => {
  let body = { meter: { today: 12.8 }, news: [{ title: '第一条', url: 'https://news.test/1' }] };
  let online = true;
  await page.route('https://api.test/**', (route) =>
    online
      ? route.fulfill({ json: body, headers: { 'access-control-allow-origin': '*' } })
      : route.abort(),
  );
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = [{ id: 'c1', type: 'widget', kind: 'custom', size: '2x2' }];
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
  });
  await page.reload();
  const tile = page.locator('.wskin[aria-label="自定义数据"]');
  await expect(tile).toContainText('点击设置数据来源');
  await tile.click();
  const d = page.getByRole('dialog', { name: '自定义数据' });
  const url = d.getByLabel('粘贴返回 JSON 的 https 地址');
  await url.fill('http://api.test/x');
  await url.press('Enter');
  await expect(d.getByRole('alert')).toContainText('https');
  await url.fill('https://api.test/x?token=1');
  await url.press('Enter');
  await d.getByRole('button', { name: /meter › today/ }).click();
  await d.getByLabel('标题（可选）').fill('用电');
  await d.getByLabel('单位').fill('kWh');
  await expect(d.getByRole('region', { name: '当前内容' })).toContainText('12.8 kWh');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/custom-panel.png' });
  await page.keyboard.press('Escape');
  await expect(tile).toContainText('用电');
  await expect(tile).toContainText('12.8');

  // 缓存过期后更新；接口失效或字段消失时保留上次的值并标出
  const expire = () =>
    page.evaluate(() => {
      for (const key of Object.keys(localStorage).filter((k) => k.startsWith('lifetab:custom:')))
        localStorage[key] = JSON.stringify({ ...JSON.parse(localStorage[key]), at: 0 });
    });
  body = { ...body, meter: { today: 15 } };
  await expire();
  await page.reload();
  await expect(tile).toContainText('15');
  online = false;
  await expire();
  await page.reload();
  await expect(tile).toContainText('未更新');
  await expect(tile).toContainText('15');

  online = true;
  await tile.click();
  await url.press('Enter');
  await d.getByRole('button', { name: /news · 列表，1 项/ }).click();
  await expect(d.getByRole('link', { name: '第一条' })).toHaveAttribute(
    'href',
    'https://news.test/1',
  );
  await page.keyboard.press('Escape');
  await expect(tile).toContainText('第一条');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/custom-tile.png' });
  expect(errors.filter((e) => !/ERR_FAILED|读取/.test(String(e)))).toEqual([]);
});
