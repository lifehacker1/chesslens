# Classical sparring format, mobile-first acceptance

Base: actual deployed reader commit `4f16ba89702b0d0712fdae15df44253773c6f108` (Pages 52586143331, 1,007 checks). Candidate: existing shared TabStrip now includes Classical 60+30 in the checkpoint practice choices and New Game clock categories. No CSS, dock, board, engine or storage schema change.

Matched synthetic Lasker–Capablanca opening checkpoint (no personal game data), Chromium 1× DPR, default preferences, browser viewport in CSS pixels. Before used verified Pages artifact; after used exact local production bundle. Both selected the last available practice format and opened Play setup. Captures centered on format/category controls rather than full board. Selected screenshots: [comparison](comparison.jpg). All four viewport measurements below come from actual renders.

| Phone viewport | Board before → after | Learn format controls | Setup clock categories | Horizontal overflow |
|---|---:|---:|---:|---|
| 360×640 | 218 → 218 | 4 × 44px | 6 × 44px | None |
| 390×844 | 344 → 344 | 4 × 44px | 6 × 44px | None |
| 407×904 | 361 → 361 | 4 × 44px | 6 × 44px | None |
| 844×390 | 440 → 440 | 4 × 44px | 6 × 44px | None |

The existing wrap behavior makes a second row when the content does not fit. All buttons retain their shared control height and labels without overflow. No new one-off graphical controls. Dock extents/styles unchanged; its vertical location can reflect the existing transient auto-hide state at capture. The new format does not alter the source board, solved counter or original default. The targeted browser regression clicks the choice, checks center hit targets and original checkpoint after reveal, confirms actual 60+30 clocks and increment, saves, resumes and enters Review with the divergent practice line.

Physical Android touch, haptics and foreground recovery still require separate device testing.
