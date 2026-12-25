import type { Page } from '@playwright/test';
import { expect, ready, test } from './fixtures';

async function desk(page: Page, items: string[][], settings: object = {}) {
  await page.evaluate(
    ([items, settings]) => {
      const saved = JSON.parse(localStorage['lifetab:desktop']);
      saved.state.groups[0].items = items.map(([id, kind, size]) => ({
        id,
        type: 'widget',
        kind,
        size,
      }));
      localStorage['lifetab:desktop'] = JSON.stringify(saved);
      const s = JSON.parse(localStorage['lifetab:settings']);
      Object.assign(s.state, settings);
      localStorage['lifetab:settings'] = JSON.stringify(s);
    },
    [items, settings] as const,
  );
  await page.reload();
}

const story = (id: string, category = 'ai-models') => ({
  title: '标题 ' + id,
  summary: '摘要 ' + id,
  reason: '理由 ' + id,
  source: { name: 'X：Demo Lab (@demo)' },
  links: { aihot: 'https://aihot.news/items/' + id, original: 'https://example.org/' + id },
  publishedAt: '2026-12-24T00:00:00Z',
  category,
});

test('AI 资讯：切换栏目、按分类和关键词筛选、加入稍后读，断网时显示缓存', async ({
  page,
  errors,
}) => {
  let offline = false;
  const asked: string[] = [];
  await page.route('https://aihot.news/api/v1/**', (route) => {
    if (offline) return route.abort();
    const { pathname, searchParams } = new URL(route.request().url());
    asked.push(pathname.split('/').at(-1) + ':' + searchParams.get('lang'));
    return route.fulfill({
      json: pathname.endsWith('/items')
        ? { items: Array.from({ length: 12 }, (_, i) => story('' + i, i ? 'tip' : 'paper')) }
        : pathname.endsWith('/hot-topics')
          ? { items: [{ ...story('hot'), sourceCount: 3 }] }
          : {
              report: {
                date: '2026-12-25',
                sections: [{ label: '模型发布', items: [story('d1')] }],
                flashes: [story('d2')],
              },
            },
    });
  });
  await ready(page);
  await desk(page, [['ai', 'ai-news', '4x2']]);
  const card = page.locator('[data-tile-id="ai"]');
  await expect(card.getByRole('listitem')).toHaveCount(12);
  // 一屏正好四条
  const visible = await card.getByRole('list').evaluate((el) => {
    const box = el.getBoundingClientRect();
    return [...el.children].filter((x) => x.getBoundingClientRect().bottom <= box.bottom + 1)
      .length;
  });
  expect(visible).toBe(4);
  await expect(card.getByRole('link').first()).toHaveAttribute(
    'href',
    'https://aihot.news/items/0',
  );
  await card.getByRole('button', { name: '热点' }).click();
  await expect(card).toContainText('3 个来源');
  await card.getByRole('button', { name: '日报' }).click();
  await expect(card).toContainText('标题 d1');

  await card.getByRole('button', { name: '展开' }).click();
  const panel = page.getByRole('dialog', { name: 'AI 资讯' });
  await expect(panel).toContainText('12月25日 日报');
  // 手机上打开时不弹出键盘
  await expect(panel.getByRole('searchbox')).not.toBeFocused();
  await expect(panel.getByRole('heading', { name: '快讯' })).toBeVisible();
  await panel.getByRole('button', { name: '精选' }).click();
  await panel.getByRole('button', { name: '论文' }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await expect(panel.getByRole('link', { name: '打开原文：标题 0' })).toHaveAttribute(
    'href',
    'https://example.org/0',
  );
  await panel.getByRole('button', { name: '加入稍后读' }).click();
  await expect(panel.getByRole('button', { name: '从稍后读移除' })).toBeVisible();
  await panel.getByRole('button', { name: '全部' }).click();
  await panel.getByRole('searchbox').fill('摘要 11');
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  offline = true;
  await panel.getByRole('button', { name: '刷新' }).click();
  await expect(panel).toContainText('显示缓存');
  await expect(panel).toContainText('标题 11');
  // 每个栏目只请求一次，卡片和详情共用
  expect(asked).toEqual(['items:zh', 'hot-topics:zh', 'latest:zh']);
  expect(errors).toEqual([]);
});

test('GitHub 卡片一屏显示四条，和热搜榜一致', async ({ page, errors }) => {
  const repos = Array.from({ length: 9 }, (_, i) => ({
    full_name: 'demo/repo' + i,
    language: 'Rust',
    stars: 100,
    delta_stars: 10,
    stargazers_count: 100,
  }));
  // 趋势快照和 GitHub 官方搜索两种来源都适用
  await page.route(/^https:\/\/(raw\.githubusercontent|api\.github)\.com\//, (route) =>
    route.fulfill({
      json: { since: 'daily', generated_at: '2026-12-24T00:00:00Z', list: repos, items: repos },
    }),
  );
  await ready(page);
  await desk(page, [['gh', 'trending', '4x2']]);
  const list = page.locator('[data-tile-id="gh"]').getByRole('list');
  await expect(list.getByRole('listitem')).toHaveCount(9);
  const visible = await list.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return [...el.children].filter((x) => x.getBoundingClientRect().bottom <= box.bottom + 1)
      .length;
  });
  expect(visible).toBe(4);
  expect(errors).toEqual([]);
});

test('帮我选：随机结果刷新后保留，选项可以修改和换一组', async ({ page, errors }) => {
  await ready(page);
  await desk(page, [
    ['pick', 'decide', '2x2'],
    ['wide', 'decide', '4x2'],
  ]);
  const card = page.locator('[data-tile-id="pick"]');
  await card.getByRole('button', { name: '选一个' }).click();
  await expect(card.getByRole('button', { name: '换一个' })).toBeEnabled();
  const result = await card.locator('[aria-live]').innerText();
  await page.reload();
  await expect(card).toContainText(result);
  // 每张卡片各选各的
  await expect(page.locator('[data-tile-id="wide"]')).toContainText('点一下帮你选');

  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '帮我选' });
  await panel.getByLabel('要选什么').fill('谁洗碗');
  await panel.getByLabel('选项，每行一个').fill('小明');
  await expect(card).toContainText('先填两个以上的选项');
  await panel.getByLabel('选项，每行一个').fill('小明\n小红\n');
  await panel.getByRole('button', { name: '选一个' }).click();
  await expect(panel.getByRole('button', { name: '换一个' })).toBeEnabled();
  await expect(card).toContainText('谁洗碗');
  await expect(card).toContainText(/小明|小红/);
  await panel.getByRole('button', { name: '喝点什么' }).click();
  await expect(card).toContainText('喝点什么');
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect(panel.getByLabel('选项，每行一个')).toHaveValue('小明\n小红');
  expect(errors).toEqual([]);
});

test('下班倒计时：填月薪后显示今天已赚，点一下遮住，刷新后仍遮住', async ({ page, errors }) => {
  await page.clock.setFixedTime(new Date('2026-12-25T13:30:00+08:00'));
  await ready(page);
  await desk(page, [['off', 'offwork', '2x2']]);
  const card = page.locator('[data-tile-id="off"]');
  await expect(card).toContainText('09:00 – 18:00');
  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '下班倒计时' });
  await panel.getByLabel('月薪（可选）').fill('23000');
  await expect(card).toContainText('今天已赚 ¥500.00');
  await page.keyboard.press('Escape');
  await card.getByRole('button', { name: '遮住金额' }).click();
  await expect(card).toContainText('¥••••');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => localStorage['lifetab:data'] ?? ''))
    .toContain('"hidden":true');
  await page.reload();
  await expect(card).toContainText('¥••••');
  await expect(card).not.toContainText('500');
  expect(errors).toEqual([]);
});
