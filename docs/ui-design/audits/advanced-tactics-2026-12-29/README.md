# Advanced tactics correctness slice: phone audit

Matched real Chromium mobile-emulation captures (DPR 1, touch/mobile, default Obsidian Jade and current board/piece preferences). Baseline is verified live PR #102 artifact, whose advanced-tactics component/data/style are unchanged at the PR #104 integration base. Candidate uses the real production build, not a mockup.

| Viewport | Before board width | After board width | Page width / minimum action height |
| --- | ---: | ---: | --- |
| 360×640 | 270 | 270 | 360 / 44 px |
| 390×844 | 344 | 344 | 390 / 44 px |
| 407×904 | 361 | 361 | 407 / 44 px |

- [Before, 390×844](before-390.png)
- [After, 390×844](after-390.png)
- [Actual Qf8 defence and retry state, 390×844](refutation-390.png)

The incorrect check now moves the rook to e8 and the defending queen to f8 on the same board. No completion is awarded, Hint and Play are inactive while the refutation is displayed, and Try again restores the initial position. Board geometry, toolbar, timer and dock are unchanged. At 360×640 the feedback and exercise actions can require downward scrolling under the existing auto-hide dock; the mobile test exercises the actual retry action and completion. The 390/407 screenshots show the feedback directly. No changes were made to the dock or theme. Physical Android touch/haptics/rotation acceptance remains separate.
