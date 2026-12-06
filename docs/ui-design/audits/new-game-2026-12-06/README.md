# New Game UI audit — 6 December 2026

## Baseline and method (recorded before application edits)

Baseline: `9f10a72` (the fetched, deployed-source branch, not the older local
`be3ae8d`). Earlier comparison: `713e07c` Current setup capture in
[the screenshot catalogue](../../screenshots/README.md), plus source history
`112d654` (dedicated workspace), `b7a7d8e` (Jade preview), `3d7f2b5`
(stable board/focused play), and `f1e7786` (app-wide light themes).
No separate pre-migration build was run; historical screenshots/source support
attribution, not a claim of testing every old revision.

Chromium 156.0.8078.79, Linux headless, production Vite preview. Fresh browser
contexts, default Classic Green/sculpted pieces, reduced motion, ordinary initial
position. All four app themes at 1440×900, 390×844, 360×640 and 844×390.
Before screenshots are unedited evidence in `before/`; `metrics.json` records
geometry, rendered colours and overflow. Enlarged text uses a 32px body (200% of
the normal body), not a physical-device/browser-zoom certification. Thinking
captures hold the engine script request; active games otherwise use real Stockfish.
Save errors use a conflicting IndexedDB revision, never fabricated success UI.

## Findings and reproduction

| ID | Severity / origin | Reproduction and actual result | Expected / cause / remedy |
|---|---|---|---|
| NG-01 | Medium, theme migration regression | New game → Play against Stockfish → choose Jade, Ivory or Sky. Start game looks like a secondary button. See `before/mobile-jade-setup.png` and desktop equivalent. | One accent action, as in the old Current capture. The generic themed button selector's `:not(.study-board button)` contributes specificity and beats the primary-action rule. Lower the generic exclusion's specificity; test **computed** colours, not just token definitions. |
| NG-02 | High, migration layout regression | Open setup/active play at 360×640 or landscape. Appearance settings occupy the top of the destination; board begins at y=384 in small Jade setup, or y=364 in 390px-high landscape. Active turn status is below the board, player rows and promotion selector. | Keep task controls/turn status ahead of secondary preferences; move compact appearance controls after the workspace, put status above the board on small screens, keep it adjacent on desktop. Content may scroll, but status must not require scrolling past the board. |
| NG-03 | Medium, pre-existing Review defect | Compare Review a8/h1 against New Game a8/h1 in `before/*-review.png` and setup captures. Review paints them dark; Play/Learn correctly paint them light. | a1 dark, h1/a8 light, independent of rotation. Review uses a zero-based file number with reversed parity; StudyBoard uses the correct algebraic-square formula. Share one colour helper and verify all 64 squares and both orientations. No change to FEN, piece placement or move rules. |
| NG-04 | Medium, recent play-board regression | New Game setup, choose either side. Unlike the old Current capture and Review, there are no visual coordinates. | Show unobtrusive rank/file labels at board edges, rotating with the view, with contrasting ink for each square colour. Keep spoken square labels; mark visual coordinates aria-hidden. |
| NG-05 | Medium, inherited workspace layout weakness | During a desktop save conflict, the message and recovery buttons are below the entire board even though the right column has room. See `before/desktop-jade-save-error.png`. Optional full-width rows and loose recovery siblings depend on implicit grid placement. | Explicit named grid areas for header/context/setup-or-status/board/details/feedback. Group recovery with its error; wrap setup and heading actions with no forced nowrap. Preserve confirmation, save recovery and keyboard names. |

## Follow-up confirmation check

On the `6adfa89` baseline, choosing End game during a resumed Stockfish game left focus on the trigger in both Edge projects. The 390 × 844 mobile failure capture showed the board and menu but no confirmation. The focused reproduction wrote screenshots and traces to `test-results/confirmation-before/`.

The mobile layout places feedback above the board and game actions below it. Opening a confirmation now scrolls the safe action into view and focuses it. Escape and Keep playing return focus to the trigger, and leaving New Game clears the confirmation. The browser regression checks that the safe action receives focus, enters the viewport and can be dismissed without ending the game.

After the fix, the production preview built successfully and the focused UI suite passed 68 checks, with the two existing desktop skips. All 123 unit tests passed when run separately from the browser suite.

## Checks without a reproduced defect

Standard-size captures did not show horizontal overflow or incorrect Play/Learn
square parity. The 200% body-text capture reflows without horizontal overflow;
its oversized wrapping makes the hierarchy harder to scan, so preserve that
no-overflow behavior while simplifying the layout. Existing focus mode keeps
an exit control, and the two player rows track the chosen side. Do not attribute
all historical issues to the light-theme migration.

Loading, engine thinking, stopped/ended games, save conflicts, focus mode,
keyboard controls, solid surfaces and theme/state independence are covered by
the existing real-engine suites and the additional audit checks recorded below.
Physical Android touch/scrolling and assistive-technology testing remain manual.


## Fixes and reviewed comparisons

All five findings are addressed in the accompanying changes. This is a UI-only
change to play/review rendering; it does not migrate saved data, change move rules
or replace engine handlers. `play.css` now has one named grid layout rather than
successive definitions that undo one another. Mobile status/feedback order is
explicit. The theme exclusion uses `:where` to avoid unintentional specificity.
The primary-action test additionally caught the old Current hover style taking
precedence after a pointer trial; the primary rule now owns that state too.

| State | Before | After |
|---|---|---|
| Mobile Jade setup | [Before](before/mobile-jade-setup.png) | [After](after/mobile-jade-setup.png) |
| Small Jade setup | [Before](before/small-jade-setup.png) | [After](after/small-jade-setup.png) |
| Desktop Jade setup | [Before](before/desktop-jade-setup.png) | [After](after/desktop-jade-setup.png) |
| Landscape Jade setup | [Before](before/landscape-jade-setup.png) | [After](after/landscape-jade-setup.png) |
| Active mobile Sky | [Before](before/mobile-sky-active.png) | [After](after/mobile-sky-active.png) |
| Desktop save conflict | [Before](before/desktop-jade-save-error.png) | [After](after/desktop-jade-save-error.png) |
| Mobile save conflict | [Before](before/mobile-jade-save-error.png) | [After](after/mobile-jade-save-error.png) |
| Mobile engine thinking | [Before](before/mobile-jade-thinking.png) | [After](after/mobile-jade-thinking.png) |
| Finished game | [Before](before/mobile-jade-finished.png) | [After](after/mobile-jade-finished.png) |
| Focused play | [Before](before/mobile-sky-focused.png) | [After](after/mobile-sky-focused.png) |
| Enlarged body text | [Before](before/small-sky-large-text.png) | [After](after/small-sky-large-text.png) |
| Review board colours | [Before](before/mobile-review.png) | [After](after/mobile-review.png) |

The folders also contain Current/Ivory/Sky setup at all four sizes, Black-side
setup, desktop thinking/finished states and machine-readable metrics. These are
reviewed evidence, not new golden-image assertions. No previous approved golden
was replaced. A short landscape viewport still requires scrolling; tests check
reachable controls and no overflow rather than pretending everything fits above
the fold. At 360px Jade setup, board top moves from 384px to 246px; board width
remains 314px. At desktop it remains 490px wide.

## Verification and limits

- Unit suite: **123 passed** (including the new all-square colour contract).
- TypeScript/Vite production build: passed; existing large-chunk advisory remains.
- New audit browser tests: **6 passed**, after diagnosing and fixing the primary
  Current hover style revealed by the first run (4 passed, 2 failed).
- Focused `test:ui`: **68 passed, 2 skipped**. Skips are the existing mobile-only
  checks in the desktop project. Includes real engine, offline/reload, recovery,
  preserved revision/state, focused play and independent theme/piece settings.
- Full browser release gate: **180 passed, 2 skipped** in 4.9 minutes. The two
  skips are the existing mobile-only checks in the desktop project.
- Capture commands: `CHESSLENS_TEST_EXECUTABLE_PATH=/usr/bin/chromium node
  scripts/capture-new-game-audit.cjs <output>` and equivalent
  `scripts/capture-new-game-states.cjs`, using a production preview at port 4190.
  Baseline captures used the same script logic from a temporary audit helper
  before application edits; checked-in scripts default to ignored output.
- Automated runs used `CHESSLENS_TEST_EXECUTABLE_PATH=/usr/bin/chromium` and
  `CHESSLENS_TEST_SKIP_SERVER=1` against the freshly built production preview.
  No test skip/retry or screenshot-golden update was added.
- Manual review covered the paired mobile/desktop, landscape, enlarged-text,
  focused, thinking and save-error screenshots. Browser tests cover keyboard
  theme selection, focus exit, live statuses, semantic square names and control
  reachability. Physical Android, screen-reader testing and an exhaustive
  composed-colour contrast audit remain unverified; Current stays the default.
- This record describes local verification, not publication or live-site testing.
