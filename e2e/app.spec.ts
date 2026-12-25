import { expect, autoLayout, ready, test, tileIds } from './fixtures';

test('renders the seeded desktop without errors', async ({ page, errors }) => {
  await ready(page);
  expect(await tileIds(page)).toEqual(['a', 'b', 'c', 'd']);
  expect(errors).toEqual([]);
});

test('recovers from corrupted storage instead of crashing', async ({ page, errors }) => {
  await ready(page);
  await page.evaluate(() => {
    localStorage.setItem(
      'lifetab:desktop',
      JSON.stringify({
        version: 1,
        state: {
          groups: [
            {
              id: 'x',
              items: [
                { id: 'w', type: 'widget', kind: 'does-not-exist' },
                { id: 'bad', type: 'widget', kind: '<img>' },
                { id: 'evil', type: 'site', url: 'javascript:alert(1)' },
                { id: 'ok', type: 'site', name: 'OK', url: 'https://ok.example.com' },
              ],
            },
          ],
        },
      }),
    );
  });
  await page.reload();
  await expect(page.locator('[data-tile-id="ok"]')).toBeVisible();
  // 格式合法但不认识的组件显示占位卡片，其余损坏内容丢弃
  expect(await tileIds(page)).toEqual(['w', 'ok']);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('adds a site and keeps it after reload', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: '添加', exact: true }).click();
  await page.getByRole('menuitem', { name: '添加网站' }).click();
  await page.getByPlaceholder('例如 github.com').fill('zulu.example.com');
  await page.getByPlaceholder('自动识别').fill('Zulu');
  await page.getByRole('dialog').getByRole('button', { name: '添加', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTitle('Zulu')).toBeVisible();
  await page.reload();
  await expect(page.getByTitle('Zulu')).toBeVisible();
});

test('the add tile offers both sites and widgets', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: '添加', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: '添加网站' })).toBeVisible();
  await page.getByRole('menuitem', { name: '添加组件' }).click();
  const dialog = page.getByRole('dialog', { name: '添加组件' });
  await expect(dialog).toBeVisible();
  // 添加网站弹窗里也能一键切到组件
  await dialog.getByRole('button', { name: '网址导航' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '组件', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '添加组件' })).toBeVisible();
});

test('rejects javascript: urls in the site editor', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: '添加', exact: true }).click();
  await page.getByRole('menuitem', { name: '添加网站' }).click();
  await page.getByPlaceholder('例如 github.com').fill('javascript:alert(1)');
  await page.getByRole('dialog').getByRole('button', { name: '添加', exact: true }).click();
  await expect(page.getByText('请输入有效的网址')).toBeVisible();
});

test('drag to reorder with free layout off, then undo', async ({ page }) => {
  await ready(page);
  await autoLayout(page);
  const from = await page.locator('[data-tile-id="a"]').boundingBox();
  const to = await page.locator('[data-tile-id="c"]').boundingBox();
  await page.mouse.move(from!.x + from!.width / 2, from!.y + 20);
  await page.mouse.down();
  // 移到目标图标右边缘（交换区，而不是中心的合并区）
  const tx = to!.x + to!.width - 4;
  const ty = to!.y + 20;
  for (let i = 1; i <= 12; i++)
    await page.mouse.move(from!.x + ((tx - from!.x) * i) / 12, ty, { steps: 2 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect.poll(() => tileIds(page)).toEqual(['b', 'c', 'a', 'd']);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => tileIds(page)).toEqual(['a', 'b', 'c', 'd']);
});

test('command palette finds sites across groups', async ({ page }) => {
  await ready(page);
  await page.keyboard.press('ControlOrMeta+k');
  const input = page.getByPlaceholder('搜索网站、待办、便签、项目或操作…');
  await expect(input).toBeFocused();
  await input.fill('echo');
  await expect(page.getByRole('option', { name: /Echo/ }).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(input).toHaveCount(0);
});

test('typing anywhere focuses the search box', async ({ page }) => {
  await ready(page);
  await page.mouse.click(1200, 800);
  await page.keyboard.type('hello');
  await expect(page.locator('input:focus')).toHaveValue('hello');
});

test('settings dialog traps focus', async ({ page }) => {
  await ready(page);
  await page.mouse.click(1200, 800);
  await page.keyboard.press('Alt+Comma');
  const dialog = page.getByRole('dialog', { name: '设置' });
  await expect(dialog).toBeVisible();
  const inside = () => dialog.evaluate((d) => d.contains(document.activeElement));
  // 不等焦点自动移入：刚打开就按 Tab 也必须落在弹窗内
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press(i % 5 === 4 ? 'Shift+Tab' : 'Tab');
    expect(await inside(), `focus escaped after key #${i}`).toBe(true);
  }
});

test('a broken backup file does not overwrite data', async ({ page }) => {
  await ready(page);
  await page.keyboard.press('Alt+Comma');
  await page.getByRole('dialog').getByText('数据', { exact: true }).click();
  await page.locator('input[type=file][accept="application/json"]').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ app: 'Perch', 'lifetab:desktop': { state: { groups: 1 } } }),
    ),
  });
  await expect(page.getByText('备份中的桌面数据已损坏')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await tileIds(page)).toEqual(['a', 'b', 'c', 'd']);
});

test('switches groups with Alt+ArrowDown', async ({ page }) => {
  await ready(page);
  await page.mouse.click(1200, 800);
  await page.keyboard.press('Alt+ArrowDown');
  await expect.poll(() => tileIds(page)).toEqual(['e']);
});

test('settings changed in the UI survive a reload', async ({ page, errors }) => {
  await ready(page);
  await page.mouse.click(1200, 800);
  await page.keyboard.press('Alt+Comma');
  const dialog = page.getByRole('dialog', { name: '设置' });
  await dialog.getByText('壁纸', { exact: true }).click();
  await dialog.getByRole('button', { name: /^星空/ }).click();
  await dialog.getByText('通用', { exact: true }).click();
  await dialog.getByText('English', { exact: true }).click();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('[aria-hidden] canvas')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('minimal mode explains itself and exits with Esc', async ({ page }) => {
  await ready(page);
  // 等桌面入场动画结束再切换：入场弹簧未完成时触发退出，负载高时退出动画会停住，图标留在 DOM 里
  await expect(page.locator('[data-page="active"]').locator('..')).toHaveCSS('opacity', '1');
  await page.mouse.dblclick(1200, 820);
  await expect(page.getByText('已进入极简模式')).toBeVisible();
  await expect(page.locator('[data-tile-id="a"]')).toHaveCount(0);
  await page.mouse.move(800, 600);
  await expect(page.getByRole('button', { name: /退出极简模式\s*Esc/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-tile-id="a"]')).toBeVisible();
});

test('focusing search does not blur the wallpaper', async ({ page }) => {
  await ready(page);
  await page.getByPlaceholder(/搜索，或输入网址/).click();
  await page.waitForTimeout(600);
  const filter = await page
    .locator('[aria-hidden] > div > div')
    .first()
    .evaluate((el) => getComputedStyle(el).filter);
  expect(filter).toBe('none');
});

test('拖入的网页内容只取文字，不加载也不执行', async ({ page }) => {
  await ready(page);
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  const dt = await page.evaluateHandle(() => {
    const d = new DataTransfer();
    d.setData('text/uri-list', 'https://safe.example.org/');
    d.setData(
      'text/html',
      `<meta charset='utf-8'><img src="https://evil.test/x" onerror="window.hacked = 1"><b>研发&amp;测试</b>`,
    );
    return d;
  });
  await page.dispatchEvent('main', 'dragenter', { dataTransfer: dt });
  await page.dispatchEvent('main', 'drop', { dataTransfer: dt });
  await expect(page.getByTitle('研发&测试')).toBeVisible();
  expect(requests.filter((u) => u.includes('evil.test'))).toEqual([]);
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
});

test('drag a link onto the desktop to add it', async ({ page }) => {
  await ready(page);
  const dt = await page.evaluateHandle(() => {
    const d = new DataTransfer();
    d.setData('text/uri-list', 'https://www.example.org/docs');
    d.setData('text/plain', 'https://www.example.org/docs');
    d.setData('text/html', '<a href="https://www.example.org/docs">Example Docs</a>');
    return d;
  });
  await page.dispatchEvent('main', 'dragenter', { dataTransfer: dt });
  await page.dispatchEvent('main', 'dragover', { dataTransfer: dt });
  await expect(page.getByText('松手添加到「主页」')).toBeVisible();
  await page.dispatchEvent('main', 'drop', { dataTransfer: dt });
  await expect(page.getByTitle('Example Docs')).toBeVisible();
  // 同一个网址再拖一次：提示已存在，不重复添加
  await page.dispatchEvent('main', 'dragenter', { dataTransfer: dt });
  await page.dispatchEvent('main', 'drop', { dataTransfer: dt });
  await expect(page.getByText('「主页」里已经有这个网站了')).toBeVisible();
  await expect(page.getByTitle('Example Docs')).toHaveCount(1);
});
