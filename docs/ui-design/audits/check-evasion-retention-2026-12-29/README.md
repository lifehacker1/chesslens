# Delayed check: phone-first screen comparison

Reference: actual verified PR #108 public artifact (f0ba7720f66d113979e77dfdca85f4196c3ba2e0); #110 only changed Anand course content. Candidate base a7e2b23785433e80a3de95d4269c1a048986e315. Identical synthetic six-result fixture, no personal game or account data. Chromium DPR 1, Obsidian Jade app theme, Classic Green board and ChessLens sculpted pieces, portrait 390×844. These are rendered app captures, not mockups or physical Android results.

- [Before results](before-results-390.png): six original scores, coaching evidence and review.
- [After results](after-results-390.png): same before/after results, explicit delayed check action placed above coaching evidence for reachability. Original review and practice remain below. Initial placement below coaching details was rejected because the primary action approached the dock.
- [After active](after-active-390.png): same shared board, 90-second timer and existing menu. No source, answers, hints or review control.

| Viewport | Active board | Tool height | Dock height | Horizontal overflow |
|---|---:|---:|---:|---:|
| 360×640 | 270×270 | 44 | 73.69 | 0 |
| 390×844 | 344×344 | 44 | 64 | 0 |
| 407×904 | 361×361 | 44 | 64 | 0 |
| 844×390 | 270×270 | 44 | 46 | 0 |

Portrait controls clear the dock. Landscape uses existing scrollable lesson presentation and top dock; board stays within viewport height minus 110px when scrolled into view. Matched results screens have zero horizontal overflow at all four sizes. No CSS, theme, renderer, dock, or personal storage schema change. Physical Android and human difficulty matching remain separate acceptance work.
