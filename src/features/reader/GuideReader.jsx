import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import GuideMap from './GuideMap';
import guides from '../../data/guides.js';
import './original.css';
import './reader.css';
import './guide.css';

function headingTop(pane, index) {
  if (index === 0) return 0;
  const heading = pane.querySelector(`[data-section-heading="${index}"]`);
  const inset = Math.min(28, pane.clientHeight * 0.25);
  return pane.scrollTop + heading.getBoundingClientRect().top - pane.getBoundingClientRect().top - inset;
}

function alignHeading(pane, index) {
  const top = headingTop(pane, index);
  pane.scrollTo({ top, behavior: 'instant' });
  return { index, top };
}

/** Authorized chapter text in React, synchronized with the original visual engine. */
export default function GuideReader({
  chapter, language, completed, savedSection, visitedSections,
  onSectionChange, onComplete, onBack, paused,
}) {
  const guide = guides[chapter.id];
  const totalSections = guide.sections.length;
  const validSavedSection = Number.isInteger(savedSection) && savedSection >= 0 && savedSection < totalSections;
  const [active, setActive] = useState(validSavedSection ? savedSection : 0);
  const [readingAnchor, setReadingAnchor] = useState(() => ({ section: active, paragraph: 0, progress: 0 }));
  const [mapTerms, setMapTerms] = useState({ language: null, terms: [] });
  const [pointerPlace, setPointerPlace] = useState(null);
  const [keyboardPlace, setKeyboardPlace] = useState(null);
  const [atEnd, setAtEnd] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const pane = useRef(null);
  const currentSection = useRef(active);
  const aligned = useRef(null);
  const completionStarted = useRef(false);
  const chinese = language === 'zh';
  const section = guide.sections[active];
  const visitCount = visitedSections.length;
  const seal = `${import.meta.env.BASE_URL}${chapter.sealPath}`;

  // Sync external restores/resets before a language change runs positioning.
  // Own scrolling has already updated the ref and must not snap to a heading.
  useLayoutEffect(() => {
    function syncExternalSection() {
      const index = validSavedSection ? savedSection : 0;
      if (index === currentSection.current) return;
      currentSection.current = index;
      aligned.current = alignHeading(pane.current, index);
      setActive(index);
      setReadingAnchor({ section: index, paragraph: 0, progress: 0 });
    }
    syncExternalSection();
  }, [savedSection, validSavedSection]);

  useLayoutEffect(() => {
    if (paused) return;
    const root = pane.current;
    let positioned = false;
    function update() {
      if (!positioned || !root.clientHeight) return;
      const alignment = aligned.current;
      if (alignment) {
        const top = headingTop(root, alignment.index);
        if (Math.abs(top - alignment.top) > 1) {
          aligned.current = alignHeading(root, alignment.index);
        } else if (Math.abs(root.scrollTop - alignment.top) > 1) {
          aligned.current = null;
        }
      }
      const anchor = root.getBoundingClientRect().top + root.clientHeight * 0.43;
      let index = 0;
      for (const heading of root.querySelectorAll('[data-section-heading]')) {
        if (heading.getBoundingClientRect().top > anchor) break;
        index = Number(heading.dataset.sectionHeading);
      }
      if (currentSection.current !== index) {
        currentSection.current = index;
        onSectionChange(index);
      }
      setActive(index);
      const paragraphs = root.querySelectorAll(`[data-section-index="${index}"] [data-paragraph-index]`);
      let paragraph = 0;
      let progress = 0;
      for (const node of paragraphs) {
        const bounds = node.getBoundingClientRect();
        if (bounds.top > anchor) break;
        paragraph = Number(node.dataset.paragraphIndex);
        progress = Math.max(0, Math.min(1, (anchor - bounds.top) / Math.max(1, bounds.height)));
      }
      const nextAnchor = { section: index, paragraph, progress: Math.round(progress * 100) / 100 };
      setReadingAnchor(previous => previous.section === nextAnchor.section && previous.paragraph === nextAnchor.paragraph && previous.progress === nextAnchor.progress ? previous : nextAnchor);
      // Decorative end padding must not disable a visible completion button
      // after the full chapter text has been reached.
      setAtEnd(root.querySelector('.guide-copy').getBoundingClientRect().bottom <= root.getBoundingClientRect().bottom + 18);
    }
    function position() {
      if (!root.clientHeight) return;
      aligned.current = alignHeading(root, currentSection.current);
      positioned = true;
      onSectionChange(currentSection.current);
      update();
    }
    position();
    root.addEventListener('scroll', update, { passive: true });
    const releaseAlignment = () => { aligned.current = null; };
    const inputEvents = ['wheel', 'pointerdown', 'keydown'];
    for (const event of inputEvents) root.addEventListener(event, releaseAlignment, { passive: true });
    const observer = new ResizeObserver(() => {
      if (positioned) update();
      else position();
    });
    observer.observe(root);
    observer.observe(root.querySelector('.guide-copy'));
    return () => {
      root.removeEventListener('scroll', update);
      for (const event of inputEvents) root.removeEventListener(event, releaseAlignment);
      observer.disconnect();
    };
  }, [guide, language, onSectionChange, paused]);

  useEffect(() => {
    if (!celebrating) return;
    const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 250 : 1400;
    const timer = setTimeout(onBack, delay);
    return () => clearTimeout(timer);
  }, [celebrating, onBack]);

  function selectSection(index) {
    currentSection.current = index;
    onSectionChange(index);
    setActive(index);
    setReadingAnchor({ section: index, paragraph: 0, progress: 0 });
    aligned.current = alignHeading(pane.current, index);
    pane.current.focus({ preventScroll: true });
  }

  function navigateFromMap({ section: index, paragraph }) {
    if (!Number.isInteger(index) || index < 0 || index >= totalSections) return;
    selectSection(index);
    if (Number.isInteger(paragraph) && paragraph >= 0) {
      const target = pane.current.querySelector(`[data-section-index="${index}"] [data-paragraph-index="${paragraph}"]`);
      if (target) {
        aligned.current = null;
        pane.current.scrollTop += target.getBoundingClientRect().top - pane.current.getBoundingClientRect().top - 28;
        setReadingAnchor({ section: index, paragraph, progress: 0 });
      }
    }
  }

  function receiveMapTerms(next) {
    if (!Array.isArray(next?.terms) || !['en', 'zh'].includes(next.language)) return;
    setMapTerms(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
  }

  function renderParagraph(text, sectionIndex, paragraphIndex) {
    const terms = mapTerms.language === language
      ? mapTerms.terms.find(entry => entry.section === sectionIndex && entry.paragraph === paragraphIndex)?.terms
      : null;
    if (!terms?.length) return text;
    const nodes = [];
    let offset = 0;
    for (const [index, term] of terms.entries()) {
      if (typeof term.text !== 'string' || !term.text || typeof term.key !== 'string') continue;
      const start = text.indexOf(term.text, offset);
      if (start < 0) continue;
      nodes.push(text.slice(offset, start));
      nodes.push(<button type="button" className="chapter-place-link" key={`${start}-${index}`}
        onPointerEnter={() => setPointerPlace(term.key)} onPointerLeave={() => setPointerPlace(null)}
        onFocus={() => setKeyboardPlace(term.key)} onBlur={() => setKeyboardPlace(null)}
        onClick={() => setKeyboardPlace(term.key)}
        aria-label={chinese ? `在地图上查看${term.text}` : `Show ${term.text} on the map`}>{term.text}</button>);
      offset = start + term.text.length;
    }
    nodes.push(text.slice(offset));
    return nodes;
  }

  function collectSeal() {
    if (completionStarted.current) return;
    if (completed) {
      onBack();
      return;
    }
    if (visitCount < totalSections || !atEnd) return;
    completionStarted.current = true;
    onComplete();
    setCelebrating(true);
  }

  return <section className="hometown-experience guide-reader is-open" data-language={language} aria-label={chapter.title[language]}>
    <div className="guide-grid">
      <figure className="guide-geography">
        <GuideMap chapter={chapter} language={language} section={active} readingAnchor={readingAnchor} onNavigate={navigateFromMap} onMapTerms={receiveMapTerms} focusedPlace={pointerPlace ?? keyboardPlace} />
        <figcaption>{section.title[language]}</figcaption>
      </figure>
      <article className="guide-panel">
        <div className="guide-scroll reader-scroll" ref={pane} tabIndex={0} aria-label={chinese ? '章节正文，滚动阅读' : 'Chapter text, scroll to read'}>
          <header className="guide-heading">
            <p className="guide-kind">{chinese ? '文学正文 · 余秋雨' : 'Literary text · Yu Qiuyu'}</p>
            <h1>{chapter.title[language]}</h1>
            <p className="guide-attribution">{chinese ? '《文化苦旅》· 余秋雨著；英文译文：CN Times Books 团队。正文与章节图像沿用获准使用的原项目版本。' : 'A Bittersweet Journey Through Culture by Yu Qiuyu. English translation: CN Times Books team. Text and chapter artwork follow the authorized source edition.'}</p>
            {guide.openingImage && <figure className="guide-opening"><img className="guide-opening-image" src={`${import.meta.env.BASE_URL}${guide.openingImage}`} style={{ objectPosition: guide.openingImagePosition }} width="1440" height="900" alt={chinese ? `${chapter.title.zh}：原版章节封面` : `${chapter.title.en}: original chapter artwork`} /><figcaption>{chinese ? '原版章节图像' : 'Original chapter artwork'}</figcaption></figure>}
            {guide.textSource.editionNote && <p className="guide-attribution">{guide.textSource.editionNote[language]}</p>}
            {guide.intro?.[language]?.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </header>
          <div className="guide-copy reading-copy">
            {guide.sections.map((entry, index) => <section className="guide-section reading-section" data-section-index={index} key={entry.id} aria-labelledby={`${chapter.id}-section-${entry.id}`}>
              <h2 data-section-heading={index} id={`${chapter.id}-section-${entry.id}`}>{entry.title[language]}</h2>
              {entry.body[language].map((paragraph, paragraphIndex) => <p data-paragraph-index={paragraphIndex} key={paragraphIndex}>{renderParagraph(paragraph, index, paragraphIndex)}</p>)}
            </section>)}
          </div>
          <section className="guide-sources" aria-labelledby={`${chapter.id}-sources`}>
            <h2 id={`${chapter.id}-sources`}>{chinese ? '正文与视觉来源' : 'Text and visual sources'}</h2>
            <ul>{guide.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{typeof source.title === 'string' ? source.title : source.title[language]} <span aria-hidden="true">↗</span></a></li>)}</ul>
          </section>
          <div className="guide-end">
            <img src={seal} width="88" height="88" alt={chinese ? `${chapter.title.zh}图章` : `${chapter.title.en} seal`} />
            <button
              className="finish-chapter"
              type="button"
              disabled={celebrating || (!completed && (visitCount < totalSections || !atEnd))}
              onClick={collectSeal}
            >
              {completed ? (chinese ? '图章已收藏 · 返回地图' : 'Seal collected · Return to atlas') : (chinese ? '完成章节 · 收藏图章' : 'Complete chapter · Collect seal')}
              <span aria-hidden="true">→</span>
            </button>
            {!completed && visitCount < totalSections && <p className="guide-completion-hint">{chinese ? `已浏览 ${visitCount}/${totalSections} 节，请阅读其余部分后收藏图章。` : `${visitCount}/${totalSections} sections visited. Read the remaining sections to collect this seal.`}</p>}
          </div>
        </div>
        <nav className="guide-section-controls section-rail" aria-label={chinese ? '章节节次' : 'Chapter sections'}>
          <span>{chinese ? '节次' : 'Sections'}</span>
          <div className="section-buttons">{guide.sections.map((entry, index) => <button
            type="button"
            className="section-button"
            key={entry.id}
            aria-label={chinese ? `第 ${index + 1} 节` : `Section ${index + 1}`}
            aria-current={index === active ? 'step' : undefined}
            onClick={() => selectSection(index)}
          >{index + 1}</button>)}</div>
          <span className="guide-section-count" aria-hidden="true">{active + 1} / {totalSections}</span>
        </nav>
      </article>
    </div>
    <footer className="guide-footer">
      <button type="button" onClick={onBack}>← {chinese ? '返回地图' : 'Back to atlas'}</button>
      <span>{chinese ? '原文与原版章节地图' : 'Original text and chapter maps'}</span>
    </footer>
    {celebrating && <div className="guide-celebration" role="status" aria-live="polite">
      <img src={seal} width="130" height="130" alt="" />
      <p>{chinese ? '图章已收藏' : 'Seal collected'}</p>
      <button type="button" onClick={onBack}>{chinese ? '返回地图' : 'Return to atlas'}</button>
    </div>}
  </section>;
}
