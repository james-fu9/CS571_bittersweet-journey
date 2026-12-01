import literaryChapters, { chapterPresentation, literarySourceCommit } from './literaryChapters.js';

// The reader keeps its existing data interface, but its content is now the
// original project's published chapters, with every source paragraph intact.
const guides = Object.fromEntries(Object.entries(literaryChapters).map(([id, source]) => {
  const presentation = chapterPresentation[id];
  const sourceUrl = `https://github.com/esstherc/bittersweet-journey/blob/${literarySourceCommit}/site/chapters/${presentation.sourceSlug}/chapter-data.js`;
  return [id, {
    sourceSlug: presentation.sourceSlug,
    openingImage: presentation.openingImage,
    openingImagePosition: presentation.openingImagePosition,
    intro: { en: source.en.intro ?? [], zh: source.zh.intro ?? [] },
    textSource: {
      author: 'Yu Qiuyu',
      translator: 'CN Times Books team',
      work: { en: 'A Bittersweet Journey Through Culture', zh: '文化苦旅' },
      edition: { en: 'CN Times Books, 2015', zh: '长江文艺出版社，2014' },
      chapter: { en: source.en.title, zh: source.zh.title },
      sourceUrl,
      sourceCommit: literarySourceCommit,
      // These two essays use the source project's reading beats rather than
      // numbered sections from the book; the text itself is not rewritten.
      editorialSections: id === 'secret-spring' || id === 'yangguan',
      editionNote: id === 'mogao-caves' ? {
        en: 'The English and Chinese editions differ in length. Each is retained as published in the source project.',
        zh: '中英文版本的篇幅有所不同，均保留来源项目所刊载的原貌。',
      } : null,
    },
    scenes: source.scenes ?? [],
    sections: source.en.sections.map((english, index) => {
      const chinese = source.zh.sections[index];
      return {
        id: `${id}-section-${index + 1}`,
        title: {
          en: presentation.sectionTitles.en[index],
          zh: presentation.sectionTitles.zh[index],
        },
        sourceLabel: { en: english.label, zh: chinese.label },
        body: { en: english.paragraphs, zh: chinese.paragraphs },
        anchors: { en: english.anchors ?? [], zh: chinese.anchors ?? [] },
      };
    }),
    sources: [{
      title: { en: 'Original bilingual chapter · source project', zh: '原版中英文章节 · 来源项目' },
      url: sourceUrl,
    }],
  }];
}));

export default guides;
