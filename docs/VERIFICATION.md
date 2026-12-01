# Testing

## Run checks

```sh
npm run lint
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

To test the published site:

```sh
PLAYWRIGHT_BASE_URL=https://james-fu9.github.io/CS571_bittersweet-journey/ npm run test:e2e
```

## Recording-readiness checks — November 30, 2026

- Lint, 37 unit tests and the production build passed.
- The local production run passed all 111 browser tests across Chromium, Firefox and WebKit. All 111 deployed scenarios were also verified: 110 passed in the full live run; the remaining Firefox case reported canceled font downloads during an intentional route exit. After waiting for asset readiness before that exit, the case passed nine live repeats (three per engine), with strict request-error checks retained.
- Application release `6040901` deployed successfully. All 183 files in a clean production build matched their published copies by SHA-256, including original chapter assets and all 48 fallback images. The public `AI.txt` blob matched the local file.
- Every English/Chinese paragraph in the nine selected chapters matches source commit `5e54637a490e28b41151c587d6752add62f445ea`; independent source hashes cover native section headings and paragraph arrays. Mogao edition differences remain intact.
- The eight additional chapters retain their original 4–6 sections, opening artwork, SVG maps, terrain, paragraph scenes and geographic source notes. Tests check actual rendered geometry/pixels and native map state, including Mogao dynasty changes, Kashgar map-to-text navigation and Fish Tail place highlighting.
- All 48 bilingual static fallback views were rendered from the original maps. Tests disable WebGL and verify real map images, section/language changes and continued reading.
- Portrait layouts at 320×568 and 390×844 retain all six section controls without overflow. Production CSS keeps chapter and footer controls at least 44×44 pixels in portrait and landscape. Landscape reading, keyboard controls, audio, accessibility scans, blocked storage and corrupt-save recovery are covered.
- Kashgar caches viewport geometry once per draw to avoid repeated SVG layout in Safari. Headless WebKit tests run one worker at a time; Chromium and Firefox retain parallel workers.
- Deliberate reader exits and reload tests wait for the embedded map document, fonts and images. HTTP, console, page and request errors still fail the suite; cancelled images are individually retrieved/decoded.
- Short Dujiangyan map panes frame the original river, waterworks and Qingcheng geometry at a readable scale. The ninth seal now exposes an ending shortcut in the portrait atlas prompt. All five ending screens were checked in both languages at 320px and 390px; mobile checks use responsive browser emulation, not physical devices.
- Existing bookmarks, notes and earned seals survive the expanded chapter structure. Unfinished chapters require every native section before a new seal can be collected. Cross-tab reset/restore tests still pass.
- Search/filter combinations, private notes, backup validation, confirm/cancel restoration, nine unique seals and all five bilingual ending scenes remain covered.
- `npm audit --omit=dev` reported no known production dependency vulnerabilities. The demo, AI disclosure, source attribution and chapter labels were updated together.

## Current limits

All nine selected web chapters now contain authorized original text and translation. The eight additional chapters retain the source project’s 4–6 sections and chapter-specific visual engines. English/Chinese edition differences are retained. Browsers without WebGL receive bilingual static views rendered from those same original maps; terrain interaction requires WebGL. Vite reports a nonblocking size advisory for the shared geography dataset (about 2.21 MB, or 0.83 MB gzip). Results cover the tested scenarios and browser versions.
