import { gzipSync } from 'node:zlib';
import { type Page } from '@playwright/test';
import { expect, ready, test } from './fixtures';

async function showWidget(page: Page, kind: string) {
  await ready(page);
  await page.evaluate((kind) => {
    const desktop = JSON.parse(localStorage['lifetab:desktop']);
    desktop.state.groups[0].items = [
      {
        id: kind,
        kind,
        type: 'widget',
        size: ['hot', 'trending', 'quote'].includes(kind) ? '4x2' : '2x2',
      },
    ];
    localStorage['lifetab:desktop'] = JSON.stringify(desktop);
  }, kind);
  await page.reload();
  return page.locator('[data-tile-id="' + kind + '"]');
}

function metResponse(temp: number, start = Date.now()) {
  return {
    properties: {
      timeseries: Array.from({ length: 48 + 24 }, (_, i) => ({
        time: new Date(
          Math.floor(start / 3600000) * 3600000 + (i < 48 ? i : 48 + (i - 48) * 6) * 3600000,
        ).toISOString(),
        data: {
          instant: {
            details: {
              air_temperature: temp + (i % 3),
              relative_humidity: 45,
              wind_speed: 2,
              wind_from_direction: 45,
              air_pressure_at_sea_level: 1010,
            },
          },
          [i < 48 ? 'next_1_hours' : 'next_6_hours']: {
            summary: { symbol_code: 'partlycloudy_day' },
            details: { precipitation_amount: i === 0 ? 0.5 : 0 },
          },
        },
      })),
    },
  };
}
const metUrl = 'https://api.met.no/weatherapi/locationforecast/2.0/compact?**';

test('MET 天气与常用城市切换，过去七天使用本地记录', async ({ page, errors }) => {
  const now = new Date('2026-12-20T10:05:00+08:00');
  await page.clock.setFixedTime(now);
  const files: string[] = [];
  await page.route('https://data.meteostat.net/**', (route) => {
    files.push(route.request().url());
    if (route.request().url().includes('54511')) return route.abort();
    const csv =
      'year,month,day,hour,temp,temp_source\n2026,12,19,10,13,metar\n2026,12,19,11,-55,dwd_mosmix\n2026,12,19,12,15,metar';
    return route.fulfill({ body: gzipSync(csv), contentType: 'application/x-gzip' });
  });
  const calls: string[] = [];
  await page.route(metUrl, (route) => {
    const params = new URL(route.request().url()).searchParams;
    calls.push(params.toString());
    return route.fulfill({ json: metResponse(Number(params.get('lat')) > 35 ? -6 : 11, +now) });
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
  await expect(panel).toContainText('MET Norway');
  await expect(panel).toContainText('0.5mm');
  await expect(panel).toContainText('日出');
  await expect(panel).not.toContainText('空气质量');
  expect(files).toHaveLength(0);
  const requests = calls.length;
  await panel.getByRole('button', { name: '过去 7 天' }).click();
  await expect(dates.first()).toHaveAttribute('datetime', '2026-12-13');
  await expect(dates.last()).toHaveAttribute('datetime', '2026-12-19');
  await expect(panel.getByText('2 次观测')).toBeVisible();
  await expect(panel).toContainText('METAR ZSSS');
  await expect(panel.getByText('暂无记录')).toHaveCount(6);
  expect(files).toEqual(['https://data.meteostat.net/hourly/2026/58367.csv.gz']);
  await expect(panel).not.toContainText('-55°');
  expect(calls.length).toBe(requests);
  await cities.getByRole('button', { name: '北京' }).click();
  await expect(weather).toContainText('-6°');
  await expect(panel).toContainText('-6°');
  await expect(panel.getByText('暂无记录')).toHaveCount(7);
  await expect(dates).toHaveCount(7);
  expect(calls.length).toBe(requests);
  await panel.getByRole('button', { name: '切换城市' }).click();
  await picker.getByRole('button', { name: '取消收藏北京' }).click();
  await page.keyboard.press('Escape');
  await expect(cities.getByRole('button')).toHaveCount(1);
  await expect(dates.first()).toHaveAttribute('datetime', '2026-12-13');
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
  await page.route('https://charts.test/**', (route) =>
    route.fulfill({ json: { data: [{ title: 'Demo', url: 'https://example.org/' }] } }),
  );
  const hot = await showWidget(page, 'hot');
  await page.evaluate(() => {
    const sources = ['weibo', 'zhihu', 'baidu', 'toutiao', 'bilibili', 'douyin', 'juejin', 'sspai'];
    localStorage['lifetab:data'] = JSON.stringify({
      version: 1,
      state: { hot: { api: 'https://charts.test', sources } },
    });
  });
  await page.reload();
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

test('一言的回看、收藏与卡片同步，收藏可跨刷新保留', async ({ page, errors }) => {
  let count = 0;
  page.on('request', (req) => {
    if (req.url().includes('hitokoto.cn')) count++;
  });
  const card = await showWidget(page, 'quote');
  await expect(card).toContainText('山中何事');
  await card.getByRole('button', { name: '收藏这句', exact: true }).click();
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '一言' });
  const quote = panel.locator('blockquote');
  await expect(quote).toContainText('山中何事');
  await panel.getByRole('button', { name: '换一句' }).click();
  await expect(quote).toContainText('行到水穷处');
  await expect(card).toContainText('行到水穷处');
  await panel.getByRole('button', { name: '上一句' }).click();
  await expect(quote).toContainText('山中何事');
  await panel.getByRole('button', { name: '换一句' }).click();
  await expect(quote).toContainText('行到水穷处');

  await page.reload();
  await expect(card).toContainText('竹杖芒鞋');
  await card.locator('.wskin').press('Enter');
  await panel.getByRole('button', { name: /^山中何事/ }).click();
  await expect(card).toContainText('山中何事');
  await panel.getByRole('button', { name: '取消收藏这句', exact: true }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(0);
  expect(count).toBe(0);
  expect(errors).toEqual([]);
});

test('待办卡片标星、今日筛选、折叠完成项和快速改期', async ({ page, errors }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T10:00:00+08:00'));
  const card = await showWidget(page, 'todo');
  const input = card.locator('input');
  await card.getByRole('button', { name: '添加', exact: true }).click();
  await expect(input).toBeFocused();
  await input.fill('今天 开会');
  await input.press('Enter');
  const task = card.getByRole('listitem').filter({ hasText: '开会' });
  await task.hover();
  await task.getByRole('button', { name: '标为重要' }).click();
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '待办' });
  const done = panel.getByRole('button', { name: '已完成 1 项' });
  await done.click();
  await expect(done).toHaveAttribute('aria-expanded', 'false');
  await panel.getByRole('button', { name: '重要', exact: true }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await panel.getByRole('button', { name: '今天', exact: true }).click();
  await expect(panel.getByRole('listitem').getByRole('textbox')).toHaveValue('开会');
  await panel.getByRole('button', { name: '安排日期' }).click();
  await panel.getByRole('button', { name: '下周一' }).click();
  await panel.getByRole('button', { name: '保存', exact: true }).click();
  await expect(panel).toContainText('今天没有待完成的任务');
  await panel.getByRole('button', { name: '重要', exact: true }).click();
  await expect(panel.getByRole('button', { name: '安排日期' })).toHaveAttribute(
    'title',
    '2026-12-21',
  );
  expect(errors).toEqual([]);
});

test('GitHub 榜单按语言和简介筛选，保留原排名并和首页同步稍后读', async ({ page, errors }) => {
  await page.route('https://api.github.com/search/repositories?**', (route) =>
    route.fulfill({
      json: {
        items: ['Rust', 'Python', 'Python'].map((language, i) => ({
          full_name: 'demo/repo' + i,
          language,
          stargazers_count: 100,
          description: i === 2 ? 'Toolbox' : 'Code',
        })),
      },
    }),
  );
  const card = await showWidget(page, 'trending');
  await card.getByRole('button', { name: '加入稍后读' }).last().click();
  await card.getByRole('button', { name: '展开' }).click();
  const panel = page.getByRole('dialog', { name: 'GitHub 新星' });
  await panel.getByRole('button', { name: 'Python' }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(2);
  await panel.getByRole('searchbox').fill('toolbox');
  const row = panel.getByRole('listitem');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('3demo/repo2');
  await row.getByRole('button', { name: '从稍后读移除' }).click();
  await expect(card.getByRole('button', { name: '加入稍后读' })).toHaveCount(3);
  await panel.getByRole('searchbox').fill('no match');
  await panel.getByRole('button', { name: '清除筛选' }).click();
  await expect(row).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('番茄钟分模式记住时长，暂停和重复点击当前模式不丢进度', async ({ page, errors }) => {
  const card = await showWidget(page, 'pomodoro');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '番茄钟' });
  const action = (name: string) => panel.getByRole('button', { name, exact: true });
  await action('45 分钟').click();
  await expect(card).toContainText('45:00');
  await action('短休息').click();
  await action('自定义时长').click();
  const number = panel.getByRole('spinbutton');
  await number.fill('181');
  await action('保存').click();
  await expect(number).toBeVisible();
  await number.fill('7');
  await action('保存').click();
  await expect(card).toContainText('07:00');
  await page.clock.setFixedTime(new Date('2026-12-16T09:00:00+08:00'));
  await action('开始').click();
  await page.clock.setFixedTime(new Date('2026-12-16T09:01:15+08:00'));
  await action('暂停').click();
  await expect(card).toContainText('05:45');
  await action('短休息').click();
  await expect(action('专注')).toBeDisabled();
  await page.reload();
  await card.locator('.wskin').press('Enter');
  await expect(panel).toContainText('05:45');
  await action('继续').click();
  await expect(card).toContainText('05:45');
  await action('重置').click();
  await action('专注').click();
  await expect(card).toContainText('45:00');
  await page.reload();
  await card.locator('.wskin').press('Enter');
  await action('短休息').click();
  await expect(card).toContainText('07:00');
  const history = panel.getByRole('region', { name: '专注记录' });
  await history.getByRole('button').last().press('ArrowUp');
  await expect(history.getByRole('button', { pressed: true })).toHaveAccessibleName(
    /2026年12月15日/,
  );
  expect(errors).toEqual([]);
});

test('便签列表、选区转待办及撤销不会改动原文，横线和颜色独立保存', async ({ page, errors }) => {
  const card = await showWidget(page, 'notes');
  await card.getByRole('button', { name: '便签颜色' }).click();
  await card.getByRole('button', { name: /薄荷绿/ }).click();
  await card.getByRole('button', { name: '展开' }).click();
  const panel = page.getByRole('dialog', { name: '便签' });
  const editor = panel.getByRole('textbox');
  await expect(panel.getByRole('button', { name: /薄荷绿/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await panel.getByRole('button', { name: '切换横线' }).click();
  await editor.fill('清单');
  await editor.press('Enter');
  await panel.getByRole('button', { name: '项目符号' }).click();
  await page.keyboard.insertText('带相机');
  await editor.press('Enter');
  await page.keyboard.insertText('带雨伞');
  const text = '清单\n• 带相机\n• 带雨伞';
  await expect(editor).toHaveValue(text);
  for (let n = 0; n < 3; n++) await editor.press('Shift+ArrowLeft');
  await expect(panel.getByRole('button', { name: '复制选中内容' })).toBeVisible();
  await panel.getByRole('button', { name: '转为待办' }).click();
  const first = () =>
    page.evaluate(() => JSON.parse(localStorage['lifetab:data']).state.todos[0].text);
  await expect.poll(first).toBe('带雨伞');
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect.poll(first).not.toBe('带雨伞');
  await expect(editor).toHaveValue(text);
  await page.reload();
  await expect(card.getByRole('textbox')).toHaveValue(text);
  await expect(card.getByRole('textbox')).toHaveCSS('background-image', 'none');
  expect(errors).toEqual([]);
});

test('天气服务失败后刷新页面不重复请求，手动重试可立即恢复', async ({ page, errors }) => {
  let calls = 0;
  await page.route(metUrl, (route) => {
    if (++calls === 1) return route.abort();
    return route.fulfill({
      json: metResponse(18),
    });
  });
  const card = await showWidget(page, 'weather');
  await expect(card).toContainText('天气暂不可用');
  await page.reload();
  await expect(card).toContainText('天气暂不可用');
  expect(calls).toBe(1);
  await card.getByRole('button', { name: '重试' }).click();
  await expect(card).toContainText('18°');
  await page.reload();
  await expect(card).toContainText('18°');
  expect(calls).toBe(2);
  expect(errors).toEqual([]);
});

test('两个页面同时加载天气只向上游请求一次', async ({ page, context, errors }) => {
  let calls = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const serve = async (route: import('@playwright/test').Route) => {
    calls++;
    await gate;
    await route.fulfill({
      json: metResponse(19),
    });
  };
  await page.route(metUrl, serve);
  const first = await showWidget(page, 'weather');
  await expect.poll(() => calls).toBe(1);
  const second = await context.newPage();
  try {
    await second.route(/^(?!http:\/\/localhost)/, (r) => r.abort());
    await second.route(metUrl, serve);
    await second.goto('/');
    await expect
      .poll(() =>
        second.evaluate(async () =>
          (await navigator.locks.query()).pending?.some((l) => l.name?.includes('lifetab:met-v1:')),
        ),
      )
      .toBe(true);
    release();
    await expect(first).toContainText('19°');
    await expect(second.locator('[data-tile-id="weather"]')).toContainText('19°');
    expect(calls).toBe(1);
    expect(errors).toEqual([]);
  } finally {
    release();
    await second.close();
  }
});

test('离线城市库支持拼音、中文和英文，输入不发送网络请求', async ({ page, errors }) => {
  const requests: string[] = [];
  page.on('request', (r) => {
    if (r.url().startsWith('https:')) requests.push(r.url());
  });
  await page.route(metUrl, (r) => r.fulfill({ json: metResponse(18) }));
  const card = await showWidget(page, 'weather');
  await card.getByRole('button', { name: '北京', exact: true }).click();
  const d = page.getByRole('dialog', { name: '天气城市' });
  const field = d.getByPlaceholder(/搜索城市/);
  const count = requests.length;
  for (const [text, name] of [
    ['ningbo', '宁波'],
    ['厦门市', '厦门'],
    ['Paris', '巴黎'],
    ['浦东', '浦东新区'],
  ]) {
    await field.fill(text);
    await expect(d.getByRole('button', { name: new RegExp('^' + name) }).first()).toBeVisible();
  }
  expect(requests.length).toBe(count);
  await d
    .getByRole('button', { name: /^浦东新区/ })
    .first()
    .click();
  await expect(card).toContainText('浦东新区');
  await expect.poll(() => requests.length).toBe(count + 1);
  expect(requests.every((url) => url.startsWith('https://api.met.no/'))).toBe(true);
  expect(errors).toEqual([]);
});

test('首次从天气进入选城只复用一个弹窗，支持键盘选城与返回', async ({ page, errors }) => {
  await page.route(metUrl, (r) => r.fulfill({ json: metResponse(18) }));
  const card = await showWidget(page, 'weather');
  await card.getByText('7 天', { exact: true }).click();
  const dialog = page.getByRole('dialog');
  const change = dialog.getByRole('button', { name: '切换城市' });
  await expect(change).toBeVisible();
  const original = await dialog.elementHandle();
  await change.click();
  const field = dialog.getByPlaceholder(/搜索城市/);
  await expect(field).toBeFocused();
  const sameDialog = () => dialog.evaluate((current, first) => current === first, original);
  expect(await sameDialog()).toBe(true);
  await field.fill('ningbo');
  await expect(dialog.getByRole('button', { name: /^宁波/ }).first()).toBeVisible();
  await field.press('Escape');
  await expect(field).toHaveValue('');
  await field.press('Escape');
  await expect(change).toBeFocused();
  expect(await sameDialog()).toBe(true);
  await change.click();
  await field.fill('厦门市');
  const city = dialog.getByRole('button', { name: /^厦门/ }).first();
  await expect(city).toBeVisible();
  await field.press('ArrowDown');
  await expect(city).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(field).toBeFocused();
  await field.press('Enter');
  await expect(card).toContainText('厦门');
  await expect(change).toBeFocused();
  expect(await sameDialog()).toBe(true);
  await change.click();
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});
