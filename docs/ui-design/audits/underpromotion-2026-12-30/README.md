# LE17 — shared promotion picker on mobile

Baseline: actual Pages #125, `9d08c30af3436dea020859ca724ac363e9e92d13`, verified artifact fingerprint `0c3043973667c4576520e03fda498e170e3939ea062053a233cf5b314b4c331f`. Candidate: this PR; production Chromium in touch/mobile emulation, DPR 1, clean synthetic preferences, same default app/board/piece theme. Tested portrait before landscape and desktop. The existing Windmill lesson is the unchanged comparison; the new tactics use the same board and promotion picker.

| Viewport | Windmill board before / after | Promotion board | Document width | Dock height before / after |
| --- | --- | --- | --- | --- |
| 360 × 640 | 270 / 270 px | 270 px | 360 px | 73.6875 / 73.6875 px |
| 390 × 844 | 344 / 344 px | 344 px | 390 px | 64 / 64 px |
| 407 × 904 | 361 / 361 px | 361 px | 407 px | 64 / 64 px |
| 844 × 390 | 440 / 440 px | 440 px | 844 px | 46 / 46 px |

Every promotion button and Cancel passed Playwright trial hit testing after scrolling into view, at 78/68/81/77/82 × 44 px (Queen/Rook/Bishop/Knight/Cancel) across all four viewports. Actual Queen and Rook selection, draw feedback, retry and legal mating continuation were performed at each size. The dock and CSS are unchanged, and the long new heading wraps without horizontal overflow. The previous build still displays the synthetic original Morphy solve even when the additional new progress key exists; the candidate retains and displays the old ID. The screenshot of the new draw uses an unsolved exercise to avoid suggesting a failed attempt grants credit.

[Matched 390 × 844 capture](comparison.jpg) — baseline Windmill, candidate Windmill, promotion picker and actual stalemate feedback. Counts differ intentionally because two new motifs were appended. Below-board actions remain scrollable under the existing dock. Physical Android acceptance, including real haptics and touch, remains separate; owner self-review only.

Candidate fingerprint `cf8fa287c0be96a73049512d8dca06e330deee3cbe5319026afd4c0e7d60909f`, 8,743 output paths; compared with deployed #125 exactly 12 app paths differ (five old/new JS bundles, index and worker). All corpus, other data, engine/static and CSS bytes unchanged. Public release verification follows merge.
