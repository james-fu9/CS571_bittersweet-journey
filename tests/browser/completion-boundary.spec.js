import { test, expect } from '@playwright/test';

for (const [chapter, count, copySelector, action] of [
  ['my-hometown', 5, '.reading-copy', 'mouse'],
  ['dujiangyan', 4, '.guide-copy', 'keyboard'],
]) {
  test(`${chapter}: the fully visible completion button does not require scrolling through decorative padding`, async ({ page }) => {
    await page.goto(`./#/read/${chapter}`);
    await expect(page.locator(copySelector)).toBeVisible();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(image => image.decode()));
    });
    const pane = page.locator('.reader-scroll');
    const finish = page.locator('.finish-chapter');
    async function showEnd() {
      await pane.evaluate(root => { root.scrollTop = root.scrollHeight - root.clientHeight - 48; });
      await expect.poll(() => pane.evaluate(root => root.scrollHeight - root.clientHeight - root.scrollTop)).toBeGreaterThan(40);
      // All literary text and the complete button fit. Only blank padding is
      // below the viewport, so focus/scroll adjustments must not revoke completion.
      const bounds = await pane.evaluate((root, copySelector) => {
        const viewport = root.getBoundingClientRect();
        const text = root.querySelector(copySelector).getBoundingClientRect();
        const button = root.querySelector('.finish-chapter').getBoundingClientRect();
        return { textBottom: text.bottom, buttonTop: button.top, buttonBottom: button.bottom,
          top: viewport.top, bottom: viewport.bottom };
      }, copySelector);
      expect(bounds.textBottom).toBeLessThan(bounds.bottom);
      expect(bounds.buttonTop).toBeGreaterThan(bounds.top);
      expect(bounds.buttonBottom).toBeLessThan(bounds.bottom);
    }
    // Merely jumping to the last section still cannot award a seal.
    await page.getByRole('button', { name: `Section ${count}`, exact: true }).click();
    await showEnd();
    await expect(finish).toBeDisabled();
    await expect(page.getByTestId('progress-count')).toHaveText('0 / 9');

    for (let index = 1; index <= count; index++) {
      await page.getByRole('button', { name: `Section ${index}`, exact: true }).click();
    }
    await showEnd();
    await expect(finish).toBeEnabled();
    if (action === 'keyboard') await finish.press('Enter');
    else await finish.click();
    await expect(page.getByTestId('progress-count')).toHaveText('1 / 9');
    await expect(page).toHaveURL(/#\/atlas$/);
  });
}
