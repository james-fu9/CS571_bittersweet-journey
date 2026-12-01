// Recreate the native chapter map snapshots. Start the local Vite server first.
// Run once with --language=en and once with --language=zh.
// Override the development URL with --base-url=... or CAPTURE_BASE_URL.
import { chromium } from 'playwright';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync, statSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const workspace = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = `${workspace}/public/chapter-visuals/_fallback`;
const requestedBase = process.argv.find(arg => arg.startsWith('--base-url='))?.slice('--base-url='.length) || process.env.CAPTURE_BASE_URL || 'http://127.0.0.1:4174/CS571_bittersweet-journey/';
const base = requestedBase.endsWith('/') ? requestedBase : `${requestedBase}/`;
const sourceCommit = '5e54637a490e28b41151c587d6752add62f445ea';
const selection = [['mogao-caves', 4], ['secret-spring', 4], ['yangguan', 5], ['mountain-resort', 5], ['fish-tail-lodge', 6]];
const limit = Number(process.argv.find(arg => arg.startsWith('--limit='))?.split('=')[1]) || Infinity;
const language = process.argv.find(arg => arg.startsWith('--language='))?.split('=')[1] || 'en';
const firstSectionsOnly = process.argv.includes('--first-sections');
if (!['en', 'zh'].includes(language)) throw new Error('--language must be en or zh');
const visualSource = JSON.parse(readFileSync(`${workspace}/public/chapter-visuals/SOURCE.json`, 'utf8'));
if (visualSource.commit !== sourceCommit) throw new Error('Import the pinned original visual sources before capturing.');
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 900, height: 760 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
const records = [];
try {
  outer: for (const [slug, sectionCount] of selection) {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}chapter-visuals/${slug}/index.html?lang=${language}&capture=fallback`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.visualReady === 'true');
    await page.evaluate(() => document.fonts.ready);
    const webgl = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) return null;
      const version = gl.getParameter(gl.VERSION);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return version;
    });
    if (!webgl) throw new Error(`${slug}: capture requires working WebGL`);
    await page.addStyleTag({ content: '.visual-data-source { visibility: hidden !important; }' });
    for (let section = 0; section < (firstSectionsOnly ? 1 : sectionCount); section += 1) {
      await page.evaluate(({ section, language }) => {
        window.postMessage({ channel: 'bittersweet:visual', type: 'state', language, anchor: { section, paragraph: 0, progress: 0 } }, location.origin);
      }, { section, language });
      await page.waitForFunction(({ section, language }) => window.CHAPTER_VISUAL_BRIDGE?.getState().section === section && window.CHAPTER_VISUAL_BRIDGE?.getState().language === language && document.body.dataset.readingLevel === String(section + 1), { section, language });
      await page.waitForTimeout(1200);
      const state = await page.evaluate(() => ({ bridge: window.CHAPTER_VISUAL_BRIDGE.getState(), readingLevel: document.body.dataset.readingLevel, nativeStage: document.body.dataset.stage || null, mapBounds: (() => { const r = document.querySelector('.map-stage').getBoundingClientRect(); return { width: r.width, height: r.height }; })() }));
      if (slug === 'mogao-caves' && section === 3 && state.nativeStage !== 'russians') throw new Error(`Mogao IV expected russians stage, got ${state.nativeStage}`);
      if (errors.length) throw new Error(`${slug}: ${errors.join('; ')}`);
      const filename = `${slug}-${section + 1}-${language}.png`;
      const path = `${output}/${filename}`;
      await page.locator('.map-stage').screenshot({ path, animations: 'disabled' });
      const record = { file: filename, sourceChapter: slug, section: section + 1, paragraph: 1, language, progress: 0, width: 900, height: 760, bytes: statSync(path).size, sha256: createHash('sha256').update(readFileSync(path)).digest('hex'), webgl, nativeStage: state.nativeStage };
      records.push(record);
      console.log(JSON.stringify(record));
      if (records.length >= limit) { await page.close(); break outer; }
    }
    await page.close();
  }
  if (records.length === (firstSectionsOnly ? 5 : 24)) {
    const previous = existsSync(`${output}/SOURCE.json`) ? JSON.parse(readFileSync(`${output}/SOURCE.json`, 'utf8')).records : [];
    const updatedNames = new Set(records.map(record => record.file));
    const combined = [...previous.filter(record => !updatedNames.has(record.file)), ...records];
    const manifest = {
      repository: 'https://github.com/esstherc/bittersweet-journey',
      commit: sourceCommit,
      purpose: 'Static representations of the original chapter maps when a browser cannot create a WebGL context. These images do not provide the interactive terrain controls.',
      languages: [...new Set(combined.map(record => record.language))],
      capturedAt: new Date().toISOString(),
      generator: 'Playwright Chromium with functioning WebGL, 900x760 viewport, deviceScaleFactor 1 and reducedMotion reduce. Each locally adapted original chapter page was loaded from the development server, its bridge was set to the native section, paragraph 0, progress 0, and .map-stage was captured after fonts and a 1200 ms render settle. The Map sources button was hidden only in the capture page. No map geometry or labels were invented or retouched.',
      command: 'node tools/capture-chapter-fallbacks.mjs --language=en; node tools/capture-chapter-fallbacks.mjs --language=zh',
      records: combined,
    };
    writeFileSync(`${output}/SOURCE.json`, `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(JSON.stringify({ complete: combined.length, totalBytes: combined.reduce((sum, record) => sum + record.bytes, 0) }));
  }
} finally {
  await browser.close();
}
