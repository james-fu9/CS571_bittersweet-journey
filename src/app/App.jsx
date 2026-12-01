import { lazy, Suspense, useCallback, useEffect } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useJourney } from '../state/useJourney.js';
import { getChapter } from '../data/chapters.js';
import LanguageToggle from '../components/LanguageToggle.jsx';
import SoundToggle from '../components/SoundToggle.jsx';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import { usePortraitGate } from '../components/usePortraitGate.js';
import SealsPage from '../features/seals/SealsPage.jsx';
import UnavailableChapter from '../features/reader/UnavailableChapter.jsx';
import EndingPage from '../features/seals/EndingPage.jsx';

const Onboarding = lazy(() => import('../features/onboarding/Onboarding.jsx'));
const ChapterReader = lazy(() => import('../features/reader/ChapterReader.jsx'));
const AtlasPage = lazy(() => import('../features/atlas/AtlasPage.jsx'));
const GuideReader = lazy(() => import('../features/reader/GuideReader.jsx'));
const LibraryPage = lazy(() => import('../features/library/LibraryPage.jsx'));
const JournalPage = lazy(() => import('../features/journal/JournalPage.jsx'));

function ReaderRoute({ paused }) {
  const { chapterId } = useParams();
  const journey = useJourney();
  const navigate = useNavigate();
  const chapter = getChapter(chapterId);
  const { saveChapterSection, finishChapter, visitChapter } = journey;
  useEffect(() => {
    if (chapter) visitChapter(chapter.id);
  }, [chapter, visitChapter]);
  const recordSection = useCallback(index => {
    if (chapter) saveChapterSection(chapter.id, index);
  }, [chapter, saveChapterSection]);
  const collectSeal = useCallback(() => {
    if (chapter) finishChapter(chapter.id);
  }, [chapter, finishChapter]);
  const returnToAtlas = useCallback(() => {
    navigate('/atlas', { state: { collected: chapter?.id } });
  }, [chapter, navigate]);
  if (!chapter) return <NotFound />;
  if (!chapter.implemented) return <UnavailableChapter chapter={chapter} language={journey.language} />;
  const reading = journey.chapterReading[chapter.id];
  const props = {
    language: journey.language,
    completed: journey.completedChapterIds.includes(chapter.id),
    savedSection: reading.section,
    visitedSections: reading.visitedSections,
    onSectionChange: recordSection,
    onComplete: collectSeal,
    onBack: returnToAtlas,
    paused,
  };
  return chapter.id === 'my-hometown'
    ? <ChapterReader {...props} />
    : <GuideReader key={chapter.id} {...props} chapter={chapter} />;
}

function NotFound() {
  const { language } = useJourney();
  return <section className="page-sheet"><h1>{language === 'zh' ? '这条小径尚未通达' : 'This path is not on the map.'}</h1><Link className="primary-button" to="/atlas">{language === 'zh' ? '回到地图' : 'Return to atlas'}</Link></section>;
}

export default function App() {
  const journey = useJourney();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const zh = journey.language === 'zh';
  let resumeLabel = null;
  if (journey.hometownSection != null) {
    const number = journey.hometownSection + 1;
    resumeLabel = zh ? `继续阅读 · 第 ${number} 节` : `Continue reading · Section ${number}`;
  }
  const portraitDevice = usePortraitGate();
  const portrait = portraitDevice && pathname === '/atlas';
  useEffect(() => {
    if (portrait) document.getElementById('rotate-heading')?.focus();
    else document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [portrait]);
  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-Hans' : 'en';
    const chapter = pathname.startsWith('/read/') ? getChapter(pathname.split('/')[2]) : null;
    document.title = `${chapter ? chapter.title[journey.language] + ' · ' : ''}Bittersweet Journey · 山河显影`;
  }, [zh, journey.language, pathname]);
  useEffect(() => {
    document.getElementById('main-content')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);
  function openChapter(id) {
    const chapter = getChapter(id);
    if (chapter) { journey.visitChapter(chapter.id); navigate(`/read/${chapter.folder}`); }
  }
  return <>
    <div className="app-shell" inert={portrait ? true : undefined} aria-hidden={portrait ? true : undefined}>
    <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus(); }}>{zh ? '跳转到正文' : 'Skip to content'}</a>
    <header className="site-header">
      <Link className="site-wordmark" to={journey.onboardingComplete ? '/atlas' : '/intro'} aria-label={zh ? '山河显影 Bittersweet Journey 首页' : '山河显影 Bittersweet Journey home'}>山河显影 <small>BITTERSWEET JOURNEY</small></Link>
      <nav className="site-nav" aria-label={zh ? '主导航' : 'Main navigation'}>
        <div className="nav-pages">
        <NavLink className="nav-link" to="/atlas">{zh ? '地图' : 'Atlas'}</NavLink>
        <NavLink className="nav-link" to="/chapters">{zh ? '章节' : 'Chapters'}</NavLink>
        <NavLink className="nav-link" to="/journal">{zh ? '手记' : 'Journal'}</NavLink>
        <NavLink className="nav-link seals-link" to="/seals">{zh ? '我的图章' : 'My seals'} <b data-testid="progress-count">{journey.completedChapterIds.length} / 9</b></NavLink>
        </div><div className="nav-tools">
        <SoundToggle language={journey.language} atlas={pathname === '/atlas'} />
        <LanguageToggle language={journey.language} onChange={journey.setLanguage} />
        </div>
      </nav>
    </header>
    {!journey.storageAvailable && <p className="storage-notice" role="status">{zh ? '浏览器无法保存进度。你仍可阅读，进度会保留到本页关闭。' : 'Browser storage is unavailable. You can still read; progress will last until this page closes.'}</p>}
    <main id="main-content" tabIndex="-1">
      <ErrorBoundary key={pathname} language={journey.language}>
        <Suspense fallback={<div className="route-loading" role="status">{zh ? '正在展开山河…' : 'Unfolding the landscape…'}</div>}>
          <Routes>
            <Route path="/" element={<Navigate replace to={journey.onboardingComplete ? '/atlas' : '/intro'} />} />
            <Route path="/intro" element={<Onboarding language={journey.language} onLanguageChange={journey.setLanguage} onBegin={() => navigate('/read/my-hometown')} resumeLabel={resumeLabel} />} />
            <Route path="/read/:chapterId" element={<ReaderRoute paused={portrait} />} />
            <Route path="/atlas" element={<AtlasPage language={journey.language} completedChapterIds={journey.completedChapterIds} chapterReading={journey.chapterReading} onSelectChapter={openChapter} />} />
            <Route path="/seals" element={<SealsPage />} />
            <Route path="/chapters" element={<LibraryPage />} />
            <Route path="/journal" element={<JournalPage />} />
            <Route path="/ending" element={<EndingPage />} />
            <Route path="/credits" element={<EndingPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </main>
    <footer className="site-footer"><span>{zh ? '原著：余秋雨 · 英译：CN Times Books 团队' : 'Text: Yu Qiuyu · Translation: CN Times Books team'}</span><a href="https://github.com/james-fu9/CS571_bittersweet-journey/blob/main/ATTRIBUTION.md" target="_blank" rel="noreferrer">{zh ? '项目作者：Yanbing Chen and Ganrong(James) Fu' : 'Project authors: Yanbing Chen and Ganrong(James) Fu'}</a><a href="https://github.com/james-fu9/CS571_bittersweet-journey" target="_blank" rel="noreferrer">CS571 · {zh ? '源代码' : 'Source'}</a></footer>
    </div>
    {portrait && <div className="rotate-gate" role="note" aria-label={zh ? '请横屏浏览' : 'Please rotate your device'}><span className="rotate-icon" aria-hidden="true">↻</span><h2 id="rotate-heading" tabIndex="-1">{zh ? '让山河展开' : 'Give the landscape room.'}</h2><p>{zh ? '横屏可以探索地图，也可以直接前往章节目录继续阅读。' : 'Turn your device sideways to explore the atlas, or keep reading in Chapters.'}</p><LanguageToggle language={journey.language} onChange={journey.setLanguage} />{journey.creditsUnlocked && <Link className="primary-button rotate-ending-link" to="/ending">{zh ? '九枚图章已集齐 · 进入终章' : 'Nine seals collected · Open the ending'}</Link>}<Link className="primary-button" to="/chapters">{zh ? '打开章节目录' : 'Browse chapters'}</Link></div>}
  </>;
}
