import { test, expect } from '@playwright/test';
import { createBackup } from '../../src/features/journal/backup.js';
import { withChapterSection, withReflection } from '../../src/state/progress.js';

const key = 'bittersweet-journey:v1';

for (const chapterId of ['my-hometown', 'dujiangyan']) {
  for (const language of ['en', 'zh']) {
    test(`${chapterId}: another tab restores section 3 with ${language} language without stale reader overwrite`, async ({ page, context }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`./#/read/${chapterId}`);
      await page.getByRole('button', { name: 'Section 2', exact: true }).click();
      const journal = await context.newPage();
      journal.on('pageerror', error => errors.push(error.message));
      await journal.goto('./#/journal');
      let restored = await journal.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey)), key);
      restored = withReflection(withChapterSection(restored, chapterId, 2), chapterId, 'Keep the restored note.');
      restored.language = language;
      await journal.getByLabel('Restore a backup (JSON)').setInputFiles({
        name: 'journey.json', mimeType: 'application/json', buffer: Buffer.from(createBackup(restored)),
      });
      await journal.getByRole('button', { name: 'Replace and restore', exact: true }).click();
      await expect(page.locator('html')).toHaveAttribute('lang', language === 'zh' ? 'zh-Hans' : 'en');
      await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('3');
      await expect(page.locator('[data-section-heading="2"]')).toBeInViewport();
      await expect.poll(() => journal.evaluate(({ storageKey, id }) => JSON.parse(localStorage.getItem(storageKey)).chapterReading[id].section, { storageKey: key, id: chapterId })).toBe(2);
      await journal.getByLabel(language === 'zh' ? '选择章节' : 'Choose a chapter', { exact: true }).selectOption(chapterId);
      await expect(journal.getByLabel(language === 'zh' ? '我的读后感' : 'My reflection')).toHaveValue('Keep the restored note.');
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(image => image.decode()));
      });
      await page.reload();
      await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('3');
      expect(errors).toEqual([]);
    });
  }

  test(`${chapterId}: reset in another tab clears the open reader position before a language change`, async ({ page, context }) => {
    await page.goto(`./#/read/${chapterId}`);
    await page.getByRole('button', { name: 'Section 3', exact: true }).click();
    const seals = await context.newPage();
    await seals.goto('./#/seals');
    await seals.getByRole('button', { name: 'Reset journey', exact: true }).click();
    await seals.getByRole('button', { name: 'Reset progress', exact: true }).click();
    await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('1');
    await expect(page.locator('[data-section-heading="0"]')).toBeInViewport();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const cleared = await page.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey)), key);
    expect(cleared.chapterReading[chapterId].section).toBeNull();
    expect(cleared.chapterReading[chapterId].visitedSections).toEqual([]);
    // A reset can leave the mounted reader open in another tab. Its next
    // language change must not restore the now-deleted section 3 bookmark.
    await page.getByRole('button', { name: '中文', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
    await expect(page.getByRole('button', { name: '第 1 节', exact: true })).toHaveAttribute('aria-current', 'step');
    await expect.poll(() => page.evaluate(({ storageKey, id }) => JSON.parse(localStorage.getItem(storageKey)).chapterReading[id].section, { storageKey: key, id: chapterId })).toBe(0);
    const saved = await page.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey)), key);
    expect(saved.chapterReading[chapterId].section).toBe(0);
    expect(saved.chapterReading[chapterId].visitedSections).toEqual([0]);
    expect(saved.completedChapterIds).toEqual([]);
    // An ordinary scroll also updates savedSection, but must retain its exact
    // offset rather than snapping back to the new section's heading.
    await page.evaluate(() => document.fonts.ready);
    const scrollTop = await page.locator('.reader-scroll').evaluate(pane => {
      const heading = pane.querySelector('[data-section-heading="1"]');
      pane.scrollTop += heading.getBoundingClientRect().top - pane.getBoundingClientRect().top + 40;
      return pane.scrollTop;
    });
    await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('2');
    await expect.poll(() => page.evaluate(({ storageKey, id }) => JSON.parse(localStorage.getItem(storageKey)).chapterReading[id].section, { storageKey: key, id: chapterId })).toBe(1);
    expect(await page.locator('.reader-scroll').evaluate(pane => pane.scrollTop)).toBeCloseTo(scrollTop, 0);
  });
}
