import { test, expect } from '@playwright/test';

test.describe('Small-phone book selection', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

  for (const edition of ['en', 'zh']) {
    test(`${edition} edition fits its button and remains reachable after scrolling`, async ({ page }) => {
      await page.goto('./#/intro');
      await page.getByRole('button', { name: 'Or, from a book…' }).tap();
      await page.evaluate(() => document.fonts.ready);
      const scene = page.locator('.scene-books');
      await scene.evaluate(element => { element.scrollTop = element.scrollHeight; });
      const geometry = await scene.evaluate(element => {
        const clip = element.getBoundingClientRect();
        return [...element.querySelectorAll('.book-choice')].map(button => ({
          clip: { left: clip.left, right: clip.right, top: clip.top, bottom: clip.bottom },
          button: button.getBoundingClientRect().toJSON(),
          cover: button.querySelector('.book-cover').getBoundingClientRect().toJSON(),
          pages: button.querySelector('.book-pages').getBoundingClientRect().toJSON(),
          caption: button.querySelector('.book-caption').getBoundingClientRect().toJSON(),
        }));
      });
      for (const { clip, button, cover, pages, caption } of geometry) {
        expect(cover.left).toBeGreaterThanOrEqual(button.left);
        expect(cover.right).toBeLessThanOrEqual(button.right + 1);
        expect(pages.right).toBeLessThanOrEqual(button.right + 1);
        expect(cover.left).toBeGreaterThanOrEqual(clip.left);
        expect(cover.right).toBeLessThanOrEqual(clip.right + 1);
        expect(caption.top).toBeGreaterThanOrEqual(clip.top);
        expect(caption.bottom).toBeLessThanOrEqual(clip.bottom + 1);
      }
      await expect(page.locator(`.book-choice.book-${edition}`)).toBeInViewport();
      await page.locator(`.book-choice.book-${edition}`).tap();
      await expect(page.locator('.journey')).toHaveAttribute('data-step', '2');
      await expect(page.locator('html')).toHaveAttribute('lang', edition === 'zh' ? 'zh-Hans' : 'en');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});
