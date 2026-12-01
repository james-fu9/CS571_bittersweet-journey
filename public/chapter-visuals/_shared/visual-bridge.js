/* The original map renderers run in their own document. React owns the reader. */
(() => {
  'use strict';
  const channel = 'bittersweet:visual';
  const origin = location.origin;
  const chapter = location.pathname.split('/').at(-2);
  document.documentElement.dataset.visualChapter = chapter;
  const memory = new Map();
  // Original renderers must never write their legacy keys into the React app's
  // real storage, including in browsers where persistent storage is blocked.
  const storage = { getItem: key => memory.get(String(key)) ?? null,
    setItem: (key, value) => memory.set(String(key), String(value)),
    removeItem: key => memory.delete(String(key)), clear: () => memory.clear(),
    key: index => [...memory.keys()][index] ?? null, get length() { return memory.size; } };
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
  Object.defineProperty(window, 'sessionStorage', { configurable: true, value: storage });

  let shell = null;
  let kashgar = null;
  let updateNarrative = null;
  let focusPlace = null;
  let termsLanguage = null;
  let fallback = false;
  let applying = false;
  let ready = false;
  let frame = 0;
  let zoom = 1;
  let resetNativeView = false;
  let state = { language: 'en', section: 0, paragraph: 0, progress: 0 };
  const send = (type, detail = {}) => parent.postMessage({ channel, type, ...detail }, origin);
  const hideSourceReader = () => {
    const reader = document.querySelector('.reader-panel');
    reader?.setAttribute('aria-hidden', 'true');
    reader?.setAttribute('inert', '');
    document.querySelector('.map-stage')?.removeAttribute('inert');
  };
  // The opening leaf belongs to React; this shim opens Kashgar's native map.
  window.CHAPTER_OPENING = { mount: config => config.enter() };

  function alignReader() {
    const pane = document.querySelector('.reader-scroll');
    const section = pane?.querySelectorAll('.reading-section')[state.section];
    const paragraphs = section?.querySelectorAll('.reading-section-body p') || [];
    const paragraph = paragraphs[Math.min(state.paragraph, paragraphs.length - 1)];
    if (!pane || !paragraph) return;
    // Fish Tail's civilization passages use a different native reading line.
    const fishTailFocus = location.pathname.includes('/fish-tail-lodge/') && (state.section === 1 || state.section === 2);
    const line = fishTailFocus ? Math.min(pane.clientHeight * .34, 210) : pane.clientHeight * .4;
    const rect = paragraph.getBoundingClientRect();
    pane.scrollTop += rect.top - pane.getBoundingClientRect().top - line + Math.min(rect.height - 1, rect.height * state.progress);
    pane.dispatchEvent(new Event('scroll'));
  }

  function applyState() {
    frame = 0;
    if (!ready) return;
    applying = true;
    if (shell) {
      shell.state.previewLock = true;
      if (shell.state.language !== state.language) shell.changeLanguage(state.language);
      if (shell.state.active !== state.section) shell.goToSection(state.section, { instant: true });
      alignReader();
      updateNarrative?.();
    } else if (kashgar) {
      kashgar.applyAnchor(state);
      if (resetNativeView) kashgar.reset();
    }
    resetNativeView = false;
    hideSourceReader();
    fitDujiangyanMap();
    document.documentElement.lang = state.language === 'zh' ? 'zh-Hans' : 'en';
    document.documentElement.dataset.visualSection = String(state.section);
    document.documentElement.dataset.visualParagraph = String(state.paragraph);
    const sourceButton = document.querySelector('.visual-data-source');
    if (sourceButton) sourceButton.textContent = state.language === 'zh' ? '地图数据来源' : 'Map sources';
    publishTerms();
    if (fallback) showFallback();
    requestAnimationFrame(() => { applying = false; });
  }

  function fitDujiangyanMap() {
    if (chapter !== 'dujiangyan') return;
    const map = document.querySelector('.story-map');
    if (!map) return;
    // The original portrait reader had a tall map. In the compact React pane,
    // show the original geometry for the current passage at a readable scale.
    // These are camera bounds in the source SVG, not new geographic data.
    const compact = innerHeight <= 360;
    const views = ['235 -10 350 310', '635 60 340 240', '635 60 340 240', '300 245 300 170'];
    if (innerHeight <= 135) views[1] = views[2] = '700 100 210 180';
    map.setAttribute('viewBox', compact ? views[state.section] || views[0] : '0 0 1000 760');
    document.documentElement.dataset.visualFraming = compact ? 'passage' : 'regional';
  }

  const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(applyState); };
  function publishTerms() {
    if (!focusPlace || termsLanguage === state.language) return;
    termsLanguage = state.language;
    const terms = [...document.querySelectorAll('.reader-scroll .reading-section')].flatMap((section, sectionIndex) =>
      [...section.querySelectorAll('.reading-section-body p')].map((paragraph, paragraphIndex) => ({
        section: sectionIndex, paragraph: paragraphIndex,
        terms: [...paragraph.querySelectorAll('.map-place-link')].map(button => ({ text: button.textContent, key: button.dataset.mapFocus })),
      })).filter(entry => entry.terms.length));
    send('terms', { language: state.language, terms });
  }

  function showFallback() {
    fallback = true;
    const stage = document.querySelector('.map-stage');
    if (!stage) return;
    let panel = stage.querySelector('.visual-fallback');
    if (!panel) {
      panel = document.createElement('div'); panel.className = 'visual-fallback';
      const image = document.createElement('img'); image.className = 'visual-fallback-image';
      const notice = document.createElement('p'); notice.className = 'visual-fallback-notice';
      panel.append(image, notice); stage.append(panel);
      [...stage.children].filter(child => child !== panel && !child.classList.contains('visual-data-source')).forEach(child => child.setAttribute('inert', ''));
    }
    const slug = location.pathname.split('/').at(-2);
    const image = panel.querySelector('img');
    const src = `../_fallback/${slug}-${state.section + 1}-${state.language}.png`;
    if (image.getAttribute('src') !== src) image.src = src;
    image.alt = state.language === 'zh' ? '本节原版地图的静态视图' : 'Static view of this section’s original map';
    panel.querySelector('p').textContent = state.language === 'zh' ? '静态地图 · 此浏览器暂不能显示三维地形' : 'Static map · 3D terrain is unavailable in this browser';
    document.documentElement.dataset.visualFallback = 'true';
  }
  function setZoom(value) {
    zoom = Math.min(1.8, Math.max(1, value));
    const stage = document.querySelector('.map-stage');
    if (stage) stage.style.setProperty('--visual-zoom', String(zoom));
    document.documentElement.dataset.visualZoom = String(zoom);
    send('zoom', { factor: zoom, section: state.section });
  }
  function zoomBy(factor) {
    if (!ready || !Number.isFinite(factor) || factor <= 0) return;
    const next = Math.min(1.8, Math.max(1, zoom * factor));
    if (next === zoom) return;
    if (kashgar) kashgar.zoom(next / zoom, true);
    setZoom(next);
  }
  function localBounds(node, host, padding = 0) {
    const box = node.getBoundingClientRect();
    const origin = host.getBoundingClientRect();
    const scaleX = origin.width ? host.clientWidth / origin.width : 1;
    const scaleY = origin.height ? host.clientHeight / origin.height : 1;
    return { left: (box.left - origin.left) * scaleX - padding,
      right: (box.right - origin.left) * scaleX + padding,
      top: (box.top - origin.top) * scaleY - padding,
      bottom: (box.bottom - origin.top) * scaleY + padding };
  }

  window.CHAPTER_VISUAL_BRIDGE = {
    connectShell(api) { shell = api; api.openBook({ immediate: true }); api.state.previewLock = true; hideSourceReader(); },
    connectKashgar(api) { kashgar = api; hideSourceReader(); },
    connectUpdate(update) { updateNarrative = update; },
    connectFocus(focus) { focusPlace = focus; },
    zoomBy,
    resetZoomTracking: () => setZoom(1),
    localBounds,
    navigate(anchor) {
      if (!applying && Number.isInteger(anchor.section)) send('navigate', { anchor: { section: anchor.section,
        ...(Number.isInteger(anchor.paragraph) ? { paragraph: anchor.paragraph } : {}) } });
    },
    getState: () => ({ ...state, ready, zoom, fallback }),
  };

  window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== origin || event.data?.channel !== channel) return;
    const message = event.data;
    if (message.type === 'state') {
      const next = message.anchor || {};
      if (!['en', 'zh'].includes(message.language) || !Number.isInteger(next.section) || next.section < 0) return;
      const changedSection = next.section !== state.section;
      state = { language: message.language, section: next.section,
        paragraph: Number.isInteger(next.paragraph) && next.paragraph >= 0 ? next.paragraph : 0,
        progress: Math.max(0, Math.min(.999, Number(next.progress) || 0)) };
      if (changedSection) { setZoom(1); resetNativeView = true; }
      schedule();
    } else if (message.type === 'zoom') {
      zoomBy(message.direction === 'in' ? 1.2 : 1 / 1.2);
    } else if (message.type === 'reset') { setZoom(1); resetNativeView = true; schedule(); }
    else if (message.type === 'focus') { focusPlace?.(typeof message.key === 'string' ? message.key : null); }
  });

  window.addEventListener('load', () => {
    ready = Boolean(shell || kashgar);
    if (!ready) { send('error'); return; }
    hideSourceReader();
    // Original Dujiangyan points already map to reading sections; make them
    // keyboard-operable without changing their artwork or click callbacks.
    document.querySelectorAll('[data-section-target]').forEach(point => {
      point.closest('svg')?.setAttribute('role', 'group');
      point.setAttribute('role', 'button'); point.setAttribute('tabindex', '0');
      point.setAttribute('aria-label', point.textContent.trim().replace(/\s+/g, ' '));
      point.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); point.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
      });
    });
    const drawer = document.querySelector('.notes-drawer');
    if (drawer) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'visual-data-source';
      button.textContent = 'Map sources'; button.setAttribute('aria-expanded', 'false');
      const close = () => { document.body.classList.remove('notes-open'); drawer.setAttribute('aria-hidden', 'true'); drawer.setAttribute('inert', ''); button.setAttribute('aria-expanded', 'false'); };
      drawer.setAttribute('inert', '');
      button.addEventListener('click', () => {
        const open = !document.body.classList.contains('notes-open');
        if (!open) { close(); return; }
        document.body.classList.add('notes-open'); drawer.setAttribute('aria-hidden', 'false'); drawer.removeAttribute('inert'); button.setAttribute('aria-expanded', 'true');
        drawer.querySelector('button')?.focus();
      });
      drawer.querySelector('.close-notes')?.addEventListener('click', () => { close(); button.focus(); });
      document.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
      document.querySelector('.map-stage').append(button);
    }
    document.documentElement.dataset.visualReady = 'true';
    applyState(); setZoom(1); send('ready');
    if (document.body.classList.contains('webgl-fallback')) showFallback();
    document.querySelectorAll('canvas').forEach(canvas => {
      canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); showFallback(); });
      // Reload creates fresh GPU resources and receives current React state.
      canvas.addEventListener('webglcontextrestored', () => {
        send('loading');
        location.reload();
      });
    });
    document.fonts?.ready.then(schedule);
  });
  window.addEventListener('resize', schedule);
  // Preserve the original L shortcut while keeping the React language setting
  // authoritative; the source shell must not change only the hidden reader.
  document.addEventListener('keydown', event => {
    if (!event.metaKey && !event.ctrlKey && !event.altKey && event.key.toLowerCase() === 'l' && !event.target.closest?.('input, textarea, select, [contenteditable]')) {
      event.preventDefault(); event.stopImmediatePropagation();
      send('language', { language: state.language === 'zh' ? 'en' : 'zh' });
    }
  }, true);
  // Cross-chapter/atlas links must stay in the React application.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a');
    if (link && !/^https?:\/\//.test(link.getAttribute('href') || '')) event.preventDefault();
  }, true);
})();
