import { test, expect } from '@playwright/test';

test('a failed chapter map can be retried from every recording viewport without losing the reading place', async ({ page }) => {
  let requests = 0;
  await page.route('**/chapter-visuals/dujiangyan/index.html*', route => {
    requests++;
    return requests === 1 ? route.abort('failed') : route.continue();
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./#/read/dujiangyan', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Section 3', exact: true }).click();
  // Exercise the real failed-request timeout, rather than setting component state.
  const status = page.locator('.chapter-visual-status');
  await expect(status.getByRole('button', { name: 'Reload map', exact: true })).toBeVisible({ timeout: 20000 });

  for (const [width, height] of [[305, 568], [320, 568], [390, 844], [844, 390], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    for (const language of ['en', 'zh']) {
      await page.locator('.site-header').getByRole('button', { name: language === 'en' ? 'EN' : '中文', exact: true }).click();
      await page.evaluate(() => document.fonts.ready);
      await expect(status).toContainText(language === 'en' ? 'You can retry and keep reading.' : '正文仍可阅读。');
      const retry = status.getByRole('button', { name: language === 'en' ? 'Reload map' : '重新加载地图', exact: true });
      // Visibility alone misses clipping by the map's overflow:hidden ancestor.
      await expect(retry, `${width}×${height} ${language}: the complete retry control must fit`).toBeInViewport({ ratio: 1 });
      const button = await retry.boundingBox();
      const window = await page.locator('.chapter-visual-window').boundingBox();
      expect(button.y).toBeGreaterThanOrEqual(window.y);
      expect(button.y + button.height).toBeLessThanOrEqual(window.y + window.height + 1);
      expect(button.height).toBeGreaterThanOrEqual(44);
      await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('3');
    }
  }

  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole('button', { name: '第 3 节', exact: true }).click();
  const pane = page.locator('.reader-scroll');
  const before = await pane.evaluate(element => element.scrollTop);
  await pane.press('PageDown');
  await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeGreaterThan(before + 50);
  // Native keyboard scrolling can finish a few frames after scrollend. Measure
  // its settled position before asking whether reloading the map moved it.
  const readingPosition = await pane.evaluate(element => new Promise(resolve => {
    let previous = element.scrollTop;
    let stableFrames = 0;
    function sample() {
      const current = element.scrollTop;
      stableFrames = current === previous ? stableFrames + 1 : 0;
      previous = current;
      if (stableFrames >= 12) resolve(current);
      else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }));
  const section = await page.locator('.section-button[aria-current="step"]').textContent();
  await status.getByRole('button', { name: '重新加载地图', exact: true }).click();
  await expect(page.locator('.guide-map')).toHaveAttribute('data-ready', 'true');
  await expect(status).toHaveCount(0);
  await expect(page.locator('.section-button[aria-current="step"]')).toHaveText(section);
  await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeCloseTo(readingPosition, 0);
  const frame = page.frameLocator('.chapter-visual-frame');
  await expect(frame.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await expect(frame.locator('html')).toHaveAttribute('data-visual-section', String(Number(section) - 1));
  expect(requests).toBe(2);
});
