import { test, expect } from '@playwright/test';

test('Taoist Tower keeps the full unknown-burial annotation inside narrow maps', async ({ page }) => {
  await page.goto('./#/read/taoist-tower');
  await expect(page.locator('.guide-map')).toHaveAttribute('data-ready', 'true');
  const frame = await (await page.locator('.chapter-visual-frame').elementHandle()).contentFrame();
  await frame.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[360, 800], [320, 568], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    for (const language of ['en', 'zh']) {
      await page.getByRole('button', { name: language === 'en' ? 'EN' : '中文', exact: true }).click();
      await page.getByRole('button', { name: language === 'en' ? 'Section 5' : '第 5 节', exact: true }).click();
      await expect(frame.locator('html')).toHaveAttribute('lang', language === 'en' ? 'en' : 'zh-Hans');
      await expect(frame.locator('html')).toHaveAttribute('data-visual-section', '4');
      const label = frame.locator(`.unknown-coordinate .label-${language === 'en' ? 'en' : 'cn'}`);
      await expect(label).toContainText(language === 'en' ? 'Burial place unknown' : '墓址未详');
      await expect.poll(() => label.evaluate(text => {
        const box = text.getBoundingClientRect();
        const map = document.querySelector('.story-map').getBoundingClientRect();
        return box.width > 0 && box.left >= map.left + 8 && box.right <= map.right - 8;
      })).toBe(true);
    }
  }
});
