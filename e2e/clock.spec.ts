import { expect, ready, test } from './fixtures';

test('指针时钟的秒针与系统时间一致，转动时不逐帧占用主线程', async ({ page, errors }) => {
  await ready(page);
  await page.evaluate(() => {
    const desk = JSON.parse(localStorage['lifetab:desktop']);
    desk.state.groups[0].items = ['2x2', '4x2'].map((size) => ({
      id: size,
      type: 'widget',
      kind: 'clock',
      size,
    }));
    localStorage['lifetab:desktop'] = JSON.stringify(desk);
  });
  await page.reload();
  const hand = page.locator('[data-tile-id="2x2"] [data-second-hand]');
  const offset = () =>
    hand.evaluate((el) => {
      const spin = el.getAnimations()[0];
      if (spin?.playState !== 'running') return Infinity;
      const gap = Math.abs((Number(spin.currentTime) % 60_000) - (Date.now() % 60_000));
      return Math.min(gap, 60_000 - gap);
    });
  await expect.poll(offset).toBeLessThan(500);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const recalcs = async () =>
    (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === 'RecalcStyleCount')!
      .value;
  // 等进场动画结束后再数，逐帧刷新时每秒约 60 次
  await page.waitForTimeout(1500);
  const before = await recalcs();
  await page.waitForTimeout(1000);
  expect((await recalcs()) - before).toBeLessThan(20);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/clock.png' });
  expect(errors).toEqual([]);
});
