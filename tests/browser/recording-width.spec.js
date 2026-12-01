import { test, expect } from '@playwright/test';
import { chapters } from '../../src/data/chapters.js';

// A 320px window with a classic 15px scrollbar has only 305px for page content.
test.use({ viewport: { width: 305, height: 568 }, hasTouch: true });

test('all nine bilingual readers fit the content width left by a classic phone scrollbar', async ({ page }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const chapter of chapters) {
    await page.goto(`./#/read/${chapter.folder}`);
    const pane = page.locator('.reader-scroll');
    await expect(pane).toBeVisible();
    if (chapter.id !== 'my-hometown') await expect(page.locator('.guide-map')).toHaveAttribute('data-ready', 'true');
    for (const language of ['en', 'zh']) {
      await page.locator('.site-header').getByRole('button', { name: language === 'en' ? 'EN' : '中文', exact: true }).click();
      await page.evaluate(() => document.fonts.ready);
      const width = await page.evaluate(() => ({ available: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
      expect(width.content, `${chapter.id} ${language}: page content must fit the actual available width`).toBeLessThanOrEqual(width.available);

      const controls = page.locator('.section-button');
      await expect(controls).toHaveCount(chapter.sectionCount);
      const bounds = await controls.evaluateAll(buttons => buttons.map(button => {
        const box = button.getBoundingClientRect();
        return { left: box.left, right: box.right, width: box.width, height: box.height };
      }));
      for (const box of bounds) {
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(width.available);
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }

      await controls.first().click();
      const title = pane.locator('h1');
      await expect(title).toBeInViewport();
      const titleBox = await title.boundingBox();
      expect(titleBox.x).toBeGreaterThanOrEqual(0);
      expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(width.available);
      const size = await pane.evaluate(element => ({ width: element.clientWidth, height: element.clientHeight }));
      expect(size.width).toBeGreaterThan(250);
      expect(size.height).toBeGreaterThan(100);
      const before = await pane.evaluate(element => element.scrollTop);
      await pane.press('PageDown');
      await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeGreaterThan(before + 50);

      await controls.last().click();
      await expect(controls.last()).toHaveAttribute('aria-current', 'step');
      await expect(controls.last()).toBeInViewport({ ratio: 1 });
      await expect(page.locator(`[data-section-heading="${chapter.sectionCount - 1}"]`)).toBeInViewport();
    }
  }
  // The same body/header width applies to the supporting pages used in the demo.
  for (const route of ['chapters', 'journal', 'seals', 'intro']) {
    await page.goto(`./#/${route}`);
    await expect(page.locator('.page-sheet, .onboarding-experience')).toBeVisible();
    if (route === 'intro') await page.locator('.opening-link').click();
    for (const language of ['en', 'zh']) {
      await page.locator('.site-header').getByRole('button', { name: language === 'en' ? 'EN' : '中文', exact: true }).click();
      await page.evaluate(() => document.fonts.ready);
      const width = await page.evaluate(() => ({ available: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
      expect(width.content, `${route} ${language}: page content must fit the actual available width`).toBeLessThanOrEqual(width.available);
      if (route === 'intro') {
        await expect(page.locator('.book-choice')).toHaveCount(2);
        for (const cover of await page.locator('.book-choice .book-cover').all()) {
          const box = await cover.boundingBox();
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width.available);
        }
      }
    }
  }
  expect(errors).toEqual([]);
});
