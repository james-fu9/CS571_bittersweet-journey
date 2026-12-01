import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const storageKey = 'bittersweet-journey:v1';

// These tests use real reader navigation to create bookmarks, rather than
// seeding a perfect progress shape that could hide integration mistakes.
test('chapter directory searches both languages, combines filters and clears empty results', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./#/chapters');
  await expect(page.locator('.library-card')).toHaveCount(9);
  await page.getByRole('searchbox', { name: 'Search chapters' }).fill('都江堰');
  await expect(page.locator('.library-card')).toHaveCount(1);
  await expect(page.locator('.library-card h2')).toHaveText('Dujiangyan Irrigation System');
  await page.getByLabel('Reading status', { exact: true }).selectOption('collected');
  await expect(page.getByRole('heading', { name: 'No matching chapters' })).toBeVisible();
  await expect(page.locator('.library-results')).toHaveText('0 of 9 chapters');
  await page.getByRole('button', { name: 'Show all chapters', exact: true }).click();
  await expect(page.locator('.library-card')).toHaveCount(9);
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await page.locator('.site-header').getByRole('button', { name: '中文', exact: true }).click();
  await page.getByRole('searchbox', { name: '搜索章节' }).fill('  KASHGAR  ');
  await expect(page.locator('.library-card')).toHaveCount(1);
  await expect(page.locator('.library-card h2')).toHaveText('西域喀什');
  expect(errors).toEqual([]);
});

test('directory reflects saved section, resumes after reload and identifies collected chapters', async ({ page }) => {
  await page.goto('./#/read/dujiangyan');
  await page.getByRole('button', { name: 'Section 2', exact: true }).click();
  await page.locator('.site-header').getByRole('link', { name: 'Chapters', exact: true }).click();
  await page.getByLabel('Reading status', { exact: true }).selectOption('reading');
  await expect(page.locator('.library-card')).toHaveCount(1);
  await expect(page.locator('.library-card h2')).toHaveText('Dujiangyan Irrigation System');
  await page.getByRole('link', { name: 'Continue reading · Section 2 — Dujiangyan Irrigation System', exact: true }).click();
  await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('2');
  await page.locator('.site-header').getByRole('link', { name: 'Journal', exact: true }).click();
  await expect(page.getByLabel('Choose a chapter')).toHaveValue('dujiangyan');
  await page.getByRole('link', { name: /Read Dujiangyan Irrigation System/ }).click();
  await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('2');
  await page.reload();
  await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('2');
  for (let index = 1; index <= 4; index++) await page.getByRole('button', { name: `Section ${index}`, exact: true }).click();
  await page.locator('.reader-scroll').evaluate(pane => { pane.scrollTop = pane.scrollHeight; });
  await page.locator('.finish-chapter').click();
  await expect(page).toHaveURL(/#\/atlas$/);
  await page.locator('.site-header').getByRole('link', { name: 'Chapters', exact: true }).click();
  await page.getByLabel('Reading status', { exact: true }).selectOption('collected');
  await expect(page.locator('.library-card')).toHaveCount(1);
  await expect(page.locator('.library-status')).toHaveText('Collected');
  await expect(page.getByRole('link', { name: 'Read again — Dujiangyan Irrigation System' })).toBeVisible();
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
  expect(stored.completedChapterIds).toEqual(['dujiangyan']);
});

test('chapter directory is accessible and fits a narrow phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./#/chapters');
  await expect(page.getByRole('heading', { name: 'Chapters', exact: true })).toBeVisible();
  await expect(page.locator('.library-card')).toHaveCount(9);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(result.violations.map(item => item.id)).toEqual([]);
});
