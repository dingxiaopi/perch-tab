import { expect, ready, test } from './fixtures';

test('已完成的待办很多时只显示最近的，刚勾选的仍可改回', async ({ page, errors }) => {
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = [{ id: 'todo', type: 'widget', kind: 'todo', size: '2x4' }];
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
    const todos = Array.from({ length: 301 }, (_, i) => ({
      id: 't' + i,
      text: '任务 ' + i,
      done: i < 300,
      createdAt: i,
    }));
    localStorage['lifetab:data'] = JSON.stringify({ version: 1, state: { todos } });
  });
  await page.reload();
  const card = page.locator('[data-tile-id="todo"]');
  await expect(card).toContainText('还有 280 项已完成');
  await expect(card.getByRole('button', { name: '标记为未完成' })).toHaveCount(20);
  // 列表末尾的任务勾选后不会立刻藏起来
  await card.getByRole('button', { name: '完成', exact: true }).click();
  await expect(card.getByText('任务 300', { exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: '标记为未完成' })).toHaveCount(20);

  await card.locator('.wskin').press('Enter');
  const panel = page.getByRole('dialog', { name: '待办' });
  await expect(panel.getByRole('button', { name: '已完成 301 项' })).toBeVisible();
  await expect(panel.getByRole('listitem')).toHaveCount(50);
  await panel.getByRole('button', { name: '显示更多（还有 251 项）' }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(250);
  await panel.getByRole('button', { name: '清除已完成' }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: '撤销' }).click();
  await expect(panel.getByRole('button', { name: '已完成 301 项' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('上传的壁纸只分析一次明暗，换壁纸后重新分析', async ({ page, errors }) => {
  await ready(page);
  const use = (key: string, color: string) =>
    page.evaluate(
      async ([key, color]) => {
        const canvas = new OffscreenCanvas(64, 36);
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = color!;
        ctx.fillRect(0, 0, 64, 36);
        const blob = await canvas.convertToBlob();
        await new Promise<void>((done) => {
          const req = indexedDB.open('lifetab', 1);
          req.onupgradeneeded = () => req.result.createObjectStore('blobs');
          req.onsuccess = () => {
            const tx = req.result.transaction('blobs', 'readwrite');
            tx.objectStore('blobs').put(blob, key);
            tx.oncomplete = () => (req.result.close(), done());
          };
        });
        const settings = JSON.parse(localStorage['lifetab:settings']);
        settings.state.wallpaper = { type: 'upload', value: key };
        localStorage['lifetab:settings'] = JSON.stringify(settings);
      },
      [key, color],
    );
  const tone = () =>
    page.evaluate(() => JSON.parse(localStorage['lifetab:snapshot'] ?? '{}').tone?.key);
  const wall = page.locator('html');
  // 记录是否又把图片画进了分析用的小画布
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
      if (this.canvas.width === 32) document.documentElement.dataset.analyzed = 'true';
      return (draw as (...a: unknown[]) => void).apply(this, args);
    };
  });
  await use('white', '#fff');
  await page.reload();
  await expect(wall).toHaveAttribute('data-wall', 'light');
  await expect(wall).toHaveAttribute('data-analyzed', 'true');
  await expect.poll(tone).toBe('upload:white');
  await page.reload();
  await expect(wall).toHaveAttribute('data-wall', 'light');
  await expect(wall).not.toHaveAttribute('data-analyzed');
  await use('black', '#000');
  await page.reload();
  await expect(wall).toHaveAttribute('data-wall', 'dark');
  await expect.poll(tone).toBe('upload:black');
  expect(errors).toEqual([]);
});

test('稍后读很多时滚动加载，搜索仍能找到末尾的文章', async ({ page, errors }) => {
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = [{ id: 'r', type: 'widget', kind: 'reading', size: '4x2' }];
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
    const reading = Array.from({ length: 500 }, (_, i) => ({
      url: 'https://example.org/' + i,
      title: '文章 ' + i,
      read: false,
      savedAt: 1,
    }));
    localStorage['lifetab:data'] = JSON.stringify({ version: 1, state: { reading } });
  });
  await page.reload();
  const card = page.locator('[data-tile-id="r"]');
  await expect(card.getByRole('link')).not.toHaveCount(0);
  expect(await card.getByRole('link').count()).toBeLessThan(150);
  await expect(card).toContainText('500');
  await card.getByRole('button', { name: '查看清单' }).click();
  const panel = page.getByRole('dialog', { name: '稍后读' });
  const rows = panel.getByRole('listitem');
  await expect(rows).not.toHaveCount(0);
  const first = await rows.count();
  expect(first).toBeLessThan(150);
  // 一直滚到底，最后一篇也能到达
  await expect(async () => {
    await panel.locator('ul').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect(panel.getByRole('link', { name: /文章 499/ })).toBeVisible({ timeout: 100 });
  }).toPass();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await card.getByRole('button', { name: '查看清单' }).click();
  await panel.getByRole('searchbox').fill('文章 498');
  await expect(rows).toHaveCount(1);
  expect(errors).toEqual([]);
});
