// 从隔离的 Chromium 配置和实际的 MV3 构建截图，所有联网组件只读演示数据。
import { chromium } from '@playwright/test';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const out = resolve('store/assets');
const temp = await mkdtemp(join(tmpdir(), 'perch-store-'));
const ext = join(temp, 'extension');
const date = '2026-04-18T10:24:00+08:00';
// 演示用户已连接中文榜单后的样子，键名与 src/lib/siteAccess.ts 一致
const charts = 'https://uapis.cn/';
const approved =
  'lifetab:approved:' + charts + '*:' + createHash('sha256').update(charts).digest('base64');
async function feed(route) {
  const url = route.request().url();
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
        type: new URL(url).searchParams.get('type'),
        list: [
          '春日赏花地图上线',
          '城市里的小众周末路线',
          '今天一起看流星雨',
          '春天的第一份书单',
        ].map((title, i) => ({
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
  if (url.startsWith('https://api.github.com/search/repositories?'))
    return route.fulfill({
      json: {
        items: ['example/field-notes', 'example/sky', 'example/timer', 'example/reader'].map(
          (full_name, i) => ({
            full_name,
            language: 'TypeScript',
            stargazers_count: [468, 317, 192, 154][i],
          }),
        ),
      },
    });
  if (url.startsWith('https://api.frankfurter.dev/'))
    return route.fulfill({
      json: {
        base: new URL(url).searchParams.get('base'),
        date: '2026-04-17',
        rates: { CNY: 7, EUR: 0.9, JPY: 150, HKD: 7.8, GBP: 0.8, USD: 1 },
      },
    });
  // 虚构的示例，不使用真实报道
  if (url.startsWith('https://aihot.news/')) {
    const zh = url.includes('lang=zh');
    const titles = zh
      ? [
          '示例：小模型在笔记本上离线整理会议纪要',
          '示例：开源语音工具新增多语言字幕',
          '示例：用一周时间搭建个人知识库',
          '示例：图像模型的提示词入门指南',
        ]
      : [
          'Demo: small models take meeting notes offline',
          'Demo: open speech tool adds live captions',
          'Demo: build a personal wiki in one week',
          'Demo: a beginner guide to image prompts',
        ];
    return route.fulfill({
      json: {
        items: titles.map((title, i) => ({
          title,
          links: { story: 'https://example.org/story/' + i },
          source: { name: zh ? '示例来源' : 'Demo source' },
          publishedAt: new Date(Date.parse(date) - (i * 2 + 1) * 3600000).toISOString(),
        })),
      },
    });
  }
  return route.abort();
}
// site 为 true 时拍官网用的高清图，其余为商店要求的 1280 × 800
async function desktop(language, site = false) {
  const dir = join(out, language);
  await mkdir(dir, { recursive: true });
  const zh = language === 'zh_CN';
  const locale = zh ? 'zh-CN' : 'en-US';
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    locale,
    timezoneId: 'Asia/Shanghai',
    viewport: site ? { width: 1440, height: 765 } : { width: 1280, height: 800 },
    deviceScaleFactor: site ? 1.6 : 1,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, `--lang=${locale}`],
  });
  try {
    const worker = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
    const url = 'chrome-extension://' + new URL(worker.url()).host + '/newtab.html';
    await ctx.clock.install({ time: new Date(date) });
    await ctx.route(/^https?:/, feed);
    const modes = ['home', 'widgets', 'work', 'search', 'minimal'];
    if (site) modes.push('focus');
    for (const [index, mode] of modes.entries()) {
      const p = await ctx.newPage();
      p.setDefaultTimeout(7000);
      p.on('pageerror', (error) => console.log(error.message));
      await p.addInitScript(
        ({ mode, zh, charts, approved }) => {
          if (globalThis.location.protocol !== 'chrome-extension:') return;
          globalThis.localStorage.clear();
          globalThis.localStorage.setItem('lifetab:onboarded', '1');
          globalThis.localStorage.setItem(approved, '1');
          globalThis.chrome.permissions.contains = async (p) => p.origins?.[0] === charts + '*';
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
        { mode, zh, charts, approved },
      );
      await p.goto(url);
      await p.bringToFront();
      await p.locator('.search-bar').waitFor();
      await p.waitForTimeout(850);
      if (mode === 'work' || mode === 'focus') {
        await p.keyboard.press('Alt+ArrowDown');
        await p.waitForSelector('[data-page=active] .pomo-card');
        if (mode === 'focus') {
          await p.waitForTimeout(500);
          await p.locator('[data-page=active] .pomo-card').click({ position: { x: 12, y: 12 } });
          await p.getByRole('dialog').first().waitFor();
        }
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
      if (site) {
        const dialog = ['widgets', 'search', 'focus'].includes(mode);
        const target = dialog ? p.getByRole('dialog').first() : p;
        await saveWebp(ctx, await target.screenshot({ animations: 'disabled' }), mode);
      } else
        await p.screenshot({
          animations: 'disabled',
          path: join(dir, `0${index + 1}-${mode}.png`),
        });
      await p.close();
      console.log(language, mode);
    }
  } finally {
    await ctx.close();
  }
}
/** 用浏览器自带的编码器转成 WebP，不增加依赖 */
async function saveWebp(ctx, png, name) {
  const p = await ctx.newPage();
  const data = await p.evaluate(
    async (src) => {
      const img = new globalThis.Image();
      img.src = src;
      await img.decode();
      const canvas = globalThis.document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d').drawImage(img, 0, 0);
      return canvas.toDataURL('image/webp', 0.9);
    },
    'data:image/png;base64,' + png.toString('base64'),
  );
  await writeFile(join('site/images', name + '.webp'), Buffer.from(data.split(',')[1], 'base64'));
  await p.close();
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
  await desktop('zh_CN', true);
} finally {
  await rm(temp, { recursive: true, force: true });
}
