import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { createDefaultProgress, withChapterSection, completeChapter, withReflection } from '../../src/state/progress.js';
import { createBackup, parseBackup } from '../../src/features/journal/backup.js';

const storageKey = 'bittersweet-journey:v1';
const uploadBackup = (page, text) => page.getByLabel('Restore a backup (JSON)').setInputFiles({ name: 'journey.json', mimeType: 'application/json', buffer: Buffer.from(text) });

async function reloadReady(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.reload();
}

test('journal saves independent notes, preserves language switching, and exports actual progress', async ({ page }) => {
  await page.goto('./#/journal');
  await expect(page.getByRole('heading', { name: 'Reading journal', exact: true })).toBeVisible();
  await page.getByLabel('Choose a chapter').selectOption('dujiangyan');
  await page.getByLabel('My reflection').fill('Water and memory. 水与记忆。');
  await page.getByLabel('Choose a chapter').selectOption('kashgar');
  await expect(page.getByLabel('My reflection')).toHaveValue('');
  await page.getByLabel('My reflection').fill('A meeting of cultures.');
  await reloadReady(page);
  await page.getByLabel('Choose a chapter').selectOption('dujiangyan');
  await expect(page.getByLabel('My reflection')).toHaveValue('Water and memory. 水与记忆。');
  await page.getByRole('button', { name: '中文', exact: true }).first().click();
  await expect(page.getByLabel('我的读后感')).toHaveValue('Water and memory. 水与记忆。');
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载备份' }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toMatch(/^bittersweet-journey-\d{4}-\d{2}-\d{2}\.json$/);
  const progress = parseBackup(await readFile(await download.path(), 'utf8'));
  expect(progress.language).toBe('zh');
  expect(progress.reflections.dujiangyan).toBe('Water and memory. 水与记忆。');
  expect(progress.reflections.kashgar).toBe('A meeting of cultures.');
  expect(progress.completedChapterIds).toEqual([]);
});

test('backup restoration requires confirmation, rejects unrelated files, and persists restored progress', async ({ page }) => {
  await page.goto('./#/journal');
  await page.getByLabel('My reflection').fill('Keep my original note.');
  await uploadBackup(page, '{"version":1}');
  await expect(page.getByRole('status')).toContainText('Your journey has not changed.');
  await expect(page.getByLabel('My reflection')).toHaveValue('Keep my original note.');
  let imported = withChapterSection(createDefaultProgress(), 'dujiangyan', 1);
  imported = withReflection(completeChapter(imported, 'dujiangyan'), 'dujiangyan', 'Restored note.');
  const backup = createBackup(imported);
  await uploadBackup(page, backup);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Seals: 1 · Notes: 1');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByLabel('My reflection')).toHaveValue('Keep my original note.');
  await uploadBackup(page, backup);
  await dialog.getByRole('button', { name: 'Replace and restore' }).click();
  await expect(page.getByRole('status')).toContainText('Backup restored.');
  await expect(page.getByTestId('progress-count')).toHaveText('1 / 9');
  await page.getByLabel('Choose a chapter').selectOption('dujiangyan');
  await expect(page.getByLabel('My reflection')).toHaveValue('Restored note.');
  await reloadReady(page);
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
  expect(saved.chapterReading.dujiangyan.section).toBe(1);
  expect(saved.reflections['my-hometown']).toBe('');
  expect(saved.reflections.dujiangyan).toBe('Restored note.');
  expect(saved.completedChapterIds).toEqual(['dujiangyan']);
});

test('blocked storage truthfully warns and still allows exporting in-memory notes', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; });
  await page.goto('./#/journal');
  await expect(page.locator('#journal-storage')).toContainText('This browser cannot save changes');
  await page.getByLabel('My reflection').fill('Temporary but exportable.');
  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const download = await event;
  const saved = parseBackup(await readFile(await download.path(), 'utf8'));
  expect(saved.reflections['my-hometown']).toBe('Temporary but exportable.');
});


test('journal supports portrait forms and has no serious accessibility violations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./#/journal');
  await expect(page.getByLabel('My reflection')).toBeVisible();
  await page.getByLabel('Choose a chapter').selectOption('fish-tail-lodge');
  await page.getByLabel('My reflection').fill('A mountain seen from the water.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const english = await new AxeBuilder({ page }).analyze();
  expect(english.violations.filter(item => ['serious', 'critical'].includes(item.impact))).toEqual([]);
  await page.getByRole('button', { name: '中文', exact: true }).first().click();
  await expect(page.getByLabel('我的读后感')).toHaveValue('A mountain seen from the water.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const chinese = await new AxeBuilder({ page }).analyze();
  expect(chinese.violations.filter(item => ['serious', 'critical'].includes(item.impact))).toEqual([]);
});
