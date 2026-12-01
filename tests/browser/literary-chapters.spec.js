import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';

// Independent fixture: exact source section/paragraph arrays from upstream
// commit 5e54637a490e28b41151c587d6752add62f445ea. No book text duplicated here.
const chapters = [
  {
    "folder": "dujiangyan",
    "id": "dujiangyan",
    "sections": 4,
    "en": "ce57e13ce993616ee5d6ea8d6212eed69113b1e562492fa7e630318b2fc7286d",
    "zh": "6917fb74d1d8af111169ca25c410b1d3a43d984ce2608e4e720af0578c5743a9"
  },
  {
    "folder": "taoist-tower",
    "id": "taoist-tower",
    "sections": 5,
    "en": "55edd5dba136cf473f72e86d474d777508f070163dc84c77971bea958ac61e89",
    "zh": "199e39d63bd3f7622434981406f3171f0b7ac26a1a4897bf89315ee3f665e53c"
  },
  {
    "folder": "mogao-caves",
    "id": "mogao-caves",
    "sections": 4,
    "en": "89765f23790e3dca36c75883f94b5ae3323dba9a9c1b6270292c7120dc9ebb0c",
    "zh": "12d0f3e3d7fb77f0e4db5b4ddbdbd8802470b07ca66f02d900ce1a069f2371e8"
  },
  {
    "folder": "secret-spring",
    "id": "secret-spring",
    "sections": 4,
    "en": "571d3076974ad63c18dcf76c0165191f4192233aa536338fccfe76c961492b45",
    "zh": "5f7a673f7163a2503e856f3cc4a0b64ef07c092cf1f0f560b38310f8028bf0ff"
  },
  {
    "folder": "yangguan",
    "id": "yangguan",
    "sections": 5,
    "en": "890ffda02975f83fc554a466f1ec7e15e631c605ec4073522c3fb0571c48599a",
    "zh": "b00694191dbb2a8d1ff88a78fe20531d7234ad9cbd538c4932d4c03e64ec9dce"
  },
  {
    "folder": "kashgar",
    "id": "kashgar",
    "sections": 5,
    "en": "30f057263eb3a8ac4a7af6bf7ad0b34446b4dcbecdbabf1a67409939848d0a0f",
    "zh": "cce3b50de1ecb539ef0acaf4dd371834d4a1538384d528cf5d46374998f3b479"
  },
  {
    "folder": "mountain-resort",
    "id": "chengde",
    "sections": 5,
    "en": "3cf4027645a01f75a443640fca97d7843ff2c19ac27bbc86aa741a778cc5ecb5",
    "zh": "779d7245a94d8c7680e6ef18a1afc7ad245a3be90df302a8f3475f2c2f68e742"
  },
  {
    "folder": "fish-tail-lodge",
    "id": "fish-tail-lodge",
    "sections": 6,
    "en": "18889036860e512946ae5a739a10bbb26b68f64dc152b6ff66f362cb3b443790",
    "zh": "24f89ad613bfc65bf256baf822eeb7d6a3a1e95ede960755264a289238c414cb"
  }
];

const key = 'bittersweet-journey:v1';
const bridgeState = frame => frame.evaluate(() => window.CHAPTER_VISUAL_BRIDGE?.getState());

async function visualFrame(page) {
  const iframe = page.locator('.chapter-visual-frame');
  await expect(iframe).toBeVisible();
  await expect(page.locator('.guide-map')).toHaveAttribute('data-ready', 'true');
  const frame = await (await iframe.elementHandle()).contentFrame();
  await expect(frame.locator('html')).toHaveAttribute('data-visual-ready', 'true');
  return frame;
}

async function chooseSection(page, frame, index, language = 'en') {
  await page.getByRole('button', { name: language === 'en' ? `Section ${index + 1}` : `第 ${index + 1} 节`, exact: true }).click();
  await expect(page.locator('.section-button[aria-current="step"]')).toHaveText(String(index + 1));
  await expect.poll(async () => (await bridgeState(frame))?.section).toBe(index);
  // Check the source engine's own state as well as the bridge acknowledgement.
  await expect.poll(() => frame.evaluate(() => {
    if (window.KASHGAR_READER) {
      const scene = window.KASHGAR_READER.getState().scene;
      return window.KASHGAR_CHAPTER.scenes.find(item => item.id === scene)?.section;
    }
    if (document.querySelector('.reveal-layer')) {
      return Math.max(...[...document.querySelectorAll('.reveal-layer.is-visible')].map(layer => Number(layer.dataset.level)));
    }
    return Number(document.body.dataset.readingLevel);
  })).toBe(index + 1);
}

async function assertRenderedMap(page, frame, folder) {
  const svgMap = { dujiangyan: '.story-map', 'taoist-tower': '.story-map', kashgar: '#map' }[folder];
  if (svgMap) {
    await expect(frame.locator(svgMap)).toBeVisible();
    await expect.poll(() => frame.locator(`${svgMap} path`).evaluateAll(paths => paths.filter(path => (path.getAttribute('d') || '').length > 80).length)).toBeGreaterThan(2);
    const feature = { dujiangyan: '#local-min-main', 'taoist-tower': '#atlas-land', kashgar: '#geography' }[folder];
    await expect(frame.locator(feature)).toHaveCount(1);
    return;
  }
  // Read the screenshot of the actual WebGL canvas, not only its dimensions or
  // HTTP success. A transparent/flat blank render has too few distinct colours.
  const canvas = frame.locator('.terrain-canvas');
  await expect(canvas).toBeVisible();
  await expect.poll(async () => {
    const png = await canvas.screenshot();
    return page.evaluate(async base64 => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const scratch = document.createElement('canvas');
      scratch.width = image.width; scratch.height = image.height;
      const context = scratch.getContext('2d');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, scratch.width, scratch.height);
      const colours = new Set();
      for (let pixel = 0; pixel < data.length; pixel += 64) {
        if (data[pixel + 3] > 100) colours.add(`${data[pixel] >> 4},${data[pixel + 1] >> 4},${data[pixel + 2] >> 4}`);
      }
      return colours.size;
    }, png.toString('base64'));
  }, { timeout: 15000, message: `${folder} must render nonblank terrain pixels` }).toBeGreaterThan(10);
}

async function renderedParagraphHash(page) {
  const paragraphs = await page.locator('.guide-section').evaluateAll(sections => sections.map(section => [...section.querySelectorAll(':scope > p')].map(p => p.textContent)));
  return createHash('sha256').update(JSON.stringify(paragraphs)).digest('hex');
}

async function settleAssets(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode()));
  });
}

test('all eight original chapters retain exact bilingual paragraphs, artwork and distinct rendered maps', async ({ page }) => {
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const chapter of chapters) {
    await page.goto(`./#/read/${chapter.folder}`);
    await page.locator('.site-header').getByRole('button', { name: 'EN', exact: true }).click();
    await expect(page.locator('.guide-section')).toHaveCount(chapter.sections);
    expect(await renderedParagraphHash(page), `${chapter.folder} English paragraphs`).toBe(chapter.en);
    const image = page.locator('.guide-opening-image');
    await expect(image).toBeVisible();
    await image.evaluate(image => image.decode());
    expect(await image.evaluate(image => image.naturalWidth)).toBeGreaterThan(1000);
    const frame = await visualFrame(page);
    // Every native section must reach the visual engine, including sections
    // that did not exist in the former three-section guide.
    for (let section = 0; section < chapter.sections; section++) await chooseSection(page, frame, section);
    const terrainSection = { 'mogao-caves': 1, 'mountain-resort': 1, yangguan: 2 }[chapter.folder] || 0;
    await chooseSection(page, frame, terrainSection);
    await assertRenderedMap(page, frame, chapter.folder);
    if (chapter.folder === 'mogao-caves') {
      await chooseSection(page, frame, 2);
      await expect(frame.locator('body')).toHaveAttribute('data-stage', /^step/);
      const stageBefore = await frame.locator('body').getAttribute('data-stage');
      await page.locator('.reader-scroll').dispatchEvent('wheel');
      await page.locator('[data-section-index="2"] [data-paragraph-index="7"]').evaluate(paragraph => {
        const pane = paragraph.closest('.reader-scroll');
        pane.scrollTop += paragraph.getBoundingClientRect().top - pane.getBoundingClientRect().top - 28;
      });
      await expect.poll(async () => (await bridgeState(frame))?.paragraph).toBeGreaterThanOrEqual(7);
      await expect(frame.locator('body')).not.toHaveAttribute('data-stage', stageBefore);
    }
    if (chapter.folder === 'kashgar') {
      // Native place references must navigate the visible React reader too.
      await frame.locator('#context-places button').first().click();
      await expect(frame.locator('#place-card')).toBeVisible();
      const passage = frame.locator('.passage-link').last();
      const reference = (await passage.locator('small').textContent()).match(/Section (I{1,3}|IV|V) · paragraph (\d+)/);
      expect(reference).not.toBeNull();
      const section = ['I', 'II', 'III', 'IV', 'V'].indexOf(reference[1]);
      const paragraph = Number(reference[2]) - 1;
      await passage.click();
      await expect(page.locator('.section-button[aria-current="step"]')).toHaveText(String(section + 1));
      await expect(page.locator(`[data-section-index="${section}"] [data-paragraph-index="${paragraph}"]`)).toBeInViewport();
      await frame.locator('#context-places button').first().press('l');
      await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
      await expect.poll(async () => (await bridgeState(frame))?.language).toBe('zh');
      await expect(page.locator('.section-button[aria-current="step"]')).toHaveText(String(section + 1));
      await frame.locator('#context-places button').first().press('l');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    }
    if (chapter.folder === 'fish-tail-lodge') {
      await chooseSection(page, frame, 1);
      const place = page.locator('[data-section-index="1"] .chapter-place-link').first();
      await place.scrollIntoViewIfNeeded();
      await place.focus();
      const selected = frame.locator('.terrain-marks .is-selected');
      await expect.poll(() => selected.count()).toBeGreaterThan(0);
      await page.locator('.site-header').getByRole('button', { name: 'EN', exact: true }).focus();
      await expect(selected).toHaveCount(0);
      expect(await renderedParagraphHash(page)).toBe(chapter.en);
    }
    await page.locator('.site-header').getByRole('button', { name: '中文', exact: true }).click();
    expect(await renderedParagraphHash(page), `${chapter.folder} Chinese paragraphs`).toBe(chapter.zh);
    await expect.poll(async () => (await bridgeState(frame))?.language).toBe('zh');
    await settleAssets(page);
  }
  expect(errors).toEqual([]);
});

test('expanded final sections resume across reload and language changes without losing legacy seals or notes', async ({ page }) => {
  await page.addInitScript(storageKey => {
    if (localStorage.getItem(storageKey)) return;
    localStorage.setItem(storageKey, JSON.stringify({
      version: 1, language: 'en', completedChapterIds: ['dujiangyan'],
      chapterReading: { dujiangyan: { section: 2, visitedSections: [0, 1, 2] } },
      reflections: { dujiangyan: 'Keep my earlier reading note.' },
    }));
  }, key);
  await page.goto('./#/read/dujiangyan');
  await expect(page.getByTestId('progress-count')).toHaveText('1 / 9');
  await expect(page.locator('.section-button[aria-current="step"]')).toHaveText('3');
  let frame = await visualFrame(page);
  await chooseSection(page, frame, 3);
  await page.locator('.site-header').getByRole('button', { name: '中文', exact: true }).click();
  await settleAssets(page);
  await page.reload();
  frame = await visualFrame(page);
  await expect(page.getByRole('button', { name: '第 4 节', exact: true })).toHaveAttribute('aria-current', 'step');
  await expect.poll(async () => (await bridgeState(frame))?.section).toBe(3);
  await page.goto('./#/read/fish-tail-lodge');
  frame = await visualFrame(page);
  await chooseSection(page, frame, 5, 'zh');
  await page.locator('.site-header').getByRole('button', { name: 'EN', exact: true }).click();
  await settleAssets(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Section 6', exact: true })).toHaveAttribute('aria-current', 'step');
  const stored = await page.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey)), key);
  expect(stored.completedChapterIds).toEqual(['dujiangyan']);
  expect(stored.reflections.dujiangyan).toBe('Keep my earlier reading note.');
  expect(stored.chapterReading['fish-tail-lodge'].section).toBe(5);
});

test('six-section chapter requires the previously absent sections before collecting one seal', async ({ page }) => {
  await page.goto('./#/read/fish-tail-lodge');
  const frame = await visualFrame(page);
  for (let index = 0; index < 3; index++) await chooseSection(page, frame, index);
  await page.locator('.reader-scroll').evaluate(pane => { pane.scrollTop = pane.scrollHeight; });
  await expect(page.locator('.finish-chapter')).toBeDisabled();
  for (let index = 3; index < 6; index++) await chooseSection(page, frame, index);
  await page.locator('.reader-scroll').evaluate(pane => { pane.scrollTop = pane.scrollHeight; });
  await expect(page.locator('.finish-chapter')).toBeEnabled();
  await page.locator('.finish-chapter').click();
  await expect(page).toHaveURL(/#\/atlas$/);
  await expect(page.getByTestId('progress-count')).toHaveText('1 / 9');
  await page.goto('./#/read/fish-tail-lodge');
  await page.locator('.reader-scroll').evaluate(pane => { pane.scrollTop = pane.scrollHeight; });
  await page.locator('.finish-chapter').click();
  await expect(page).toHaveURL(/#\/atlas$/);
  await expect(page.getByTestId('progress-count')).toHaveText('1 / 9');
});

test('original SVG and terrain chapters fit 320px and 390px portrait screens', async ({ page }) => {
  test.setTimeout(90000);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    for (const folder of ['kashgar', 'mogao-caves', 'fish-tail-lodge']) {
      await page.goto(`./#/read/${folder}`);
      await expect(page.locator('.guide-scroll')).toBeVisible();
      await visualFrame(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${folder} at ${width}px`).toBe(true);
      const buttons = page.locator('.section-button');
      await buttons.last().click();
      await expect(buttons.last()).toHaveAttribute('aria-current', 'step');
      await expect(buttons.last()).toBeInViewport();
      expect(await page.locator('.guide-scroll').evaluate(pane => pane.clientWidth <= innerWidth)).toBe(true);
    }
  }
});

test('unavailable WebGL shows real source map snapshots and preserves bilingual reading', async ({ page }) => {
  test.setTimeout(60000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
      if (/^(?:webgl2?|experimental-webgl)$/.test(kind)) return null;
      return getContext.call(this, kind, ...options);
    };
  });
  for (const [folder, lastSection] of [['mogao-caves', 3], ['fish-tail-lodge', 5]]) {
    await page.goto(`./#/read/${folder}`);
    await page.locator('.site-header').getByRole('button', { name: 'EN', exact: true }).click();
    const frame = await visualFrame(page);
    await expect(frame.locator('html')).toHaveAttribute('data-visual-fallback', 'true');
    const image = frame.locator('.visual-fallback-image');
    await expect(image).toBeVisible();
    await image.evaluate(image => image.decode());
    expect(await image.evaluate(image => image.naturalWidth)).toBeGreaterThan(500);
    const notice = frame.locator('.visual-fallback-notice');
    await expect(notice).toBeVisible();
    const englishNotice = await notice.textContent();
    expect(englishNotice.length).toBeGreaterThan(20);
    await chooseSection(page, frame, lastSection);
    await expect(image).toHaveAttribute('src', new RegExp(`${folder}-${lastSection + 1}-en\\.png$`));
    await image.evaluate(image => image.decode());
    await page.locator('.site-header').getByRole('button', { name: '中文', exact: true }).click();
    await expect(notice).not.toHaveText(englishNotice);
    await expect(image).toHaveAttribute('src', new RegExp(`${folder}-${lastSection + 1}-zh\\.png$`));
    await image.evaluate(image => image.decode());
    await expect(page.locator('[data-section-heading]').nth(lastSection)).toBeInViewport();
    expect(await renderedParagraphHash(page)).toBe(chapters.find(chapter => chapter.folder === folder).zh);
    await settleAssets(page);
  }
  expect(errors).toEqual([]);
});
