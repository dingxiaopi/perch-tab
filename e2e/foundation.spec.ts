import { expect, ready, test } from './fixtures';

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
});
