# Readers and saved progress

All nine locations are open. My Hometown contains the five-section bilingual chapter. The other eight locations reproduce the authorized source chapters, retaining their original 4–6 sections and independent English/Chinese paragraph arrays. Original opening artwork and chapter maps accompany the text.

## Components

- `Onboarding` presents the opening scenes and a Continue reading entry.
- `ChapterReader` displays My Hometown and its paragraph-driven geography.
- `GuideReader` renders the other eight literary chapters as React text, section controls, credits and completion actions.
- `GuideMap` synchronizes a local isolated original visual engine with the React reader’s section, paragraph and language. Original SVG maps, terrain renderers and place interactions retain their chapter-specific behavior; removing the frame releases its document and animation resources.
- `LibraryPage` searches English and Chinese titles, filters reading status, and links to each saved section.
- `JournalPage` saves one reflection per chapter and exports or restores a validated JSON journey backup after confirmation.
- `EndingPage` presents five original concluding scenes after nine seals are collected.

React Context owns language, reading progress, reflections and completion. Readers and forms work in portrait; the phone atlas offers landscape guidance and a link to Chapters. Effects clean up map listeners, animation frames, observers and WebGL resources.

## Reading and completion

Every chapter saves its current section and visited sections in this browser. Returning restores the section heading. Switching language keeps the same section. Older v1 My Hometown bookmarks remain compatible.

A seal requires visiting every section, reaching the end and choosing Collect seal. Completion saves immediately before its animation, so leaving the reader cannot cancel the award. Repeated visits keep one seal per chapter.

Reset clears all bookmarks, journal notes and seals while retaining language. Backup restore replaces the current journey, including its language choice. Blocked storage keeps the interface usable for the current visit. After nine unique completions, My seals links to the ending. The portrait atlas prompt also offers a direct ending link, so a phone can reach the reward without rotating.

Chapter text and visual assets follow the pinned source repository. Original source labels and edition differences are retained; English and Chinese paragraph counts need not match. Earlier valid bookmarks, reflections and earned seals remain; unfinished chapters require visiting every section in their expanded structure. Credits are in [ATTRIBUTION.md](../ATTRIBUTION.md).
