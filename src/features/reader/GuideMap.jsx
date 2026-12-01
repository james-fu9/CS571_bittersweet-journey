import { useEffect, useRef, useState } from 'react';
import { useJourney } from '../../state/useJourney.js';
import { chapterVisualVersion } from '../../data/chapterVisualVersion.js';
import './guide-map.css';

const channel = 'bittersweet:visual';

/** React owns reading state; original chapter map engines have isolated DOMs. */
export default function GuideMap({ chapter, language, section, readingAnchor, onNavigate, onMapTerms, focusedPlace }) {
  const frame = useRef(null);
  const { setLanguage } = useJourney();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [zoom, setZoom] = useState({ section, factor: 1 });
  const factor = zoom.section === section ? zoom.factor : 1;
  const zh = language === 'zh';
  const anchor = readingAnchor || { section, paragraph: 0, progress: 0 };
  const src = `${import.meta.env.BASE_URL}chapter-visuals/${chapter.folder}/index.html?lang=en&view=${reload}&v=${chapterVisualVersion}`;

  function send(message) {
    frame.current?.contentWindow?.postMessage({ channel, ...message }, window.location.origin);
  }

  useEffect(() => {
    function receive(event) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || event.data?.channel !== channel) return;
      if (event.data.type === 'loading') {
        // Native GPU recovery reloads this iframe without remounting React.
        // Re-arm the same timeout and retry path used for its initial load.
        setReady(false); setFailed(false);
      }
      if (event.data.type === 'ready') {
        setReady(true); setFailed(false);
        setZoom({ section, factor: 1 });
        frame.current.contentWindow.postMessage({ channel, type: 'state', language,
          anchor: { section, paragraph: anchor.paragraph, progress: anchor.progress } }, window.location.origin);
      }
      if (event.data.type === 'zoom' && event.data.section === section && Number.isFinite(event.data.factor)) {
        setZoom({ section, factor: Math.max(1, Math.min(1.8, event.data.factor)) });
      }
      if (event.data.type === 'error') setFailed(true);
      if (event.data.type === 'terms') onMapTerms?.({ language: event.data.language, terms: event.data.terms });
      if (event.data.type === 'language' && ['en', 'zh'].includes(event.data.language)) setLanguage(event.data.language);
      if (event.data.type === 'navigate') {
        const next = event.data.anchor;
        if (Number.isInteger(next?.section) && next.section >= 0 && next.section < chapter.sectionCount) onNavigate?.(next);
      }
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [chapter.sectionCount, onNavigate, onMapTerms, setLanguage, language, section, anchor.paragraph, anchor.progress]);

  useEffect(() => {
    if (!ready) return;
    frame.current?.contentWindow?.postMessage({ channel, type: 'state', language,
      anchor: { section, paragraph: anchor.paragraph, progress: anchor.progress } }, window.location.origin);
  }, [ready, language, section, anchor.paragraph, anchor.progress]);

  useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage({ channel, type: 'focus', key: focusedPlace ?? null }, window.location.origin);
  }, [ready, focusedPlace]);

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setFailed(true), 15000);
    return () => clearTimeout(timer);
  }, [ready, reload]);

  function changeZoom(direction) {
    if (!ready || failed) return;
    send({ type: 'zoom', direction });
  }

  return <div className="guide-map" data-zoom={factor} data-ready={ready}>
    <div className="guide-map-controls" aria-label={zh ? '地图控制' : 'Map controls'}>
      <span>{zh ? '地图随阅读展开' : 'The map follows your reading'}</span>
      <button type="button" disabled={!ready || failed || factor >= 1.8} aria-label={zh ? '放大地点地图' : 'Zoom in on location map'} onClick={() => changeZoom('in')}>+</button>
      <button type="button" disabled={!ready || failed || factor <= 1} aria-label={zh ? '缩小地点地图' : 'Zoom out of location map'} onClick={() => changeZoom('out')}>−</button>
      <button type="button" disabled={!ready || failed} onClick={() => send({ type: 'reset' })}>{zh ? '复位' : 'Reset view'}</button>
    </div>
    <div className="chapter-visual-window">
      <iframe key={src} ref={frame} className="chapter-visual-frame" src={src}
        title={zh ? `${chapter.title.zh}互动地图` : `Interactive map for ${chapter.title.en}`}
        onError={() => setFailed(true)} />
      {(!ready || failed) && <div className="chapter-visual-status" role="status">
        <p>{failed ? (zh ? '地图加载未完成，请重试。正文仍可阅读。' : 'The map did not finish loading. You can retry and keep reading.') : (zh ? '正在展开章节地图…' : 'Unfolding the chapter map…')}</p>
        {failed && <button type="button" onClick={() => { setReady(false); setFailed(false); setReload(value => value + 1); }}>{zh ? '重新加载地图' : 'Reload map'}</button>}
      </div>}
    </div>
  </div>;
}
