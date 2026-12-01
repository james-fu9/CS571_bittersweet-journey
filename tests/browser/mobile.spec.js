import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { getChapter } from '../../src/data/chapters.js';

test.describe('Portrait reading', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  for (const chapter of ['my-hometown', 'dujiangyan']) {
    test(`${chapter}: touch sections, bilingual resume, completion and accessible portrait layout`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`./#/read/${chapter}`);
      await expect(page.locator('.reader-scroll')).toBeInViewport();
      await expect(page.locator('.rotate-gate')).not.toBeVisible();
      await page.getByRole('button', { name: 'Section 2', exact: true }).tap();
      await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('2');
      await expect(page.locator('[data-section-heading="1"]')).toBeInViewport();
      // The portrait geography is above the reading pane, rather than squeezing
      // two columns into a phone screen. Navigation targets remain touch-sized.
      const geography = await page.locator(chapter === 'my-hometown' ? '.reader-geography-column' : '.guide-geography').boundingBox();
      const reading = await page.locator('.reader-scroll').boundingBox();
      expect(geography.y + geography.height).toBeLessThanOrEqual(reading.y + 1);
      expect(reading.width).toBeGreaterThan(350);
      expect(reading.height).toBeGreaterThan(300);
      for (const button of await page.locator('.section-button').all()) {
        const box = await button.boundingBox();
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      await page.locator('.site-header').getByRole('button', { name: '中文', exact: true }).tap();
      await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('2');
      await page.evaluate(() => document.fonts.ready);
      await page.reload();
      await expect(page.getByRole('button', { name: '第 2 节', exact: true })).toHaveAttribute('aria-current', 'step');
      await expect(page.locator('[data-section-heading="1"]')).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      // Scan the interactive view, not a frame-load transition that changes
      // disabled button colors while Axe is collecting style information.
      if (chapter !== 'my-hometown') {
        await expect(page.locator('.guide-map')).toHaveAttribute('data-ready', 'true');
        const reset = page.locator('.guide-map-controls').getByRole('button', { name: '复位', exact: true });
        await expect(reset).toBeEnabled();
        await expect(reset).toHaveCSS('opacity', '1');
      }
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(result.violations.map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) }))).toEqual([]);
      await page.locator('.site-header').getByRole('button', { name: 'EN', exact: true }).tap();
      const sectionCount = getChapter(chapter).sectionCount;
      for (let i = 1; i <= sectionCount; i++) await page.getByRole('button', { name: `Section ${i}`, exact: true }).tap();
      await page.locator('.reader-scroll').evaluate(element => { element.scrollTop = element.scrollHeight; });
      await expect(page.locator('.finish-chapter')).toBeEnabled();
      await page.locator('.finish-chapter').tap();
      await expect(page).toHaveURL(/#\/atlas$/);
      // The atlas keeps its landscape guidance; completing a chapter is already saved.
      await page.goto('./#/seals');
      await expect(page.getByTestId('progress-count')).toHaveText('1 / 9');
      await expect(page.locator('.seal-card.earned')).toHaveCount(1);
      expect(errors).toEqual([]);
    });
  }
});
