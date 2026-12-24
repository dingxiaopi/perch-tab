import type { Page } from '@playwright/test';
import { expect, ready, test } from './fixtures';

const at = (day: string, time = '12:00') => new Date(`2026-12-${day}T${time}:00+08:00`).getTime();
const todo = (id: string, text: string, p: object = {}) => ({
  id,
  text,
  done: false,
  createdAt: 1,
  ...p,
});

const DATA = {
  todos: [
    todo('trip', '准备年会', {
      due: '2026-12-25',
      steps: [
        { id: 's1', text: '订场地', done: true },
        { id: 's2', text: '写主持稿', done: false },
        { id: 's3', text: '确认名单', done: false },
      ],
    }),
    todo('tax', '报销差旅', { due: '2026-12-18' }),
    todo('gym', '去健身房', { due: '2026-12-24', repeat: 'weekly' }),
    todo('d1', '发布 0.9.11', { done: true, doneAt: at('21') }),
    todo('d2', '回复审核邮件', { done: true, doneAt: at('21', '18:00') }),
    todo('d3', '整理素材清单', { done: true, doneAt: at('23') }),
    todo('d4', '上周的事', { done: true, doneAt: at('16') }),
    todo('d5', '没有完成时间的旧任务', { done: true }),
  ],
  focusLog: {
    '2026-12-16': { count: 1, minutes: 25 },
    '2026-12-21': { count: 2, minutes: 50, projects: { p: 50 } },
    '2026-12-22': { count: 4, minutes: 100, projects: { p: 75 } },
    '2026-12-24': { count: 1, minutes: 25 },
  },
  widgetData: {
    habit: {
      cards: {
        habit: {
          items: [
            { id: 'h1', name: '读书', days: ['2026-12-21', '2026-12-22', '2026-12-24'] },
            { id: 'h2', name: '跑步', days: ['2026-12-22'] },
          ],
        },
      },
    },
  },
};

async function desk(page: Page, items: string[][], data: object = DATA, settings: object = {}) {
  await page.clock.setFixedTime(new Date('2026-12-24T20:00:00+08:00'));
  await ready(page);
  await page.evaluate(
    ([items, data, settings, at]) => {
      const saved = JSON.parse(localStorage['lifetab:desktop']);
      saved.state.groups[0].items = items.map(([id, kind, size]) => ({
        id,
        type: 'widget',
        kind,
        size,
      }));
      localStorage['lifetab:desktop'] = JSON.stringify(saved);
      localStorage['lifetab:data'] = JSON.stringify({ version: 1, state: data });
      const s = JSON.parse(localStorage['lifetab:settings']);
      Object.assign(s.state, settings);
      localStorage['lifetab:settings'] = JSON.stringify(s);
      localStorage['lifetab:projects'] = JSON.stringify({
        version: 1,
        state: {
          items: [
            {
              id: 'p',
              name: '栖点上架',
              next: '',
              links: [],
              updatedAt: 1,
              log: [{ at, text: '商店截图已经换好' }],
            },
          ],
        },
      });
    },
    [items, data, settings, at('23')] as const,
  );
  await page.reload();
}
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage['lifetab:data']).state);

test('子任务：勾选、改名、粘贴清单、删除撤销，卡片显示进度，刷新后保留', async ({
  page,
  errors,
}) => {
  await desk(page, [
    ['todo', 'todo', '4x2'],
    ['small', 'todo', '2x2'],
    ['tall', 'todo', '2x4'],
  ]);
  const card = page.locator('[data-tile-id="todo"]');
  await expect(card.getByRole('listitem').filter({ hasText: '准备年会' })).toContainText('1/3');
  await expect(page.locator('[data-tile-id="tall"]')).toContainText('1/3');
  await page.waitForTimeout(process.env.SHOTS ? 900 : 0);
  await shot(page, 'todo-cards');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '待办' });
  const toggle = panel.getByRole('button', { name: '子任务已完成 1/3' });
  await toggle.click();
  const steps = panel.getByRole('list', { name: '子任务' });
  await steps.getByRole('button', { name: '完成子任务「写主持稿」' }).click();
  await expect(panel.getByRole('button', { name: '子任务已完成 2/3' })).toBeVisible();

  const text = steps.getByRole('textbox', { name: '子任务内容' });
  await text.nth(2).fill('确认嘉宾名单');
  await text.nth(2).press('Enter');
  const add = panel.getByRole('textbox', { name: '添加子任务，可粘贴多行' });
  await add.fill('买奖品');
  await add.press('Enter');
  await expect(add).toHaveValue('');
  await add.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text', '- [ ] 彩排\n2. 拍照\n\n');
    el.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
    );
  });
  await expect(text).toHaveCount(6);
  await steps.getByRole('listitem').first().hover();
  await steps.getByRole('button', { name: '删除子任务「订场地」' }).click();
  await expect(text).toHaveCount(5);
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect(text.first()).toHaveValue('订场地');
  await expect(panel).toHaveCSS('opacity', '1');
  await shot(page, 'todo-steps');

  // 没有子任务的任务展开后可以直接输入
  await panel.getByRole('button', { name: '子任务', exact: true }).first().click();
  await expect(add.last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(card.getByRole('listitem').filter({ hasText: '准备年会' })).toContainText('2/6');
  await page.reload();
  await expect(card.getByRole('listitem').filter({ hasText: '准备年会' })).toContainText('2/6');
  expect((await saved(page)).todos[0].steps.map((x: { text: string }) => x.text)).toEqual([
    '订场地',
    '写主持稿',
    '确认嘉宾名单',
    '买奖品',
    '彩排',
    '拍照',
  ]);
  expect(errors).toEqual([]);
});

test('每周回顾：汇总本周，翻看上周，写小结，移动未完成的任务，复制周报', async ({
  page,
  errors,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await desk(page, [
    ['review', 'review', '4x2'],
    ['small', 'review', '2x2'],
    ['habit', 'habit', '2x2'],
  ]);
  const card = page.locator('[data-tile-id="review"]');
  for (const text of ['3 项', '2 小时 55 分', '4 次']) {
    await expect(card).toContainText(text);
    await expect(page.locator('[data-tile-id="small"]')).toContainText(text);
  }
  await page.waitForTimeout(process.env.SHOTS ? 900 : 0);
  await shot(page, 'review-cards');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '每周回顾' });
  await expect(panel).toContainText('12月21日 – 12月27日');
  await expect(panel).toContainText('前一周 25 分钟');
  const tasks = panel.getByRole('region', { name: '完成的待办' });
  await expect(tasks).toContainText('回复审核邮件');
  await expect(tasks).not.toContainText('上周的事');
  await expect(panel.getByRole('region', { name: '专注的项目' })).toContainText('2 小时 5 分');
  await expect(panel.getByRole('region', { name: '项目进展' })).toContainText('商店截图已经换好');
  await expect(panel.getByRole('region', { name: '习惯' })).toContainText('3/7 天');
  await expect(panel.getByRole('button', { name: '后一周' })).toBeDisabled();

  const note = panel.getByRole('textbox', { name: '这周小结' });
  await note.fill('这周节奏不错');
  await expect(panel).toHaveCSS('opacity', '1');
  await shot(page, 'review-panel');
  await panel.getByRole('button', { name: '复制周报' }).click();
  await expect(panel.getByRole('button', { name: '已复制' })).toBeVisible();
  const report = await page.evaluate(() => navigator.clipboard.readText());
  expect(report).toContain('# 每周回顾 · 12月21日 – 12月27日');
  expect(report).toContain('这周节奏不错');
  expect(report).toContain('  - 整理素材清单');

  // 重复任务不在列表里，移动后可以撤销
  const open = panel.getByRole('region', { name: '还没完成' });
  await expect(open.getByRole('listitem')).toHaveCount(2);
  await expect(open).not.toContainText('去健身房');
  await open.getByRole('button', { name: '全部移到下周' }).click();
  await expect(open).toHaveCount(0);
  await expect
    .poll(async () => (await saved(page)).todos.slice(0, 3).map((x: { due: string }) => x.due))
    .toEqual(['2026-12-28', '2026-12-28', '2026-12-24']);
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect(open.getByRole('listitem')).toHaveCount(2);

  await panel.getByRole('button', { name: '前一周' }).click();
  await expect(tasks).toContainText('上周的事');
  await expect(note).toHaveValue('');
  await expect(open).toHaveCount(0);
  await expect(panel.getByRole('button', { name: '前一周' })).toBeDisabled();
  await note.fill('上周的小结');
  await panel.getByRole('button', { name: '后一周' }).click();
  await expect(note).toHaveValue('这周节奏不错');
  await expect
    .poll(async () => (await saved(page)).widgetData.review.shared.notes)
    .toEqual({ '2026-12-21': '这周节奏不错', '2026-12-14': '上周的小结' });
  await page.reload();
  await card.locator('.wskin').press('Enter');
  await expect(note).toHaveValue('这周节奏不错');
  expect(errors).toEqual([]);
});

test('清除已完成的待办后，回顾仍保留记录，也可以把记录删掉', async ({ page, errors }) => {
  await desk(page, [
    ['todo', 'todo', '2x2'],
    ['review', 'review', '4x2'],
  ]);
  await page.locator('[data-tile-id="todo"] .wskin').press('Enter');
  await page.getByRole('button', { name: '清除已完成' }).click();
  await page.keyboard.press('Escape');
  const card = page.locator('[data-tile-id="review"]');
  await expect(card).toContainText('3 项');
  await expect.poll(async () => (await saved(page)).todos.length).toBe(3);
  await page.reload();
  await expect(card).toContainText('3 项');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '每周回顾' });
  await expect(panel).toContainText('回复审核邮件');
  // 旧任务没有完成时间，不计入
  await panel.getByRole('button', { name: '删除已清除待办的记录（4）' }).click();
  await expect(panel).toContainText('这一周没有完成记录');
  await page.getByRole('status').getByRole('button', { name: '撤销' }).last().click();
  await expect(panel).toContainText('回复审核邮件');
  expect(errors).toEqual([]);
});

test('每周回顾可以从「今日」打开，窄屏不横向溢出', async ({ page, errors }) => {
  await desk(page, [['habit', 'habit', '2x2']]);
  await page.getByRole('button', { name: '今日', exact: true }).first().click();
  const today = page.getByRole('dialog');
  await expect(today).toHaveCSS('opacity', '1');
  await shot(page, 'today');
  await page.getByRole('button', { name: '每周回顾' }).click();
  const panel = page.getByRole('dialog', { name: '每周回顾' });
  await expect(panel).toContainText('本周');
  // 打开时不抢占输入框，手机上不会弹出键盘
  await expect(panel.locator('[data-autofocus]')).toBeFocused();
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(panel).toHaveCSS('opacity', '1');
  await shot(page, 'review-phone');
  expect(
    await panel.evaluate((el) =>
      [...el.querySelectorAll('*')].every((x) => x.getBoundingClientRect().right <= innerWidth + 1),
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test('没有任何记录时，每周回顾不报错也不能往回翻', async ({ page, errors }) => {
  await desk(page, [['review', 'review', '2x2']], { todos: [] }, { theme: 'dark', language: 'en' });
  await page.locator('[data-tile-id="review"] .wskin').press('Enter');
  const panel = page.getByRole('dialog');
  await expect(panel.getByRole('table')).toBeVisible();
  await expect(panel).toHaveCSS('opacity', '1');
  await shot(page, 'review-empty');
  await expect(panel.getByRole('columnheader')).toHaveCount(7);
  expect(errors).toEqual([]);
});
