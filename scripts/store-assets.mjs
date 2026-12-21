// 从隔离的 Chromium 配置和实际的 MV3 构建截图，所有联网组件只读演示数据。
import { chromium } from '@playwright/test';
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const out = resolve('store/assets');
const temp = await mkdtemp(join(tmpdir(), 'perch-store-'));
const ext = join(temp, 'extension');
const date = '2026-04-18T10:24:00+08:00';
async function feed(route) {
  const url = route.request().url();
  const titles = [
    '春日赏花地图上线',
    '城市里的小众周末路线',
    '今天一起看流星雨',
    '春天的第一份书单',
  ];
  if (url.includes('api.met.no/'))
    return route.fulfill({
      json: {
        properties: {
          timeseries: Array.from({ length: 48 }, (_, i) => ({
            time: new Date(
              Math.floor(Date.parse(date) / 3600000) * 3600000 + i * 3600000,
            ).toISOString(),
            data: {
              instant: {
                details: {
                  air_temperature: [21, 24, 15][i % 3],
                  relative_humidity: 55,
                  wind_speed: 1.2,
                },
              },
              next_1_hours: {
                summary: { symbol_code: 'partlycloudy_day' },
                details: { precipitation_amount: 0 },
              },
            },
          })),
        },
      },
    });
  if (url.includes('hotboard'))
    return route.fulfill({
      json: {
        type: 'weibo',
        list: titles.map((title, i) => ({
          title,
          url: 'https://example.com/' + i,
          hot_value: ['167万', '102万', '76万', '52万'][i],
        })),
      },
    });
  if (url.includes('hn.algolia'))
    return route.fulfill({
      json: {
        hits: [
          'A field guide to urban birds',
          'Building a tiny reading app',
          'Notes on writing good documentation',
          'Exploring open data on city parks',
        ].map((title, i) => ({ title, objectID: String(i + 1), points: 341 - i * 45 })),
      },
    });
  if (url.includes('github-trending-data'))
    return route.fulfill({
      json: {
        generated_at: date,
        since: 'daily',
        list: ['facebook/react', 'vitejs/vite', 'microsoft/vscode'].map((full_name, i) => ({
          full_name,
          language_color: ['#f1df58', '#378edb', '#529ddd'][i],
          language: 'TypeScript',
          description: '',
          delta_stars: [468, 317, 192][i],
          stars: 12543,
        })),
      },
    });
  return route.abort();
}
async function desktop(language) {
  const dir = join(out, language);
  await mkdir(dir, { recursive: true });
  const zh = language === 'zh_CN';
  const locale = zh ? 'zh-CN' : 'en-US';
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    locale,
    timezoneId: 'Asia/Shanghai',
    viewport: { width: 1280, height: 800 },
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, `--lang=${locale}`],
  });
  try {
    const worker = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
    const url = 'chrome-extension://' + new URL(worker.url()).host + '/newtab.html';
    await ctx.clock.install({ time: new Date(date) });
    await ctx.route(/^https?:/, feed);
    for (const [index, mode] of ['home', 'widgets', 'work', 'search', 'minimal'].entries()) {
      const p = await ctx.newPage();
      p.setDefaultTimeout(7000);
      p.on('pageerror', (error) => console.log(error.message));
      await p.addInitScript(
        ({ mode, zh }) => {
          if (globalThis.location.protocol !== 'chrome-extension:') return;
          globalThis.localStorage.clear();
          globalThis.localStorage.setItem('lifetab:onboarded', '1');
          const settings = {
            language: zh ? 'zh' : 'en',
            theme: 'light',
            minimal: mode === 'minimal',
            wallpaper: {
              type: 'gradient',
              value: mode === 'work' ? 'ocean' : mode === 'minimal' ? 'dusk' : 'tide',
            },
          };
          globalThis.localStorage.setItem(
            'lifetab:settings',
            JSON.stringify({ version: 2, state: settings }),
          );
          const todos = (
            zh
              ? ['确认周末出行计划', '整理读书笔记', '晨跑 3 公里']
              : ['Plan the weekend', 'Review notes', 'Morning run']
          ).map((text, i) => ({
            text,
            id: 't' + i,
            done: i === 2,
            important: i === 0,
            createdAt: Date.now(),
          }));
          globalThis.localStorage.setItem(
            'lifetab:data',
            JSON.stringify({ version: 1, state: { todos } }),
          );
        },
        { mode, zh },
      );
      await p.goto(url);
      await p.bringToFront();
      await p.locator('.search-bar').waitFor();
      await p.waitForTimeout(850);
      if (mode === 'work') {
        await p.keyboard.press('Alt+ArrowDown');
        await p.waitForSelector('[data-page=active] .pomo-card');
      } else if (mode === 'widgets') {
        await p.locator('[data-page=active] .add-tile').click();
        await p.getByRole('menuitem', { name: zh ? '添加组件' : 'Add widget' }).click();
        await p.getByRole('dialog').first().waitFor();
      } else if (mode === 'search') {
        await p.keyboard.press('/');
        await p.getByRole('dialog').locator('input').first().fill('GitHub');
      }
      await p.mouse.move(0, 0);
      await p.waitForTimeout(750);
      if (mode === 'widgets' || mode === 'search') await p.getByRole('dialog').first().waitFor();
      if (mode === 'work') await p.waitForSelector('[data-page=active] .pomo-card');
      await p.waitForFunction(() => !!globalThis.localStorage.getItem('lifetab:snapshot'));
      await p.screenshot({ animations: 'disabled', path: join(dir, `0${index + 1}-${mode}.png`) });
      await p.close();
      console.log(language, mode);
    }
  } finally {
    await ctx.close();
  }
}
async function branding() {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage();
    const icon =
      'data:image/svg+xml;base64,' + (await readFile('src/public/icon.svg')).toString('base64');
    const dawn =
      'data:image/webp;base64,' + (await readFile('site/images/dawn.webp')).toString('base64');
    for (const [name, width, height, size] of [
      ['icon', 128, 128, 96],
      ['small', 440, 280, 114],
      ['marquee', 1400, 560, 214],
    ]) {
      const transparent = name === 'icon';
      await p.setViewportSize({ width, height });
      await p.setContent(
        `<body style="margin:0;display:grid;place-items:center;background:${transparent ? 'transparent' : 'url(' + dawn + ') center center / cover'}"><img style="width:${size}px;filter:${transparent ? 'none' : 'drop-shadow(0 10px 18px #00385240)'}" src="${icon}"></body>`,
      );
      await p.screenshot({ path: join(out, name + '.png'), omitBackground: transparent });
    }
  } finally {
    await browser.close();
  }
}
try {
  await mkdir(out, { recursive: true });
  await cp('.output/chrome-mv3', ext, {
    recursive: true,
    filter: (path) => !path.includes('_metadata'),
  });
  await branding();
  for (const lang of ['zh_CN', 'en']) await desktop(lang);
} finally {
  await rm(temp, { recursive: true, force: true });
}
