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

## Final-release checks — November 29, 2026

- Lint, 24 unit tests and the production build passed.
- All 87 browser tests passed against both the local production build and the deployed GitHub Pages website across Chromium, Firefox and WebKit.
- Fixed cross-tab bookmark restores/resets and stale storage-event echoes; 18 regression tests cover both reader types, English/Chinese, restored notes, reloads, and ordinary scrolling without position jumps.
- Fixed clipped book covers at 320×568; 6 regression tests check both editions' bounds and touch selection across all three engines.
- The deployed HTML and all 18 generated JavaScript/CSS files matched the local production build by SHA-256.
- The application release tested was `25780bb`; its GitHub Actions build and Pages deployment succeeded. The public `AI.txt` blob also matched the local file.
- `npm audit --omit=dev` reported no known production dependency vulnerabilities.
- Live Firefox tests wait for images around deliberate reloads. A cancelled SVG request during immediate route exit is checked for successful HTTP retrieval and decoding of any still-rendered image; HTTP, console and page errors still fail the suite.
- Coverage includes all nine readers, bilingual bookmarks, immediate unique seal saving, all five ending scenes, search/filter combinations, empty results, journal persistence, backup validation and cancel/confirm restoration.
- Portrait reading at 390×844, landscape reading, keyboard controls, browser storage failures, audio and WebGL fallback are covered. Accessibility scans and visual inspections cover the directory, journal and portrait readers; narrow-phone checks also cover 320×568.
- Existing v1 saves retain bookmarks and seals; missing journal fields become empty notes.
- Nine bilingual chapters, the final demo script, credits and `AI.txt` were checked for consistency. The team's AI estimate, roles and separate pre/post-check-in hours remain documented in `AI.txt`.

## Current limits

My Hometown includes its authorized chapter text. Eight other chapters contain original project guides with source links and location maps. Vite reports a nonblocking size advisory for the shared geography dataset (about 2.21 MB, or 0.83 MB gzip). Results cover the tested scenarios and browser versions.
