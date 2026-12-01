import { test, expect } from '@playwright/test';

test('GPU recovery keeps the current passage and offers retry when its iframe reload stalls', async ({ page }) => {
  test.setTimeout(60000);
  let requests = 0;
  let releaseStalled;
  const stalled = new Promise(resolve => { releaseStalled = resolve; });
  await page.route('**/chapter-visuals/mogao-caves/index.html*', async route => {
    requests++;
    if (requests === 3) {
      await stalled;
      await route.abort('aborted');
    } else await route.continue();
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./#/read/mogao-caves');
  const map = page.locator('.guide-map');
  const pane = page.locator('.reader-scroll');
  const frame = page.frameLocator('.chapter-visual-frame');
  await expect(map).toHaveAttribute('data-ready', 'true');
  await page.getByRole('button', { name: 'Section 3', exact: true }).click();
  await page.locator('.site-header').getByRole('button', { name: '中文', exact: true }).click();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode()));
  });
  await expect(frame.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await expect(frame.locator('html')).toHaveAttribute('data-visual-section', '2');
  await pane.hover();
  const before = await pane.evaluate(element => element.scrollTop);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeGreaterThan(before + 70);
  const position = await pane.evaluate(element => new Promise(resolve => {
    let last = element.scrollTop;
    let stable = 0;
    const measure = () => {
      const next = element.scrollTop;
      stable = Math.abs(next - last) < .5 ? stable + 1 : 0;
      last = next;
      if (stable >= 6) resolve(next);
      else requestAnimationFrame(measure);
    };
    requestAnimationFrame(measure);
  }));
  const section = await page.locator('.section-button[aria-current="step"]').textContent();

  // Dispatch the actual registered recovery event; do not send bridge messages
  // or change React state. The first recovery must reload normally.
  const child = await page.locator('.chapter-visual-frame').elementHandle();
  const nativeFrame = await child.contentFrame();
  await page.evaluate(() => {
    window.recoveryLoadingCount = 0;
    addEventListener('message', event => {
      if (event.origin === location.origin && event.data?.channel === 'bittersweet:visual' && event.data.type === 'loading') window.recoveryLoadingCount++;
    });
  });
  const reloaded = nativeFrame.waitForNavigation({ waitUntil: 'load' });
  await frame.locator('canvas').evaluateAll(canvases => {
    // Exercise every canvas present, and require one recovery notification.
    canvases.forEach(canvas => canvas.dispatchEvent(new Event('webglcontextrestored')));
  });
  await reloaded;
  expect(await page.evaluate(() => window.recoveryLoadingCount)).toBe(1);
  await expect(map).toHaveAttribute('data-ready', 'true');
  await expect(frame.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await expect(frame.locator('html')).toHaveAttribute('data-visual-section', String(Number(section) - 1));
  await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeCloseTo(position, 0);
  expect(requests).toBe(2);

  // The next real iframe reload remains pending. Its parent watchdog must be
  // rearmed even though the preceding document was already ready.
  await frame.locator('.terrain-canvas').evaluate(canvas => {
    canvas.dispatchEvent(new Event('webglcontextrestored'));
  });
  try {
    await expect.poll(() => requests).toBe(3);
    await expect(map).toHaveAttribute('data-ready', 'false');
    await expect(page.getByRole('button', { name: '放大地点地图', exact: true })).toBeDisabled();
    const retry = page.getByRole('button', { name: '重新加载地图', exact: true });
    await expect(retry).toBeVisible({ timeout: 20000 });
    await expect(retry).toBeInViewport({ ratio: 1 });
    await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeCloseTo(position, 0);
    await retry.click();
    releaseStalled();
    await expect(map).toHaveAttribute('data-ready', 'true');
    await expect(page.locator('.chapter-visual-status')).toHaveCount(0);
    await expect(frame.locator('html')).toHaveAttribute('lang', 'zh-Hans');
    await expect(frame.locator('html')).toHaveAttribute('data-visual-section', String(Number(section) - 1));
    await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeCloseTo(position, 0);
    expect(requests).toBe(4);
    expect(errors).toEqual([]);
  } finally {
    releaseStalled();
  }
});
