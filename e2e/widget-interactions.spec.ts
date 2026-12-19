import { type Page } from '@playwright/test';
import { expect, ready, test } from './fixtures';

async function showWidget(page: Page, kind: string) {
  await ready(page);
  await page.evaluate((kind) => {
    const desktop = JSON.parse(localStorage['lifetab:desktop']);
    desktop.state.groups[0].items = [
      { id: kind, kind, type: 'widget', size: kind === 'hot' ? '4x2' : '2x2' },
    ];
    localStorage['lifetab:desktop'] = JSON.stringify(desktop);
  }, kind);
  await page.reload();
  return page.locator('[data-tile-id="' + kind + '"]');
}

test('城市星标可持久化，详情可直接切换，过去七天按需请求且不含当天', async ({ page, errors }) => {
  let history = 0;
  await page.route('https://api.open-meteo.com/**', async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const past = params.has('past_days');
    if (past) history++;
    const temp = Number(params.get('latitude')) > 35 ? -6 : 11;
    const time = Array.from({ length: 8 }, (_, i) => '2026-12-' + (i + (past ? 13 : 20)));
    await route.fulfill({
      json: {
        current: {
          temperature_2m: temp,
          apparent_temperature: temp,
          relative_humidity_2m: 45,
          weather_code: 0,
          is_day: 1,
          wind_speed_10m: 1,
        },
        hourly: { time: [] },
        daily: {
          time,
          temperature_2m_max: time.map(() => temp + 2),
          temperature_2m_min: time.map(() => temp - 4),
          weather_code: time.map(() => 0),
          precipitation_sum: time.map(() => 3.5),
        },
      },
    });
  });
  const weather = await showWidget(page, 'weather');
  await weather.getByRole('button', { name: '北京', exact: true }).click();
  const picker = page.getByRole('dialog', { name: '天气城市' });
  for (const name of ['北京', '上海'])
    await picker.getByRole('button', { name: '收藏' + name, exact: true }).click();
  await picker.getByRole('button', { name: '上海', exact: true }).click();
  await expect(weather).toContainText('11°');
  await page.reload();
  await weather.getByText('7 天', { exact: true }).click();
  const panel = page.getByRole('dialog', { name: '天气', exact: true });
  const cities = panel.getByRole('group', { name: '常用城市' });
  const dates = panel.locator('time');
  await expect(dates).toHaveCount(7);
  await expect(dates.first()).toHaveAttribute('datetime', '2026-12-20');
  await expect(cities.getByRole('button', { name: '上海' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(history).toBe(0);
  await panel.getByRole('button', { name: '过去 7 天' }).click();
  await expect(dates.first()).toHaveAttribute('datetime', '2026-12-13');
  await expect(dates.last()).toHaveAttribute('datetime', '2026-12-19');
  await expect(panel).toContainText('3.5mm');
  await cities.getByRole('button', { name: '北京' }).click();
  await expect(weather).toContainText('-6°');
  await expect(panel).toContainText('-6°');
  await expect(dates).toHaveCount(7);
  expect(history).toBe(2);
  await panel.getByRole('button', { name: '切换城市' }).click();
  await picker.getByRole('button', { name: '取消收藏北京' }).click();
  await page.keyboard.press('Escape');
  await expect(cities.getByRole('button')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('年和月可独立切换，月末与闰年自动校正', async ({ page, errors }) => {
  const calendar = await showWidget(page, 'calendar');
  await calendar.locator('.calendar-card').click();
  const panel = page.getByRole('dialog', { name: '日历' });
  const year = panel.getByRole('combobox', { name: '年份' });
  const month = panel.getByRole('combobox', { name: '月份' });
  await year.selectOption('2024');
  await month.selectOption('0');
  await panel.locator('[data-date="2024-01-31"]').last().click();
  await month.selectOption('1');
  await expect(panel.locator('[data-date="2024-02-29"][aria-pressed=true]')).toHaveCount(1);
  await year.selectOption('2025');
  await expect(panel.locator('[data-date="2025-02-28"][aria-pressed=true]')).toHaveCount(1);
  await panel.getByRole('button', { name: '今天', exact: true }).click();
  await expect(year).toHaveValue(await page.evaluate(() => String(new Date().getFullYear())));
  await expect(month).toHaveValue(await page.evaluate(() => String(new Date().getMonth())));
  expect(errors).toEqual([]);
});

test('超过四个来源仍用标签，点击居中，方向键可继续浏览', async ({ page, errors }) => {
  const hot = await showWidget(page, 'hot');
  const strip = hot.getByRole('group', { name: '榜单' });
  await expect(strip.getByRole('button')).toHaveCount(8);
  const centerDistance = () =>
    strip.evaluate((row) => {
      const active = row.querySelector<HTMLElement>('[aria-pressed=true]')!;
      return Math.abs(
        active.offsetLeft + active.offsetWidth / 2 - row.scrollLeft - row.clientWidth / 2,
      );
    });
  await strip.getByRole('button', { name: '今日头条' }).click();
  await expect.poll(centerDistance).toBeLessThan(2);
  await page.keyboard.press('ArrowRight');
  await expect(strip.getByRole('button', { name: '哔哩哔哩' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect.poll(centerDistance).toBeLessThan(2);
  await strip.hover();
  await page.mouse.wheel(0, -300);
  await expect.poll(() => strip.evaluate((row) => row.scrollLeft)).toBe(0);
  await expect(hot).toBeInViewport();
  expect(errors).toEqual([]);
});
