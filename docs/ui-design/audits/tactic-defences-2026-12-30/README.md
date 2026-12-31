# LE23 matched mobile evidence

[Task](../../../tactic-defence-practice-v1.md) · baseline live #137, `737edc76578ce6fc155bc4552374c236938d04b7` verified Pages ZIP 18245558322. The comparison is from a clean Chromium mobile-rendering context (390 × 844 CSS px, DPR 1, touch enabled), actual prior Pages bytes versus candidate production build. No personal data. Same Réti model mate, same scroll anchor, original theme and preferences. The third panel is the alternative reply, Black king e8.

![Matched model board, alternate board and action layouts](comparison.jpg)

- Board x=23, y=171.39, 344 × 344 CSS px before and after. At mate, old label “White to move” replaced by “Checkmate”; prior solved marker remains.
- New action x=23, width=213, height=44 CSS px, using the existing action primitive and wrap; no CSS/board/dock change. On scroll the existing dock hides, revealing controls.
- New focused mobile test passed 360 × 640, 390 × 844, 407 × 904 and 844 × 390 bounds, branch-specific hints, actual alternate mating plies, focus return, cycle, reveal/refutation and persistence. Existing seven mobile skill-pack tests passed on first run; the new test initially matched hidden Review's Rd8# and the actual hint, so the locator was scoped to the Learn paragraph and passed on isolated recheck. No runtime, timeout, assertion or retry changes for that test-selector repair. All eight desktop checks then passed.
- Physical device haptics, app shell, keyboard and rotation remain independently unverified.
