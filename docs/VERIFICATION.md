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

## Final recording check — December 1, 2026

- A real failed iframe request exposed clipping of the retry button at 320×568: only 85.4% was visible. The error overlay now has safe centering, scroll containment, compact portrait spacing and a 44px retry target. New checks cover five viewport sizes in both languages, continued reading during failure and retry without losing the passage.
- An embedded map's graphics-recovery reload could leave the parent marked ready if the reload stalled. The viewer now announces loading before self-reload, which rearms the parent's timeout and retry state. A new regression exercises normal recovery, an interrupted recovery request, the real 15-second watchdog and successful retry while preserving the Chinese passage and reading position. The shared viewer version is `2026-12-01-map-recovery-2`.
- The recording script now explicitly changes Dujiangyan sections to demonstrate a visible map update, and uses a general 390×844 browser-preview cue. The AI disclosure includes these recovery fixes; the code estimate, roles and reported hours are unchanged.
- A final in-app-browser check found that a classic scrollbar leaves 305px of content space in a 320px preview, while the body's fixed 320px minimum caused 15px of horizontal overflow. The minimum now respects available width. A separate regression covers all nine bilingual readers, Chapters, Journal, Seals and bilingual book selection at 305px, with narrow failure/retry checks as well. The real in-app browser then measured client, body and scroll widths of 305px in both languages, with 44px section controls and no horizontal overflow.
- The clean final production candidate passed lint, all 37 unit tests and the complete browser suite: 181 passed, two intentionally skipped non-Chromium touch injections, zero failures (7.2 minutes). All six new failure/recovery cases and the three narrow-width tours passed across the three engines, alongside bilingual reading, real input, backup/restore, accessibility, nine seals and all five ending scenes.
- The deployed site's Chinese search, section-two resume/reload, journal save/reload and language changes were manually rehearsed in the in-app browser. The test note was restored to its original value. Independent source checks confirmed 43 sections and 553 paragraphs per language match the pinned source manifest. GitHub reports `esstherc` has write access.
- Recovery release `165fae6` passed Actions run `46721120548` and all 42 focused live checks. The initial file audit matched 182/183 files and received one GitHub Pages 503 for Fish Tail's terrain data; that file returned 200 with the expected hash on three consecutive uncached rechecks. All 183 files were thereby verified.
- Final width release `2c2673d` passed Actions run `46725258553`. All 183 production files matched their published copies in a fresh audit with no mismatches. The six focused live width/retry cases passed across all three engines (2.0 minutes). The in-app browser then verified the deployed minimum-width rule, bilingual 305px content/scroll widths, actual wheel reading and zero JavaScript errors; desktop size and the section-two reading view were restored for recording.

## Reading-map corrections — December 1, 2026

- Viewer zoom is limited to 1–1.8× and scales geographic artwork while keeping map controls, captions and source drawers in the viewport. Section changes and Reset view restore the reading view; controls wait for a ready frame.
- Terrain labels and flat SVG maps use unscaled local dimensions, so zoom does not change their projection coordinate system. Collision bounds account for the displayed scale. Kashgar's native camera shares the viewer's zoom state and returns to the narrative view as reading advances.
- Dujiangyan map points now return to the section heading when no paragraph is specified; Kashgar's explicit paragraph targets remain intact. Embedded map HTML and all 84 local script/style references share a version token so updated pages request matching viewer code. A fresh importer run reproduced all 50 generated HTML/JS files and the source manifest.
- Lint, all 37 unit tests and the production build passed. All 24 new map cases passed across Chromium, Firefox and WebKit. The full 174-case run passed 171 cases, skipped two Chromium-only touch injections in other engines, and exposed one WebKit accessibility-scan timing issue: Reset changed from disabled to enabled during the scan. A trace and isolated probe confirmed the stable enabled button has 13.76:1 contrast and no Axe violations. Waiting for map readiness alone still exposed one stale-style result in five repeats. The mobile test now also waits for the enabled button's painted opacity, retaining every accessibility rule; all six portrait tests passed across the three engines, followed by five successful WebKit repeats. No application changes were needed for this scan correction.
- In-app-browser checks covered all eight embedded maps in both languages at desktop and 390px portrait sizes: zoom limits, reset, section/language synchronization and reachable source drawers. Hometown land-map zoom, drag and reset, Dujiangyan drawable-point navigation, Kashgar map-card-to-paragraph navigation, and Taoist Tower's annotation at 320px were also exercised. No console errors were recorded. Phone sizes are responsive emulation, not physical-device tests.
- Application release `a1d5328` passed Actions build/deploy run `46712245766`. All 183 production files matched the published site by SHA-256; the public GitHub `AI.txt` blob matched the local file.
- The first focused live run was interrupted by confirmed macOS clamshell sleep (128 seconds), followed by another 60-second sleep and connection loss. Traces aligned the stalled inputs/teardown with sleep, and Firefox's initial-document DNS errors with wake. A fresh sequential live run, with existing assertions and timeouts retained, passed all 55 runnable cases in 4.4 minutes; the two non-Chromium touch injections were intentionally skipped. This covers 24 map cases, 27 bilingual wheel/keyboard cases, the all-nine bilingual touch tour, and the nine-seal ending flow in all three engines.
- The eight-map desktop and 390px portrait checks were repeated on the deployed site in English and Chinese. Dujiangyan section-heading navigation, Kashgar map-card-to-paragraph navigation, and Hometown zoom/drag/reset were also verified in the in-app browser. No console errors were recorded. The published reading page was left open for recording preparation.

## Natural scrolling correction — December 1, 2026

- A user report exposed an input-coverage gap in the earlier checks. The eight guide readers lacked the open-reader class, so a legacy curtain rule applied `overflow: hidden`. Programmatic scroll positioning still worked, which is why the earlier suite missed blocked wheel and touch input.
- The guide readers now declare their open state, consistently with My Hometown. The original text, visual engines and map interaction controls are unchanged.
- The defect was reproduced in the in-app browser: a wheel gesture left Dujiangyan at scroll position zero. On the corrected local production build, all nine chapters in both languages passed actual in-app-browser wheel and PageDown checks (18 reading views).
- New regression tests use real wheel and keyboard input in all three browser engines, plus native touch gestures in Chromium for all nine bilingual readers. Wheel/keyboard tests check movement, saved section and map-section synchronization; touch tests check actual swipe movement. The old release failed both real-wheel and touch checks on Dujiangyan. Firefox/WebKit touch cases are explicitly skipped because this gesture injector requires Chromium; they retain the wheel/keyboard checks.
- The corrected local production build passed lint, all 37 unit tests and all 120 existing browser scenarios. All 28 runnable new input cases were verified (27 in the final input batch and the remaining WebKit case in a focused rerun); two Chromium-only gesture cases are skipped in the other engines. Keyboard tests wait for native scroll completion before sending the next key, while wheel tests assert actual displacement. The same section, bookmark and map synchronization assertions remain in place.

## Earlier checks — November 30, 2026

- Lint, 37 unit tests and the production build passed.
- The local production run passed all 120 browser tests across Chromium, Firefox and WebKit. All 120 deployed scenarios were also verified: 119 passed in the full live run; the remaining Chromium case completed every UI assertion but reported one transient GitHub Pages 503 for the Fish Tail opening image. The image then returned HTTP 200 with the correct hash on three consecutive fetches. The affected nine-chapter scenario passed nine strict live repeats (three per engine), with HTTP, console and page-error checks retained.
- Application release `4ccb948` deployed successfully. All 183 files in a clean production build matched their published copies by SHA-256, including original chapter assets and all 48 fallback images. The public `AI.txt` blob matched the local file.
- The deep audit found and fixed a completion boundary in both readers: browser focus/scroll adjustments could disable the visible collection button because blank padding remained below it. Completion now checks the end of the literary text and still requires every section. New mouse/keyboard regressions failed against the old release and passed in all three engines.
- Taoist Tower's final English map annotation now fits its measured text width instead of clipping on narrow screens. Its wording and all geographic coordinates are unchanged. Tests cover English/Chinese at 320px, 360px, 390px and landscape widths.
- Every English/Chinese paragraph in the nine selected chapters matches source commit `5e54637a490e28b41151c587d6752add62f445ea`; independent source hashes cover native section headings and paragraph arrays. Mogao edition differences remain intact.
- The eight additional chapters retain their original 4–6 sections, opening artwork, SVG maps, terrain, paragraph scenes and geographic source notes. Tests check actual rendered geometry/pixels and native map state, including Mogao dynasty changes, Kashgar map-to-text navigation and Fish Tail place highlighting.
- All 48 bilingual static fallback views were rendered from the original maps. Tests disable WebGL and verify real map images, section/language changes and continued reading.
- Portrait layouts at 320×568 and 390×844 retain all six section controls without overflow. Production CSS keeps chapter and footer controls at least 44×44 pixels in portrait and landscape. Landscape reading, keyboard controls, audio, accessibility scans, blocked storage and corrupt-save recovery are covered.
- Kashgar caches viewport geometry once per draw to avoid repeated SVG layout in Safari. Headless WebKit tests run one worker at a time; Chromium and Firefox retain parallel workers.
- Deliberate reader exits and reload tests wait for the embedded map document, fonts and images. HTTP, console, page and request errors still fail the suite; cancelled images are individually retrieved/decoded.
- Short Dujiangyan map panes frame the original river, waterworks and Qingcheng geometry at a readable scale. The ninth seal now exposes an ending shortcut in the portrait atlas prompt. All five ending screens were checked in both languages at 320px and 390px; mobile checks use responsive browser emulation, not physical devices.
- An additional 56 normal-motion mobile checks covered all nine chapters in both languages, journal typing and reload, search, reset controls and all five ending scenes.
- The recording operations were rehearsed end to end in a separate hardware-accelerated Chromium window with normal animation. Eight preparation seals were earned through the UI, followed by Chinese search, section-two resume/reload, journal editing, actual downloaded-backup restoration, language switching, the ninth seal, all five ending pages and a 390px phone preview. The public AI disclosure matched the local file. No JavaScript or HTTP errors occurred; Mogao returned to the atlas in 1.86 seconds. The earlier 6–7 second teardown delay was specific to the headless software renderer.
- Existing bookmarks, notes and earned seals survive the expanded chapter structure. Unfinished chapters require every native section before a new seal can be collected. Cross-tab reset/restore tests still pass.
- Search/filter combinations, private notes, backup validation, confirm/cancel restoration, nine unique seals and all five bilingual ending scenes remain covered.
- `npm audit --omit=dev` reported no known production dependency vulnerabilities. The demo, AI disclosure, source attribution and chapter labels were updated together.

## Current limits

All nine selected web chapters now contain authorized original text and translation. The eight additional chapters retain the source project’s 4–6 sections and chapter-specific visual engines. English/Chinese edition differences are retained. Browsers without WebGL receive bilingual static views rendered from those same original maps; terrain interaction requires WebGL. Vite reports a nonblocking size advisory for the shared geography dataset (about 2.21 MB, or 0.83 MB gzip). Results cover the tested scenarios and browser versions.
