import { expect, ready, test } from './fixtures';
import type { Page } from '@playwright/test';

async function desk(page: Page, items: [string, string][]) {
  await ready(page);
  await page.evaluate((items) => {
    const saved = JSON.parse(localStorage['lifetab:desktop']);
    saved.state.groups[0].items = items.map(([kind, size]) => ({
      id: `${kind}-${size}`,
      type: 'widget',
      kind,
      size,
    }));
    localStorage['lifetab:desktop'] = JSON.stringify(saved);
  }, items);
  await page.reload();
}
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};

test('翻译：本机翻译、自动换方向、语言包进度，失败时可去网页翻译', async ({ page, errors }) => {
  await page.addInitScript(() => {
    const calls: object[] = [];
    Object.assign(window, {
      calls,
      Translator: {
        availability: ({ targetLanguage }: { targetLanguage: string }) =>
          Promise.resolve(targetLanguage === 'th' ? 'unavailable' : 'downloadable'),
        create: async ({ monitor, ...pair }: { monitor: (m: EventTarget) => void }) => {
          calls.push(pair);
          const m = new EventTarget();
          monitor(m);
          m.dispatchEvent(Object.assign(new Event('downloadprogress'), { loaded: 0.42 }));
          await new Promise((r) => setTimeout(r, 400));
          return { translate: (text: string) => Promise.resolve('[译] ' + text) };
        },
      },
    });
  });
  await desk(page, [
    ['translate', '4x2'],
    ['translate', '2x2'],
  ]);
  const card = page.locator('[data-tile-id="translate-4x2"]');
  const input = card.getByRole('textbox');
  const result = card.getByRole('status', { name: '译文' });
  await input.fill('hello');
  await input.press('Enter');
  await expect(result).toContainText('正在下载语言包 42%');
  await expect(result).toHaveText('[译] hello');
  await input.fill('你好');
  await input.press('Enter');
  await expect(result).toHaveText('[译] 你好');
  expect(await page.evaluate(() => (window as unknown as { calls: object[] }).calls)).toEqual([
    { sourceLanguage: 'en', targetLanguage: 'zh' },
    { sourceLanguage: 'zh', targetLanguage: 'en' },
  ]);
  await shot(page, 'translate-card');

  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '翻译' });
  await expect(panel.getByRole('textbox')).toHaveValue('你好');
  await panel.getByLabel('译文语言').selectOption('th');
  await panel.getByRole('button', { name: '翻译', exact: true }).click();
  await expect(panel.getByRole('status', { name: '译文' })).toContainText('暂不支持');
  await expect(panel.getByRole('link', { name: '用 Google 翻译' })).toHaveAttribute(
    'href',
    /translate\.google\.com.*tl=th.*text=%E4%BD%A0%E5%A5%BD/,
  );
  await expect(panel).toHaveCSS('opacity', '1');
  await shot(page, 'translate-panel');
  // 原文和译文都不写入存储
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('你好');
  expect(errors).toEqual([]);
});

test('翻译：语言包就绪时停下打字自动翻译，语言不会选成两边相同', async ({ page, errors }) => {
  await page.addInitScript(() =>
    Object.assign(window, {
      Translator: {
        availability: () => Promise.resolve('available'),
        create: ({ targetLanguage }: { targetLanguage: string }) =>
          Promise.resolve({
            translate: (text: string) => Promise.resolve(`[${targetLanguage}] ${text}`),
          }),
      },
    }),
  );
  await desk(page, [['translate', '4x2']]);
  const card = page.locator('[data-tile-id="translate-4x2"]');
  const result = card.getByRole('status', { name: '译文' });
  await card.getByRole('textbox').pressSequentially('안녕');
  await expect(result).toHaveText('[zh] 안녕');
  await card.getByLabel('译文语言').selectOption('ja');
  await expect(result).toHaveText('[ja] 안녕');
  await card.getByLabel('原文语言').selectOption('ja');
  await expect(card.getByLabel('译文语言')).not.toHaveValue('ja');
  await card.getByLabel('原文语言').selectOption('ko');
  await card.getByRole('button', { name: '交换语言' }).click();
  await expect(card.getByLabel('译文语言')).toHaveValue('ko');
  await shot(page, 'translate-auto');
  expect(errors).toEqual([]);
});

test('翻译：浏览器没有内置翻译时给出说明', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, 'Translator'));
  await desk(page, [['translate', '4x2']]);
  const card = page.locator('[data-tile-id="translate-4x2"]');
  await card.getByRole('textbox').fill('hello');
  await card.getByTitle('翻译', { exact: true }).click();
  await expect(card).toContainText('没有内置翻译');
});

test('二维码：输入链接即生成，可下载，刷新后保留', async ({ page, errors }) => {
  await desk(page, [
    ['qrcode', '4x2'],
    ['qrcode', '2x2'],
  ]);
  const small = page.locator('[data-tile-id="qrcode-2x2"]');
  await expect(small).toContainText('输入链接');
  await page
    .locator('[data-tile-id="qrcode-4x2"]')
    .getByRole('textbox')
    .fill('https://a.test/中文');
  await expect(small.getByRole('img')).toBeVisible();
  await shot(page, 'qr-card');
  await page.reload();
  await small.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '二维码' });
  const input = panel.getByRole('textbox', { name: '链接或文字' });
  await expect(input).toHaveValue('https://a.test/中文');
  const image = panel.getByRole('img');
  const plain = await image.getAttribute('src');
  await panel.getByRole('button', { name: '圆点' }).click();
  await panel.getByRole('button', { name: '海蓝' }).click();
  await panel.getByRole('textbox', { name: '中心文字' }).fill('栖点标签');
  await panel.getByRole('textbox', { name: '中心文字' }).press('Enter');
  await expect(panel.getByRole('textbox', { name: '中心文字' })).toHaveValue('栖点');
  await expect(image).not.toHaveAttribute('src', plain!);
  const download = page.waitForEvent('download');
  await panel.getByRole('button', { name: '下载图片' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('qrcode.png');
  if (process.env.SHOTS) await file.saveAs(process.env.SHOTS + '/qr-real.png');
  await expect(panel).toHaveCSS('opacity', '1');
  await shot(page, 'qr-panel');
  await input.fill('中'.repeat(1000));
  await expect(panel).toContainText('内容太长');
  await expect(panel.getByRole('button', { name: '下载图片' })).toBeDisabled();
  expect(errors).toEqual([]);
});

test('计算器：点击和键盘都能算，除号不会打开搜索', async ({ page, errors }) => {
  await desk(page, [
    ['calculator', '2x2'],
    ['calculator', '2x4'],
  ]);
  const card = page.locator('[data-tile-id="calculator-2x2"]');
  const value = card.getByLabel('算式');
  for (const key of ['7', '×', '6', '等于'])
    await card.getByRole('button', { name: key, exact: true }).click();
  await expect(value).toHaveText('42');
  await page.keyboard.press('/');
  await page.keyboard.press('4');
  await page.keyboard.press('Enter');
  await expect(value).toHaveText('10.5');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[data-tile-id="calculator-2x4"]').getByLabel('算式')).toHaveText(
    '10.5',
  );
  await shot(page, 'calc-card');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '计算器' });
  await panel.getByRole('button', { name: '清空' }).click();
  await page.keyboard.type('(1+2)*50%');
  await page.keyboard.press('Enter');
  await expect(panel.getByLabel('算式')).toHaveText('1.5');
  await expect(panel.getByRole('region', { name: '最近计算' })).toContainText('42÷4');
  await expect(panel).toHaveCSS('opacity', '1');
  await shot(page, 'calc-panel');
  expect(errors).toEqual([]);
});

test('单位换算：输入、交换、切换类别', async ({ page, errors }) => {
  await desk(page, [
    ['convert', '2x2'],
    ['convert', '4x2'],
  ]);
  const card = page.locator('[data-tile-id="convert-2x2"]');
  await card.getByLabel('数值').fill('10');
  await expect(card.getByLabel('结果')).toHaveText('25.4');
  await card.getByRole('button', { name: '交换单位' }).click();
  await expect(card.getByLabel('结果')).toHaveText('3.937');
  // 卡片裁掉超出的部分，内容必须正好放得下
  expect(
    await card
      .locator('.wcard')
      .evaluate((el) => [el.scrollTop, el.scrollHeight - el.clientHeight]),
  ).toEqual([0, 0]);
  await shot(page, 'convert-card');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '单位换算' });
  await panel.getByRole('button', { name: '重量' }).click();
  await panel.getByLabel('原单位').selectOption('jin');
  await expect(panel.getByRole('button', { name: /千克/ })).toContainText('5');
  await expect(panel).toHaveCSS('opacity', '1');
  await shot(page, 'convert-panel');
  await page.keyboard.press('Escape');
  await expect(card.getByLabel('原单位')).toHaveValue('jin');
  expect(errors).toEqual([]);
});

test('随机密码：复制、换一个、改选项，不写入存储', async ({ page, context, errors }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await desk(page, [
    ['password', '2x2'],
    ['password', '4x2'],
  ]);
  const card = page.locator('[data-tile-id="password-2x2"]');
  const value = card.getByLabel('生成的密码');
  await expect(value).toHaveText(/^\S{16}$/);
  const first = (await value.textContent())!;
  await card.getByRole('button', { name: '复制密码' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(first);
  await card.getByRole('button', { name: '换一个' }).click();
  await expect(value).not.toHaveText(first);
  await shot(page, 'password-card');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '随机密码' });
  await panel.getByRole('switch', { name: '符号' }).click();
  await panel.getByRole('switch', { name: '数字' }).click();
  await expect(panel.getByLabel('生成的密码')).toHaveText(/^[A-Za-z]{16}$/);
  await expect(panel).toHaveCSS('opacity', '1');
  await shot(page, 'password-panel');
  const now = (await panel.getByLabel('生成的密码').textContent())!;
  const saved = await page.evaluate(() => JSON.stringify(localStorage));
  expect(saved).not.toContain(now);
  expect(saved).not.toContain(first);
  expect(errors).toEqual([]);
});

test('文本工具：格式化 JSON、换算时间戳、编解码，内容不写入存储', async ({
  page,
  context,
  errors,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.setFixedTime(new Date('2026-12-22T21:00:05+08:00'));
  await desk(page, [
    ['texttools', '4x2'],
    ['texttools', '2x2'],
  ]);
  const card = page.locator('[data-tile-id="texttools-4x2"]');
  const input = card.getByRole('textbox');
  const result = card.getByRole('group', { name: '结果' });
  const clip = () => page.evaluate(() => navigator.clipboard.readText());
  await input.fill('{"id":1234567890123456789,"secret":[]}');
  await expect(result).toContainText('"id": 1234567890123456789');
  await shot(page, 'text-card');
  await card.getByRole('button', { name: '复制结果' }).click();
  await expect.poll(clip).toBe('{\n  "id": 1234567890123456789,\n  "secret": []\n}');
  await input.fill('{"id":}');
  await expect(result).toContainText('第 1 行');

  await card.getByLabel('工具', { exact: true }).selectOption('time');
  await input.fill('');
  await card.getByRole('button', { name: '复制秒', exact: true }).click();
  await expect.poll(clip).toBe('1797944405');
  await shot(page, 'text-time');
  // 两种尺寸都要完整显示时间
  await expect(page.locator('[data-value]')).toHaveCount(8);
  const cut = await page
    .locator('[data-value]')
    .evaluateAll((els) =>
      els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent),
    );
  expect(cut.filter((x) => !x!.endsWith('Z'))).toEqual([]);

  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '文本工具' });
  await panel.getByRole('button', { name: 'Base64 编码' }).click();
  await panel.getByRole('textbox', { name: '输入或粘贴文字' }).fill('栖点');
  const output = panel.getByRole('textbox', { name: '结果' });
  await expect(output).toHaveValue('5qCW54K5');
  await panel.getByRole('button', { name: '用结果继续处理' }).click();
  await panel.getByRole('button', { name: 'Base64 解码' }).click();
  await expect(output).toHaveValue('栖点');
  await panel.getByRole('button', { name: 'JSON 格式化' }).click();
  await expect(panel.getByRole('alert')).toContainText('JSON 有误');
  await expect(panel).toHaveCSS('opacity', '1');
  await shot(page, 'text-panel');
  await panel.getByRole('button', { name: '字数统计' }).click();
  await expect(panel.getByRole('button', { name: '复制字数' })).toContainText('1');
  await shot(page, 'text-count');
  const saved = await page.evaluate(() => JSON.stringify(localStorage));
  expect(saved).not.toContain('5qCW54K5');
  expect(saved).not.toContain('1234567890123456789');
  expect(errors).toEqual([]);
});

test('计算器长卡的按键是圆的，专注统计的格子是正方形', async ({ page, errors }) => {
  await desk(page, [
    ['calculator', '2x4'],
    ['focus', '2x2'],
    ['focus', '4x2'],
  ]);
  const card = page.locator('[data-tile-id="calculator-2x4"]');
  for (const key of ['1', '2', '×', '7', '等于'])
    await card.getByRole('button', { name: key, exact: true }).click();
  await expect(card.getByLabel('算式')).toHaveText('84');
  const shapes = await page.evaluate(() => {
    const size = (e: Element) => {
      const r = e.getBoundingClientRect();
      return [r.width, r.height, r.right, r.bottom];
    };
    const inside = (id: string, selector: string) => {
      const card = document.querySelector(`[data-tile-id="${id}"] .wcard`)!;
      const [, , right, bottom] = size(card);
      return [...card.querySelectorAll(selector)].map((e) => {
        const [w, h, x, y] = size(e);
        return { skew: Math.abs(w! - h!), out: x! > right! || y! > bottom! };
      });
    };
    return [
      ...inside('calculator-2x4', '.grid.grid-cols-4 button'),
      ...inside('focus-2x2', '[aria-hidden].grid > span'),
      ...inside('focus-4x2', '[aria-hidden].grid > span'),
    ];
  });
  expect(shapes.length).toBeGreaterThan(100);
  expect(shapes.filter((x) => x.skew > 0.6 || x.out)).toEqual([]);
  await shot(page, 'calc-round');
  expect(errors).toEqual([]);
});
