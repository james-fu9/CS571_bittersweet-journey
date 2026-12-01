import { test, expect } from '@playwright/test';
import { chapterVisualVersion } from '../../src/data/chapterVisualVersion.js';

async function openMap(page, chapter) {
  await page.goto(`./#/read/${chapter}`);
  await expect(page.locator('.guide-map')).toHaveAttribute('data-ready', 'true');
  const frame = await page.locator('.chapter-visual-frame').contentFrame();
  await frame.locator('html').waitFor();
  await frame.locator('html').evaluate(() => document.fonts.ready);
  return frame;
}

async function bridgeZoom(page) {
  const frame = await page.locator('.chapter-visual-frame').elementHandle();
  return (await frame.contentFrame()).evaluate(() => window.CHAPTER_VISUAL_BRIDGE.getState().zoom);
}

async function zoomToLimit(page, language = 'en') {
  const plus = page.getByRole('button', { name: language === 'en' ? 'Zoom in on location map' : '放大地点地图', exact: true });
  for (let step = 0; step < 4; step++) await plus.click();
  await expect(page.locator('.guide-map')).toHaveAttribute('data-zoom', '1.8');
}

test('iframe and local viewer scripts use one cache-compatible version', async ({ page }) => {
  await openMap(page, 'dujiangyan');
  const source = await page.locator('.chapter-visual-frame').getAttribute('src');
  expect(new URL(source, page.url()).searchParams.get('v')).toBe(chapterVisualVersion);
  const element = await page.locator('.chapter-visual-frame').elementHandle();
  const frame = await element.contentFrame();
  const versions = await frame.evaluate(() => [...document.querySelectorAll('script[src], link[rel="stylesheet"][href]')]
    .map(node => new URL(node.src || node.href)).filter(url => url.origin === location.origin)
    .map(url => ({ path: url.pathname, version: url.searchParams.get('v') })));
  expect(versions.length).toBeGreaterThan(2);
  for (const asset of versions) expect(asset.version, asset.path).toBe(chapterVisualVersion);
});

test('map zoom keeps controls reachable, clamps actual artwork, and resets across sections', async ({ page }) => {
  const frame = await openMap(page, 'dujiangyan');
  const art = frame.locator('.story-map');
  const before = await art.boundingBox();
  await zoomToLimit(page);
  await expect.poll(() => bridgeZoom(page)).toBe(1.8);
  await expect.poll(async () => (await art.boundingBox()).width / before.width).toBeCloseTo(1.8, 2);
  await expect(page.getByRole('button', { name: 'Zoom in on location map', exact: true })).toBeDisabled();
  const sources = frame.getByRole('button', { name: 'Map sources', exact: true });
  await expect(sources).toBeInViewport({ ratio: 1 });
  await sources.click();
  await expect(frame.locator('.notes-drawer')).toHaveAttribute('aria-hidden', 'false');
  await frame.locator('.close-notes').click();
  await page.getByRole('button', { name: 'Section 2', exact: true }).click();
  await page.getByRole('button', { name: 'Section 1', exact: true }).click();
  await expect(page.locator('.guide-map')).toHaveAttribute('data-zoom', '1');
  await expect.poll(() => bridgeZoom(page)).toBe(1);
  await page.getByRole('button', { name: 'Zoom in on location map', exact: true }).click();
  await expect.poll(() => bridgeZoom(page)).toBeCloseTo(1.2, 5);
  await page.getByRole('button', { name: 'Reset view', exact: true }).click();
  await expect(page.locator('.guide-map')).toHaveAttribute('data-zoom', '1');
  await expect.poll(() => bridgeZoom(page)).toBe(1);
  await expect(page.getByRole('button', { name: 'Zoom out of location map', exact: true })).toBeDisabled();
  await expect.poll(async () => (await art.boundingBox()).width / before.width).toBeCloseTo(1, 2);
});

test('zoomed terrain and label overlays retain the same projection scale', async ({ page }) => {
  test.setTimeout(90000);
  for (const [chapter, section] of [['mogao-caves', 2], ['secret-spring', 1], ['yangguan', 3], ['mountain-resort', 2], ['fish-tail-lodge', 2]]) {
    await openMap(page, chapter);
    await page.getByRole('button', { name: `Section ${section}`, exact: true }).click();
    const element = await page.locator('.chapter-visual-frame').elementHandle();
    const frame = await element.contentFrame();
    await expect(frame.locator('html')).toHaveAttribute('data-visual-section', String(section - 1));
    await frame.locator('.terrain-viewport').evaluate(async viewport => {
      // Native transitions belong to the story. Sample the selected scene only
      // once its own finite CSS transitions finish; do not disable animation.
      getComputedStyle(viewport).transform;
      await Promise.all(viewport.getAnimations().filter(animation => Number.isFinite(animation.effect.getComputedTiming().endTime))
        .map(animation => animation.finished.catch(() => {})));
    });
    const projectionRatio = () => frame.evaluate(() => {
      const canvas = document.querySelector('.terrain-viewport canvas');
      const marks = document.querySelector('.terrain-marks');
      if (!canvas?.clientWidth || !marks?.viewBox.baseVal.width) return 0;
      const terrainScale = canvas.getBoundingClientRect().width / canvas.clientWidth;
      const marksScale = marks.getBoundingClientRect().width / marks.viewBox.baseVal.width;
      return marksScale / terrainScale;
    });
    await expect.poll(projectionRatio).toBeGreaterThan(0);
    const baseline = await projectionRatio();
    await zoomToLimit(page);
    await expect.poll(projectionRatio, { message: `${chapter}: zoom must preserve the terrain/label projection ratio` }).toBeCloseTo(baseline, 2);
  }
});

test('Kashgar camera obeys canonical zoom bounds and resets to the reading view', async ({ page }) => {
  const frameLocator = await openMap(page, 'kashgar');
  const element = await page.locator('.chapter-visual-frame').elementHandle();
  const frame = await element.contentFrame();
  const scale = () => frame.evaluate(() => window.KASHGAR_READER.getState().camera.scale);
  const baseline = await scale();
  await zoomToLimit(page);
  await expect.poll(async () => (await scale()) / baseline).toBeCloseTo(1.8, 2);
  await expect(page.getByRole('button', { name: 'Zoom in on location map', exact: true })).toBeDisabled();
  await expect.poll(() => bridgeZoom(page)).toBe(1.8);
  await page.getByRole('button', { name: 'Reset view', exact: true }).click();
  await expect.poll(async () => (await scale()) / baseline).toBeCloseTo(1, 2);
  await expect.poll(() => bridgeZoom(page)).toBe(1);
  await frameLocator.locator('#map').press('+');
  await expect.poll(async () => (await scale()) / baseline).toBeCloseTo(1.4, 2);
  await expect(page.locator('.guide-map')).toHaveAttribute('data-zoom', '1.4');
  await page.getByRole('button', { name: 'Section 2', exact: true }).click();
  await expect.poll(() => bridgeZoom(page)).toBe(1);
  await page.getByRole('button', { name: 'Section 1', exact: true }).click();
  await expect(page.locator('.guide-map')).toHaveAttribute('data-zoom', '1');
  await expect.poll(async () => (await scale()) / baseline).toBeCloseTo(1, 2);
});

test('map controls wait for a ready frame and start from its current reading state', async ({ page }) => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/chapter-visuals/dujiangyan/index.html*', async route => { await pending; await route.continue(); });
  try {
    await page.goto('./#/read/dujiangyan', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: 'Zoom in on location map', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Reset view', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Section 2', exact: true }).click();
  } finally { release(); }
  await expect(page.locator('.guide-map')).toHaveAttribute('data-ready', 'true');
  await expect(page.frameLocator('.chapter-visual-frame').locator('html')).toHaveAttribute('data-visual-section', '1');
  await expect(page.locator('.guide-map')).toHaveAttribute('data-zoom', '1');
  await page.getByRole('button', { name: 'Zoom in on location map', exact: true }).click();
  await expect.poll(() => bridgeZoom(page)).toBeCloseTo(1.2, 5);
});

test('Dujiangyan drawable point navigates once and returns an active section to its heading', async ({ page }) => {
  const frame = await openMap(page, 'dujiangyan');
  await page.evaluate(() => {
    window.mapNavigationEvents = [];
    window.addEventListener('message', event => {
      if (event.origin === location.origin && event.data?.channel === 'bittersweet:visual' && event.data.type === 'navigate') {
        window.mapNavigationEvents.push(event.data.anchor);
      }
    });
  });
  // The SVG group includes labels and empty space. Click its actual circle.
  const circle = frame.locator('#core-yuzui circle');
  await circle.click();
  await expect(page.getByRole('button', { name: 'Section 2', exact: true })).toHaveAttribute('aria-current', 'step');
  await expect.poll(() => page.evaluate(() => window.mapNavigationEvents.length)).toBe(1);
  const pane = page.locator('.reader-scroll');
  const before = await pane.evaluate(element => element.scrollTop);
  await pane.hover();
  await page.mouse.wheel(0, 180);
  await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeGreaterThan(before + 100);
  await expect(page.getByRole('button', { name: 'Section 2', exact: true })).toHaveAttribute('aria-current', 'step');
  await expect.poll(() => page.locator('[data-section-heading="1"]').evaluate(heading =>
    heading.getBoundingClientRect().top - heading.closest('.reader-scroll').getBoundingClientRect().top)).toBeLessThan(0);
  await circle.click();
  await expect.poll(() => page.evaluate(() => window.mapNavigationEvents.length)).toBe(2);
  await expect.poll(() => page.locator('[data-section-heading="1"]').evaluate(heading => {
    const offset = heading.getBoundingClientRect().top - heading.closest('.reader-scroll').getBoundingClientRect().top;
    return offset >= 0 && offset <= 30;
  })).toBe(true);
  await expect(frame.locator('html')).toHaveAttribute('data-visual-section', '1');
});

test('Hometown landscape map zoom, drag and reset preserve the current reading scene', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('./#/read/my-hometown');
  await page.evaluate(() => document.fonts.ready);
  const map = page.locator('.hometown-map');
  for (const language of ['en', 'zh']) {
    await page.locator('.site-header').getByRole('button', { name: language === 'en' ? 'EN' : '中文', exact: true }).click();
    await page.getByRole('button', { name: language === 'en' ? 'Section 4' : '第 4 节', exact: true }).click();
    await expect(map).toHaveAttribute('data-scene', 'borderlands');
    const original = await map.getAttribute('viewBox');
    const initialWidth = Number(original.split(' ')[2]);
    await page.getByRole('button', { name: language === 'en' ? 'Zoom in on reader map' : '放大地图', exact: true }).click();
    await expect.poll(async () => Number((await map.getAttribute('viewBox')).split(' ')[2])).toBeLessThan(initialWidth);
    const zoomed = await map.getAttribute('viewBox');
    const box = await map.boundingBox();
    await page.mouse.move(box.x + box.width * .55, box.y + box.height * .45);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .45, box.y + box.height * .55, { steps: 8 });
    await page.mouse.up();
    await expect(map).not.toHaveAttribute('viewBox', zoomed);
    await expect(map).toHaveAttribute('data-scene', 'borderlands');
    await page.getByRole('button', { name: language === 'en' ? 'Reset view' : '复位', exact: true }).click();
    await expect(map).toHaveAttribute('viewBox', original);
    await expect(page.getByRole('button', { name: language === 'en' ? 'Section 4' : '第 4 节', exact: true })).toHaveAttribute('aria-current', 'step');
  }
});

test('short phone maps retain source controls and Taoist corner notes at maximum zoom', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const dujiangyan = await openMap(page, 'dujiangyan');
  await zoomToLimit(page);
  await expect(dujiangyan.locator('.visual-data-source')).toBeInViewport({ ratio: 1 });
  await dujiangyan.locator('.visual-data-source').click();
  await expect(dujiangyan.locator('.notes-drawer')).toHaveAttribute('aria-hidden', 'false');
  await dujiangyan.locator('.close-notes').click();
  await expect(page.locator('.guide-map')).toHaveAttribute('data-zoom', '1.8');

  const tower = await openMap(page, 'taoist-tower');
  for (const language of ['en', 'zh']) {
    await page.locator('.site-header').getByRole('button', { name: language === 'en' ? 'EN' : '中文', exact: true }).click();
    await page.getByRole('button', { name: language === 'en' ? 'Section 5' : '第 5 节', exact: true }).click();
    await expect(tower.locator('html')).toHaveAttribute('data-visual-section', '4');
    await page.getByRole('button', { name: language === 'en' ? 'Reset view' : '复位', exact: true }).click();
    await expect(page.locator('.guide-map')).toHaveAttribute('data-zoom', '1');
    await zoomToLimit(page, language);
    const label = tower.locator(`.unknown-coordinate .label-${language === 'en' ? 'en' : 'cn'}`);
    await expect(label).toContainText(language === 'en' ? 'Burial place unknown' : '墓址未详');
    // SVG IntersectionObserver ratios can differ from the painted text bounds
    // in WebKit. Check the actual text rectangle against the frame instead.
    await expect.poll(() => label.evaluate(text => {
      const box = text.getBoundingClientRect();
      return box.width > 0 && box.left >= -.01 && box.right <= innerWidth + .01
        && box.top >= -.01 && box.bottom <= innerHeight + .01;
    })).toBe(true);
    await expect(tower.locator('.visual-data-source')).toBeInViewport({ ratio: 1 });
  }
});
