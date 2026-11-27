import { useState } from 'react';
import { Link } from 'react-router-dom';
import { chapters } from '../../data/chapters.js';
import { useJourney } from '../../state/useJourney.js';
import './library.css';

function readingStatus(chapter, reading, completed) {
  if (completed.includes(chapter.id)) return 'collected';
  return reading.section !== null || reading.visitedSections.length > 0 ? 'reading' : 'new';
}

export default function LibraryPage() {
  const { language, chapterReading, completedChapterIds } = useJourney();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const zh = language === 'zh';
  const labels = zh
    ? { all: '全部章节', new: '尚未开始', reading: '正在阅读', collected: '已收藏' }
    : { all: 'All chapters', new: 'Not started', reading: 'In progress', collected: 'Collected' };
  const term = query.trim().toLocaleLowerCase();
  const visible = chapters.filter(chapter => {
    const titleMatches = `${chapter.title.en} ${chapter.title.zh}`.toLocaleLowerCase().includes(term);
    return titleMatches && (filter === 'all' || readingStatus(chapter, chapterReading[chapter.id], completedChapterIds) === filter);
  });
  const filtered = query !== '' || filter !== 'all';
  function clearFilters() { setQuery(''); setFilter('all'); }

  return <section className="page-sheet chapter-library" aria-labelledby="library-title">
    <p className="eyebrow">{zh ? '从一处风景，走入一个故事' : 'Find a place. Follow a story.'}</p>
    <h1 id="library-title">{zh ? '章节目录' : 'Chapters'}</h1>
    <p>{zh ? '九处地点，九段旅程。寻找下一篇导读，或回到上次停下的地方。' : 'Nine places, nine journeys. Find your next read or pick up where you left off.'}</p>
    <p className="fine-print">{zh ? '《我的山河》收录获准使用的中英文正文；其余八章为项目原创导读。' : 'My Hometown includes the authorized bilingual literary text. The other eight chapters are original project guides.'}</p>
    <div className="library-controls" role="search" aria-label={zh ? '查找章节' : 'Find chapters'}>
      <div className="library-search">
        <label htmlFor="chapter-search">{zh ? '搜索章节' : 'Search chapters'}</label>
        <input id="chapter-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={zh ? '输入中文或英文标题…' : 'English or Chinese title…'} autoComplete="off" />
      </div>
      <div className="library-filter">
        <label htmlFor="chapter-status">{zh ? '阅读状态' : 'Reading status'}</label>
        <select id="chapter-status" value={filter} onChange={event => setFilter(event.target.value)}>
          {Object.entries(labels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </div>
      {filtered && <button type="button" className="quiet-button library-clear" onClick={clearFilters}>{zh ? '清除筛选' : 'Clear filters'}</button>}
    </div>
    <p className="library-results" role="status">{zh ? `显示 ${visible.length} / ${chapters.length} 个章节` : `${visible.length} of ${chapters.length} chapters`}</p>
    {visible.length > 0 ? <ul className="library-grid">{visible.map(chapter => {
      const reading = chapterReading[chapter.id];
      const status = readingStatus(chapter, reading, completedChapterIds);
      const title = chapter.title[language];
      const otherTitle = chapter.title[zh ? 'en' : 'zh'];
      const visited = reading.visitedSections.length;
      const action = status === 'collected'
        ? (zh ? '再次阅读' : 'Read again')
        : reading.section !== null
          ? (zh ? `继续阅读 · 第 ${reading.section + 1} 节` : `Continue reading · Section ${reading.section + 1}`)
          : (zh ? '开始阅读' : 'Start reading');
      return <li className={`library-card library-card--${status}`} key={chapter.id}>
        <div className="library-card-top"><img src={`${import.meta.env.BASE_URL}${chapter.sealPath}`} width="52" height="52" alt="" /><span className="library-status">{labels[status]}</span></div>
        <p className="library-kind">{chapter.id === 'my-hometown' ? (zh ? '文学正文 · 5 节' : 'Literary text · 5 sections') : (zh ? '原创导读 · 3 节' : 'Original guide · 3 sections')}</p>
        <h2>{title}</h2>
        <p className="library-other-title" lang={zh ? 'en' : 'zh-Hans'}>{otherTitle}</p>
        <div className="library-reading-progress">
          <progress max={chapter.sectionCount} value={visited} aria-label={zh ? `${title}：已浏览 ${visited} / ${chapter.sectionCount} 节` : `${title}: ${visited} of ${chapter.sectionCount} sections visited`} />
          <span>{zh ? `已浏览 ${visited} / ${chapter.sectionCount} 节` : `${visited} / ${chapter.sectionCount} sections visited`}</span>
        </div>
        <Link className="library-read-link" to={`/read/${chapter.folder}`} aria-label={`${action} — ${title}`}>{action}<span aria-hidden="true"> →</span></Link>
      </li>;
    })}</ul> : <div className="library-empty"><h2>{zh ? '没有找到匹配的章节' : 'No matching chapters'}</h2><p>{zh ? '试试另一种标题，或清除阅读状态筛选。' : 'Try another title or clear your reading status filter.'}</p><button className="primary-button" type="button" onClick={clearFilters}>{zh ? '显示全部章节' : 'Show all chapters'}</button></div>}
  </section>;
}
