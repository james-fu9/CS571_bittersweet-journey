import { test, expect } from '@playwright/test';
import { chapters } from '../../src/data/chapters.js';

const storageKey = 'bittersweet-journey:v1';

test.use({ hasTouch: true });

async function selectLanguage(page, language) {
  await page.locator('.site-header').getByRole('button', { name: language === 'en' ? 'EN' : '中文', exact: true }).click();
  await page.evaluate(() => document.fonts.ready);
}

async function assertNoHorizontalOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('phone section controls stay touch-sized after portrait and landscape rotation', async ({ page }) => {
  // One tour retains state across six reader/viewport combinations and both
  // languages; individual assertions still keep their normal timeout.
  test.setTimeout(90000);
  for (const [width, height] of [[390, 844], [844, 390], [320, 568]]) {
    await page.setViewportSize({ width, height });
    for (const [folder, count] of [['my-hometown', 5], ['fish-tail-lodge', 6]]) {
      await page.goto(`./#/read/${folder}`);
      await expect(page.locator('.section-button')).toHaveCount(count);
      for (const language of ['en', 'zh']) {
        await selectLanguage(page, language);
        const buttons = page.locator('.section-button');
        for (const button of await buttons.all()) {
          const box = await button.boundingBox();
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
        await buttons.last().click();
        await expect(buttons.last()).toHaveAttribute('aria-current', 'step');
        await expect(buttons.last()).toBeInViewport();
        await expect(page.locator(`[data-section-heading="${count - 1}"]`)).toBeInViewport();
        await assertNoHorizontalOverflow(page);
        const rail = await page.locator('.section-rail').boundingBox();
        const last = await buttons.last().boundingBox();
        expect(last.y).toBeGreaterThanOrEqual(rail.y);
        expect(last.y + last.height).toBeLessThanOrEqual(rail.y + rail.height);
        const footer = page.locator('.reader-footer, .guide-footer');
        const footerBox = await footer.boundingBox();
        for (const control of await footer.getByRole('button').all()) {
          const box = await control.boundingBox();
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.y).toBeGreaterThanOrEqual(footerBox.y);
          expect(box.y + box.height).toBeLessThanOrEqual(footerBox.y + footerBox.height);
          expect(box.y + box.height).toBeLessThanOrEqual(height);
        }
      }
    }
  }
});

test('Dujiangyan keeps its main geography visible in short phone map panels', async ({ page }) => {
  for (const [width, height] of [[390, 844], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.goto('./#/read/dujiangyan');
    await expect(page.locator('.guide-map')).toHaveAttribute('data-ready', 'true');
    const frame = await (await page.locator('.chapter-visual-frame').elementHandle()).contentFrame();
    for (const language of ['en', 'zh']) {
      await selectLanguage(page, language);
      await page.getByRole('button', { name: language === 'en' ? 'Section 2' : '第 2 节', exact: true }).click();
      // The source's section-II waterworks must occupy the panel, rather than
      // merely creating SVG paths far outside its clipped viewport.
      await expect.poll(() => frame.locator('.engineering-inset').evaluate(path => {
        const river = path.getBoundingClientRect();
        const map = document.querySelector('.map-stage').getBoundingClientRect();
        const width = Math.max(0, Math.min(river.right, map.right) - Math.max(river.left, map.left));
        const height = Math.max(0, Math.min(river.bottom, map.bottom) - Math.max(river.top, map.top));
        return width * height / (map.width * map.height);
      })).toBeGreaterThan(0.1);
      await expect.poll(() => frame.locator('.core-point > circle').evaluateAll(points => {
        const map = document.querySelector('.map-stage').getBoundingClientRect();
        return points.filter(point => {
          const box = point.getBoundingClientRect();
          const x = box.x + box.width / 2, y = box.y + box.height / 2;
          return box.width > 0 && x > map.left && x < map.right && y > map.top && y < map.bottom;
        }).length;
      })).toBe(3);
      await assertNoHorizontalOverflow(page);
    }
  }
});

test('collecting the ninth seal on a phone opens the ending directly from the portrait gate', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // Simulated QA progress in this isolated browser context only. The final
  // chapter and ninth seal still use the actual reading and completion flow.
  await page.addInitScript(({ key, ids }) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ version: 1, language: 'en', completedChapterIds: ids }));
  }, { key: storageKey, ids: chapters.filter(chapter => chapter.id !== 'fish-tail-lodge').map(chapter => chapter.id) });
  await page.goto('./#/read/fish-tail-lodge');
  await expect(page.getByTestId('progress-count')).toHaveText('8 / 9');
  for (let section = 1; section <= 6; section++) await page.getByRole('button', { name: `Section ${section}`, exact: true }).click();
  await page.locator('.reader-scroll').evaluate(pane => { pane.scrollTop = pane.scrollHeight; });
  await expect(page.locator('.finish-chapter')).toBeEnabled();
  await page.locator('.finish-chapter').click();
  await expect(page).toHaveURL(/#\/atlas$/);
  await expect(page.getByTestId('progress-count')).toHaveText('9 / 9');
  const gate = page.locator('.rotate-gate');
  await expect(gate).toBeVisible();
  const ending = gate.locator('a[href="#/ending"]');
  await expect(ending).toBeVisible();
  await page.setViewportSize({ width: 320, height: 568 });
  const endingBox = await ending.boundingBox();
  expect(endingBox.y).toBeGreaterThanOrEqual(0);
  expect(endingBox.y + endingBox.height).toBeLessThanOrEqual(568);
  expect(endingBox.x).toBeGreaterThanOrEqual(0);
  expect(endingBox.x + endingBox.width).toBeLessThanOrEqual(320);
  await ending.click();
  await expect(page.locator('.journey-ending')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(page.locator('.ending-seals img')).toHaveCount(9);
  await page.locator('.ending-seals img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
  expect(await page.locator('.ending-seals img').evaluateAll(images => images.every(image => image.naturalWidth > 0))).toBe(true);
  for (let scene = 1; scene <= 5; scene++) {
    await expect(page.locator('.ending-navigation > span')).toHaveText(`${scene} / 5`);
    for (const language of ['en', 'zh']) {
      await selectLanguage(page, language);
      await assertNoHorizontalOverflow(page);
      const controls = page.locator('.ending-navigation');
      await controls.scrollIntoViewIfNeeded();
      await expect(controls).toBeInViewport();
    }
    if (scene < 5) await page.getByRole('button', { name: '继续', exact: true }).click();
  }
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(page.locator('.ending-navigation > span')).toHaveText('4 / 5');
  await page.getByRole('button', { name: '继续', exact: true }).click();
  await page.getByRole('link', { name: '回到地图', exact: true }).click();
  await expect(gate).toBeVisible();
});
