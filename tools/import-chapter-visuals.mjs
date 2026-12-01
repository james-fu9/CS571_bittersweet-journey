// Reproduce the locally hosted original map renderers. No EPUBs are imported.
// Usage: node tools/import-chapter-visuals.mjs /path/to/esstherc/bittersweet-journey
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chapterVisualVersion } from '../src/data/chapterVisualVersion.js';

const source = resolve(process.argv[2] || '/private/tmp/cs571-original-nov30');
const target = resolve('public/chapter-visuals');
const pinnedCommit = '5e54637a490e28b41151c587d6752add62f445ea';
const sourceCommit = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (sourceCommit !== pinnedCommit) throw new Error(`Expected upstream ${pinnedCommit}, received ${sourceCommit}; review changes before importing.`);
const dirty = execFileSync('git', ['-C', source, 'status', '--porcelain', '--', 'site/chapters', 'site/data/real-geography.js'], { encoding: 'utf8' }).trim();
if (dirty) throw new Error('Original chapter sources have local changes; use the clean pinned checkout.');
const chapters = ['dujiangyan', 'taoist-tower', 'mogao-caves', 'secret-spring', 'yangguan', 'kashgar', 'mountain-resort', 'fish-tail-lodge'];
const patch = (text, before, after) => {
  if (!text.includes(before)) throw new Error(`Upstream changed: missing ${before.slice(0,70)}`);
  return text.replace(before, after);
};
const versionLocalAsset = reference => {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) return reference;
  const hashAt = reference.indexOf('#');
  const hash = hashAt < 0 ? '' : reference.slice(hashAt);
  const resource = hashAt < 0 ? reference : reference.slice(0, hashAt);
  const queryAt = resource.indexOf('?');
  const path = queryAt < 0 ? resource : resource.slice(0, queryAt);
  const query = new URLSearchParams(queryAt < 0 ? '' : resource.slice(queryAt + 1).replaceAll('&amp;', '&'));
  query.set('v', chapterVisualVersion);
  return `${path}?${query.toString().replaceAll('&', '&amp;')}${hash}`;
};
mkdirSync(join(target, '_shared/data'), { recursive: true });
cpSync(join(source, 'site/chapters/_shared/chapter-shell.css'), join(target, '_shared/chapter-shell.css'));
cpSync(join(source, 'site/data/real-geography.js'), join(target, '_shared/data/real-geography.js'));

let shell = readFileSync(join(source, 'site/chapters/_shared/chapter-shell.js'), 'utf8');
shell = shell.replace(/    if \(els\.notesButton\) \{[\s\S]*?    els\.notesDrawer = null;/, '    // Keep the original map-source notes in the isolated visual viewer.');
shell = patch(shell, '      config.onSection?.(next, state, previous);', '      config.onSection?.(next, state, previous);\n      window.CHAPTER_VISUAL_BRIDGE?.navigate({ section: next });');
shell = patch(shell, '    return { state, goToSection, openBook, changeLanguage };', '    const api = { state, goToSection, openBook, changeLanguage };\n    window.CHAPTER_VISUAL_BRIDGE?.connectShell(api);\n    return api;');
writeFileSync(join(target, '_shared/chapter-shell.js'), shell);

for (const slug of chapters) {
  cpSync(join(source, 'site/chapters', slug), join(target, slug), { recursive: true, filter: path => !/(?:\.DS_Store|mapbox-context\.js|opening-landscape\.js)$/.test(path) });
  let html = readFileSync(join(target, slug, 'index.html'), 'utf8');
  // Retain only original chapter rendering dependencies. React owns navigation,
  // language, audio, progress, visible text and the opening photograph.
  html = html.replace(/<script\b([^>]*)>[\s\S]*?<\/script>/g, (tag, attrs) => {
    const src = attrs.match(/src=["']([^"']+)/)?.[1];
    if (!src || /mapbox|opening-landscape/.test(src) || src.startsWith('../../scripts/')) return '';
    return tag.replace('../../data/', '../_shared/data/');
  });
  html = html.replace(/<link\b[^>]*>/g, tag => {
    const href = tag.match(/href=["']([^"']+)/)?.[1] || '';
    return /rel=["']stylesheet/.test(tag) && !/^https?:|^\.\.\/\.\.\//.test(href) ? tag : '';
  });
  html = html.replace('</head>', '<link rel="stylesheet" href="../_shared/visual.css">\n<script src="../_shared/visual-bridge.js"></script>\n</head>');
  // The bridge and every native dependency are one runtime release. Upstream
  // query hashes predate our patches and must not keep old files in the cache.
  html = html.replace(/<(?:script|link)\b[^>]*>/gi, tag => {
    if (/^<link\b/i.test(tag) && !/rel=["']stylesheet["']/i.test(tag)) return tag;
    return tag.replace(/\b(src|href)=(["'])(.*?)\2/i,
      (attribute, name, quote, reference) => `${name}=${quote}${versionLocalAsset(reference)}${quote}`);
  });
  writeFileSync(join(target, slug, 'index.html'), html.replace(/[\t ]+$/gm, ''));
  const updateName = { 'mogao-caves': 'updateStage', 'secret-spring': 'updateLight', yangguan: 'updateProgress', 'fish-tail-lodge': 'updateProgress' }[slug];
  if (updateName) {
    const path = join(target, slug, 'app.js');
    const app = readFileSync(path, 'utf8');
    const end = app.lastIndexOf('})();');
    if (end < 0) throw new Error(`Missing renderer closure: ${slug}`);
    const focus = slug === 'fish-tail-lodge' ? '  window.CHAPTER_VISUAL_BRIDGE?.connectFocus(setPointerFocus);\n' : '';
    writeFileSync(path, app.slice(0, end) + `  window.CHAPTER_VISUAL_BRIDGE?.connectUpdate(${updateName});\n` + focus + app.slice(end));
  }
  // Native projections use untransformed CSS pixels. Keep SVG viewBoxes and
  // label collision geometry in that same space when the viewer zooms artwork.
  if (['mogao-caves', 'secret-spring', 'yangguan', 'mountain-resort', 'fish-tail-lodge'].includes(slug)) {
    const path = join(target, slug, 'app.js');
    let app = readFileSync(path, 'utf8');
    app = patch(app, '    const { width, height } = marks.getBoundingClientRect();',
      '    const width = marks.clientWidth, height = marks.clientHeight;');
    if (slug !== 'yangguan') {
      const padding = ['secret-spring', 'mountain-resort'].includes(slug) ? 6 : 4;
      const drawStart = app.indexOf('  function drawMarks(');
      let draw = patch(app.slice(drawStart), '    const origin = marks.getBoundingClientRect();\n', '');
      draw = patch(draw, `      const b = node.getBoundingClientRect();
      return { left: b.left - origin.left - ${padding}, right: b.right - origin.left + ${padding}, top: b.top - origin.top - ${padding}, bottom: b.bottom - origin.top + ${padding} };`,
      `      return window.CHAPTER_VISUAL_BRIDGE.localBounds(node, marks, ${padding});`);
      app = app.slice(0, drawStart) + draw;
    }
    if (slug === 'mogao-caves') {
      app = patch(app, '    const { width, height } = globeSvg.getBoundingClientRect();',
        '    const width = globeSvg.clientWidth, height = globeSvg.clientHeight;');
      app = patch(app, '    const origin = globeSvg.getBoundingClientRect();\n', '');
      app = patch(app, `      const b = node.getBoundingClientRect();
      return { left: b.left - origin.left - 4, right: b.right - origin.left + 4, top: b.top - origin.top - 4, bottom: b.bottom - origin.top + 4 };`,
      '      return window.CHAPTER_VISUAL_BRIDGE.localBounds(node, globeSvg, 4);');
    }
    writeFileSync(path, app);
    const flatMap = { 'mogao-caves': 'world-map.js', yangguan: 'flat-map.js', 'mountain-resort': 'flat-map.js', 'fish-tail-lodge': 'wide-map.js' }[slug];
    if (flatMap) {
      const path = join(target, slug, flatMap);
      const map = patch(readFileSync(path, 'utf8'), '    const box = svg.getBoundingClientRect();',
        '    const box = { width: svg.clientWidth, height: svg.clientHeight };');
      writeFileSync(path, map);
    }
  }
  if (slug === 'dujiangyan') {
    const path = join(target, slug, 'app.js');
    const app = patch(readFileSync(path, 'utf8'),
      '    point.addEventListener("click", () => shell.goToSection(Number(point.dataset.sectionTarget)));',
      `    point.addEventListener("click", () => {
      const section = Number(point.dataset.sectionTarget);
      // The shell emits changed sections; a repeated point still returns the
      // visible React reader to the beginning of its related passage.
      if (section === shell.state.active) window.CHAPTER_VISUAL_BRIDGE?.navigate({ section });
      shell.goToSection(section);
    });`);
    writeFileSync(path, app);
  }
  if (slug === 'taoist-tower') {
    const path = join(target, slug, 'app.js');
    let app = readFileSync(path, 'utf8');
    // This annotation has no geographic coordinate. Fit its actual localized
    // text instead of a fixed half-width that clips the English phone label.
    app = patch(app, '    svg.querySelector(".overlay-five").setAttribute(', `    const noteRight = Math.max(48, ...[...svg.querySelectorAll(".unknown-coordinate circle, .unknown-coordinate text")]
      .filter(node => getComputedStyle(node).display !== "none")
      .map(node => { const box = node.getBBox(); return box.x + box.width + 4; }));
    svg.querySelector(".overlay-five").setAttribute(`);
    app = patch(app, 'inset * 0.5 - 48 * grow', 'inset * 0.5 - noteRight * grow');
    app = patch(app, '    const box = svg.getBoundingClientRect();',
      '    const box = { width: svg.clientWidth, height: svg.clientHeight };');
    app = app.replaceAll('.map((text) => text.getBoundingClientRect())',
      '.map((text) => window.CHAPTER_VISUAL_BRIDGE.localBounds(text, svg))');
    writeFileSync(path, app);
  }
  if (slug === 'kashgar') {
    let app = readFileSync(join(target, slug, 'app.js'), 'utf8');
    // A projection pass visits ~13,000 coordinates. Reading SVG layout for
    // every vertex causes severe WebKit layout thrashing as paths are appended.
    // The viewport is constant during one synchronous draw; retain its exact
    // geometry and invalidate the snapshot before any later resize or draw.
    app = patch(app, '  function viewport(){', '  let drawViewport = null;\n  function viewport(){\n    if (drawViewport) return drawViewport;');
    app = patch(app, '    if(!state.camera)return;\n    const geography=', '    if(!state.camera)return;\n    drawViewport = viewport();\n    try {\n    const geography=');
    app = patch(app, '  }\n  function moveCamera', '    } finally { drawViewport = null; }\n  }\n  function moveCamera');
    app = patch(app, 'function jumpTo(ref){', 'function jumpTo(ref){window.CHAPTER_VISUAL_BRIDGE?.navigate(ref);');
    app = patch(app, 'if(!ff?.length)return;', 'if(!ff?.length)return;window.CHAPTER_VISUAL_BRIDGE?.resetZoomTracking();');
    app = patch(app, 'renderContextPlaces();if(move)moveCamera(sceneCamera(),animate);',
      'renderContextPlaces();if(move){window.CHAPTER_VISUAL_BRIDGE?.resetZoomTracking();moveCamera(sceneCamera(),animate);}');
    app = patch(app, 'else if(changed&&paragraphChanged&&state.follow)moveCamera(sceneCamera());',
      'else if(changed&&paragraphChanged&&state.follow){window.CHAPTER_VISUAL_BRIDGE?.resetZoomTracking();moveCamera(sceneCamera());}');
    app = patch(app, "const rect=$('#map').getBoundingClientRect();mapSize={w:rect.width,h:rect.height};",
      "const map=$('#map');mapSize={w:map.clientWidth,h:map.clientHeight};");
    app = patch(app, 'if(state.follow||!state.camera)moveCamera(sceneCamera(),animate);else drawMap();',
      'if(state.follow||!state.camera){window.CHAPTER_VISUAL_BRIDGE?.resetZoomTracking();moveCamera(sceneCamera(),animate);}else drawMap();');
    app = patch(app, 'function zoom(factor){setFollow(false);const scale=Math.max(250,Math.min(1800000,state.camera.scale*factor));moveCamera({...state.camera,scale});}',
      `function zoom(factor,fromBridge=false){
    if(!fromBridge&&window.CHAPTER_VISUAL_BRIDGE?.zoomBy){window.CHAPTER_VISUAL_BRIDGE.zoomBy(factor);return;}
    setFollow(false);
    // Canonical viewer bounds already limit bridge zoom relative to this view.
    // Apply its ratio atomically so rapid input cannot compound an in-flight frame.
    const scale=fromBridge?state.camera.scale*factor:Math.max(250,Math.min(1800000,state.camera.scale*factor));
    moveCamera({...state.camera,scale},!fromBridge);
  }`);
    const api = `
  // Bridge to the React-owned visible reader; map implementation stays original.
  window.CHAPTER_VISUAL_BRIDGE?.connectKashgar({
    state, zoom, reset: () => resumeReading(false),
    applyAnchor(next) {
      if (state.lang !== next.language) {
        state.lang = next.language; renderLanguage(); state.cameraParagraph = null;
      }
      if (!state.opened) enterReading();
      const p = document.querySelector('#p-' + next.section + '-' + next.paragraph);
      if (!p) return;
      const line = Math.min(150, readerScroll.clientHeight * .22);
      readerScroll.scrollTop += p.getBoundingClientRect().top - readingTop() - line + Math.min(p.getBoundingClientRect().height - 1, p.getBoundingClientRect().height * next.progress);
      updateScroll();
    }
  });
`;
    app = patch(app, '  // Public read-only diagnostics', api + '\n  // Public read-only diagnostics');
    writeFileSync(join(target, slug, 'app.js'), app);
  }
}

writeFileSync(join(target, 'SOURCE.json'), JSON.stringify({
  repository: 'https://github.com/esstherc/bittersweet-journey',
  commit: sourceCommit,
  viewerVersion: chapterVisualVersion,
  chapters,
  adaptation: 'Original map HTML, CSS, geography, terrain and narrative renderer code. Source reader is an offscreen geometry driver; React renders the visible original text. Local bridge synchronizes language, section and paragraph. External Google Fonts, optional Mapbox, analytics, audio, page transitions and site navigation are excluded. Fonts are local. Frame storage is memory-only.',
}, null, 2) + '\n');
console.log(`Imported ${chapters.length} original chapter map renderers.`);
