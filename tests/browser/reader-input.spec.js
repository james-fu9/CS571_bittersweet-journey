import { test, expect } from '@playwright/test';
import { chapters } from '../../src/data/chapters.js';

const storageKey = 'bittersweet-journey:v1';

async function readyReader(page, chapter) {
  await page.goto(`./#/read/${chapter.folder}`);
  await expect(page.locator('.reader-scroll')).toBeVisible();
  if (chapter.id !== 'my-hometown') await expect(page.locator('.guide-map')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => document.fonts.ready);
}

async function chooseLanguage(page, language) {
  await page.locator('.site-header').getByRole('button', { name: language === 'en' ? 'EN' : '中文', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', language === 'en' ? 'en' : 'zh-Hans');
}

async function assertSectionSync(page, chapter, index) {
  await expect(page.locator('.section-button[aria-current="step"]')).toHaveText(String(index + 1));
  await expect.poll(() => page.evaluate(({ key, id }) => JSON.parse(localStorage.getItem(key)).chapterReading[id].section,
    { key: storageKey, id: chapter.id })).toBe(index);
  if (chapter.id !== 'my-hometown') {
    await expect(page.frameLocator('.chapter-visual-frame').locator('html')).toHaveAttribute('data-visual-section', String(index));
  }
}

async function nativeScroll(pane, gesture) {
  // A section becomes active before the browser's keyboard animation ends.
  // Wait for the actual input scroll to finish before sending the next gesture.
  await pane.evaluate(element => {
    element.nativeInputScrollFinished = false;
    element.addEventListener('scrollend', () => { element.nativeInputScrollFinished = true; }, { once: true });
  });
  await gesture();
  await expect.poll(() => pane.evaluate(element => element.nativeInputScrollFinished)).toBe(true);
}

async function goHome(pane) {
  if (await pane.evaluate(element => element.scrollTop) > 1) {
    await nativeScroll(pane, () => pane.press('Home'));
  } else {
    await pane.press('Home');
  }
  await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeLessThan(2);
}

for (const chapter of chapters) {
  test(`${chapter.id}: real wheel and keyboard scroll both language editions`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await readyReader(page, chapter);
    const pane = page.locator('.reader-scroll');
    for (const language of ['en', 'zh']) {
      await chooseLanguage(page, language);
      await goHome(pane);
      await pane.hover();
      await page.mouse.wheel(0, 640);
      // The browser must perform the scroll. Assigning scrollTop would also
      // pass with overflow:hidden and missed the original user-visible bug.
      await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeGreaterThan(500);
      const beforePageDown = await pane.evaluate(element => element.scrollTop);
      await nativeScroll(pane, () => pane.press('PageDown'));
      await expect.poll(() => pane.evaluate(element => element.scrollTop)).toBeGreaterThan(beforePageDown + 100);
      await nativeScroll(pane, () => pane.press('End'));
      await assertSectionSync(page, chapter, chapter.sectionCount - 1);
      await nativeScroll(pane, () => pane.press('Home'));
      await assertSectionSync(page, chapter, 0);
    }
    expect(errors).toEqual([]);
  });
}

test.describe('native portrait touch gestures', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('real touch swipes scroll all nine readers in English and Chinese', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP generates trusted touch input in Chromium; other engines have wheel/keyboard coverage.');
    test.setTimeout(90000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const input = await context.newCDPSession(page);
    for (const chapter of chapters) {
      await readyReader(page, chapter);
      const pane = page.locator('.reader-scroll');
      for (const language of ['en', 'zh']) {
        await chooseLanguage(page, language);
        await goHome(pane);
        const box = await pane.boundingBox();
        const x = Math.round(box.x + box.width * 0.6);
        const startY = Math.round(box.y + box.height * 0.8);
        const distance = Math.min(260, Math.floor(box.height * 0.6));
        await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: startY }] });
        for (let step = 1; step <= 8; step++) {
          await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: Math.round(startY - distance * step / 8) }] });
          await page.waitForTimeout(20); // Gesture duration, not a page-readiness wait.
        }
        await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect.poll(() => pane.evaluate(element => element.scrollTop), {
          message: `${chapter.id} ${language}: a native upward swipe must scroll the reading pane`,
        }).toBeGreaterThan(40);
      }
    }
    await input.detach();
    expect(errors).toEqual([]);
  });
});
