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

## Final-release checks — November 26, 2026

- Lint, 24 unit tests and the production build passed.
- The production-build suite passed all 63 browser tests across Chromium, Firefox and WebKit.
- After centralizing reader visits so the journal opens the current chapter, all 9 chapter-directory regression tests passed against a fresh production build.
- All 63 browser tests also passed against the deployed GitHub Pages website; its entry bundle matched the local production build.
- Live Firefox tests wait for images around deliberate reloads. A cancelled SVG request during immediate route exit is checked for successful HTTP retrieval and decoding of any still-rendered image; HTTP, console and page errors still fail the suite.
- Coverage includes all nine readers, bilingual bookmarks, immediate unique seal saving, all five ending scenes, search/filter combinations, empty results, journal persistence, backup validation and cancel/confirm restoration.
- Portrait reading at 390×844, landscape reading, keyboard controls, browser storage failures, audio and WebGL fallback are covered. Accessibility scans and visual inspections cover the new directory, journal and portrait readers.
- Existing v1 saves retain bookmarks and seals; missing journal fields become empty notes.

## Current limits

My Hometown includes its authorized chapter text. Eight other chapters contain original project guides with source links and location maps. Vite reports a nonblocking size advisory for the shared geography dataset (about 2.21 MB, or 0.83 MB gzip). Results cover the tested scenarios and browser versions.
