import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { chapters } from '../src/data/chapters.js';
import guides from '../src/data/guides.js';
import hometown from '../src/data/hometown.js';
import literaryChapters, { chapterPresentation, literarySourceCommit } from '../src/data/literaryChapters.js';

// These expected digests were computed from the original project's chapter-data
// files at the pinned commit, before adapting them for the React reader.
const manifest = JSON.parse(readFileSync(new URL('./fixtures/literary-source-manifest.json', import.meta.url), 'utf8'));
const digest = value => createHash('sha256').update(JSON.stringify(value), 'utf8').digest('hex');

test('the chapter selection is limited to the eight published source chapters', () => {
  assert.equal(literarySourceCommit, manifest.commit);
  assert.deepEqual(Object.keys(literaryChapters), chapters.slice(1).map(chapter => chapter.id));
  assert.deepEqual(Object.keys(guides), Object.keys(manifest.chapters));
});

test('the existing My Hometown chapter also matches the pinned source in both languages', () => {
  const expected = manifest.existingIntroductoryChapter;
  assert.equal(digest(hometown), expected.payloadSha256);
  assert.equal(chapters[0].sectionCount, expected.sections);
  for (const language of ['en', 'zh']) {
    assert.deepEqual(hometown[language].sections.map(section => section.paragraphs.length), expected.paragraphCounts[language]);
  }
});

for (const [id, expected] of Object.entries(manifest.chapters)) {
  test(`${id}: source text, section headings, and both editions remain intact`, () => {
    const original = literaryChapters[id];
    const reader = guides[id];
    const chapter = chapters.find(entry => entry.id === id);
    assert.equal(digest(original), expected.payloadSha256, 'source payload must not be rewritten or truncated');
    assert.equal(digest(chapterPresentation[id]), expected.presentationSha256, 'retain the source chapter headings and photograph');
    assert.equal(chapter.sectionCount, expected.sections);
    assert.equal(reader.sections.length, expected.sections);
    assert.equal(reader.textSource.sourceCommit, manifest.commit);
    assert.equal(reader.textSource.sourceUrl, `https://github.com/${manifest.repository}/blob/${manifest.commit}/${expected.sourcePath}`);
    assert.equal(reader.sourceSlug, chapter.folder);
    assert.equal(reader.textSource.author, 'Yu Qiuyu');
    assert.equal(reader.textSource.translator, 'CN Times Books team');

    for (const language of ['en', 'zh']) {
      assert.equal(reader.textSource.chapter[language], original[language].title);
      assert.deepEqual(reader.intro[language], original[language].intro ?? []);
      assert.deepEqual(reader.sections.map(section => section.body[language].length), expected.paragraphCounts[language]);
      assert.deepEqual(reader.sections.map(section => section.body[language]), original[language].sections.map(section => section.paragraphs));
      assert.deepEqual(reader.sections.map(section => section.sourceLabel[language]), original[language].sections.map(section => section.label));
      assert.deepEqual(reader.sections.map(section => section.title[language]), chapterPresentation[id].sectionTitles[language]);
    }
  });
}

test('Kashgar retains the original paragraph-to-map anchors without changing the prose', () => {
  const reader = guides.kashgar;
  assert.equal(reader.scenes.length, 16);
  for (const language of ['en', 'zh']) {
    for (const section of reader.sections) {
      assert.deepEqual(section.anchors[language].map(parts => parts.map(part => part.text).join('')), section.body[language]);
    }
  }
});

test('edition differences and the source project’s editorial reading divisions remain explicit', () => {
  assert.deepEqual(guides['mogao-caves'].sections.map(section => section.body.en.length), [15, 11, 18, 21]);
  assert.deepEqual(guides['mogao-caves'].sections.map(section => section.body.zh.length), [5, 11, 18, 16]);
  assert.ok(guides['mogao-caves'].textSource.editionNote.en);
  assert.ok(guides['mogao-caves'].textSource.editionNote.zh);
  assert.deepEqual(Object.entries(guides).filter(([, guide]) => guide.textSource.editorialSections).map(([id]) => id), ['secret-spring', 'yangguan']);
});
