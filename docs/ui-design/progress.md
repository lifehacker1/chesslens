# UI migration progress

[Local Learn and Review audit](next-wave-review.md) covers blind decisions, practice streaks, v4 sacrifice checks, catalogue safeguards and [pending validation](next-todo.md#local-verification).

## Learn classroom navigation

[Portrait comparison and checks](audits/learn-lists/README.md). The three lists replace the previous lesson picker. Four championship games are available with 16 decisions. The earlier release notes below describe the previous flow.

## Play, Review and Learn

[Changes, training data, test results and screenshots](play-review-learn.md). Recovered sessions now open paused. New Game supports optional Stockfish Elo targets. Review has speed control and updated special labels. Championship training offers three historical games, thirteen positions, a horizontal decision strip and full game replay. Endgames and championship training share a lesson picker.

## Games bookmarks and deployment review

[Before and after screenshots, control map and failure history](audits/cross-tab-2026-12-24/bookmarks/README.md). Reproduced duplicate Chess.com rows after Save and an ignored live-play spacing rule. The saved filter now uses one bookmark button. The active list owns search, filtering, pagination and export. The saved icon and analysis badge have separate meanings.

## Phone portrait implementation

[Control map, screenshots, validation and remaining checks](audits/cross-tab-2026-12-24/portrait.md). Layout changes apply at up to 600 CSS px in portrait. The original audit below records the pre-change baseline. No changes to engine search, saved-game formats, difficulty or clock rules.

## 24 December 2026 · Cross-tab baseline

[Audit at 25ab857](audits/cross-tab-2026-12-24/README.md) covers nine supplied images and 115 local Edge observations. The [Games layout proposal](audits/cross-tab-2026-12-24/plan.md) passed local prototype interaction checks at 320, 360 and 390 CSS px. No product code changed. Production release checks and physical Android acceptance remain separate.

## Review alternate-move compact layout

At the 407 × 904 Motorola Edge 50 emulated viewport, the variation summary now fits beside a labelled return icon. The line counter stays on the compare control. Only the selected line expands its moves. Classification icons replace repeated grade labels in the move chips, and accuracy is displayed below the board while the destination square keeps its grade icon. Line depth and evaluation perspective remain available in Line details.

The production build and 10 desktop and mobile Review regression checks passed. The device-size capture confirmed a single Return to game action and no horizontal overflow.

## Position practice, durable return routes, and Learn flow polish (8 December 2026)

- Added durable `sessionType` (`"new-game" | "position-practice"`), typed `practiceSource` (`review`, `opening`, `coach`, `puzzle`, `master-game`, `endgame`), legacy record fallback, and validated `priorMoves` repetition continuity to `src/playStorage.ts` and `src/backup.ts` while retaining practice starting positions in `playPgn` (`[Event "ChessLens position practice"]`).
- Wired all Learn and Review handoffs (Opening study, model replay, drill completion and legal deviation, Move Coach and Compare variations, Practice active drills, Master Games turning points and full-game replay, Endgames, and Review mainline/variation) with human-readable source labels, preferred learner side, `All play games` type filters (`All`, `New games`, `Position practice`), and reload-safe **`Back to lesson`** / **`Back to review`** restoration (including opening drill deviations awaiting retry and missing-source fallbacks).
- Carried `sessionType` provenance into `ReviewSession` (`src/reviewStorage.ts`) so finished position-practice games remain reviewable and exportable while `Insights` (`openingResults` and `WeaknessDashboard`) excludes them from personal opening results and full-game trends by default (with an opt-in `Include position practice` toggle).
- Fixed Learn UI bugs and improvised Learn flows: replaced cluttered 64-square `a8..h1` text and dark-on-dark coordinate contrast on `StudyBoard` with clean edge-only `rank-coordinate` / `file-coordinate` labels, pointer drag-and-drop, and on-demand promotion across all interactive Learn boards; fixed mojibake (`?` → `→` / `·`) in `DeepReview.tsx` and `LibraryInsights.tsx`; added a board-first `Coached move board` + move/critical stepper to Move Coach; added smart `Recommended next step` cards and `4 classics` detail to Learn Home; unified `MasterGameReplay` transport controls; and added opening checkpoint chips and drill/endgame progress meters.
- Verified sequentially: `npm test -- --maxWorkers=2` (25 files / 133 unit tests passed), `npm run build` passed, and 96 desktop and mobile Playwright checks (`learning`, `master-openings`, `roadmap`, `backup`, `app-theme`, `play`, `ui-migration`) passed with zero failures. Physical Android and GitHub Pages checks remain open.

## Learn workspace migration

The selected Learn Home and Master Openings PNG is the primary reference. Learn Home now includes both the four icon shortcuts and compact activity rows, a live thumbnail and checkpoint for the current opening, and a direct Master Games entry. Openings uses a compact catalogue, a board-first lesson, inline replay controls, and expandable plans. A drill displays a legal deviation on the board with its move squares and still transfers that exact position into play.

Move Coach leads with the move picker, classification, and a short observation. Evidence and Opening Explorer expand on demand. Compare uses a single switchable board on narrow screens and two boards on desktop, with one replay cursor. Practice starts with the due count and launch actions. Puzzle and endgame layouts put the board, turn, hints, and feedback together. Existing warmup, verification, replay, and completion flows remain available.

Edge captures in `test-results/learn-migration/` cover the home, resume, catalogue, study, model, drill, coach, comparison, practice, Master Games, and endgame views at 360 × 640, 390 × 844, 844 × 390, and 1440 × 900. No horizontal page overflow was observed. These are local captures. Physical Android and Pages acceptance, as well as [durable position-practice sessions](../learn-position-practice.md#implementation-to-do), remain open.

The production build, 132 unit tests, and 50 focused desktop and emulated-mobile Playwright checks passed. The browser suite covered Learn, Master Openings, themes, backups, and roadmap workflows.

## Learn Home pilot

The Learn entry in baseline `b934c02` immediately showed the Move Coach selector, explanation, and analysis state under a text-only tab row. Opening Learn now shows four icon shortcuts with short labels. Below them, Continue appears for an active opening lesson and the due-drill link appears when there are due positions. Existing activity views retain their section navigation and add Back to Learn. The Review action **Learn from this position** still opens Coach directly.

Matched Edge captures use Obsidian Jade, the default board and pieces, the sample game in a fresh page, and reduced motion. The four sizes are 360 × 640, 390 × 844, 844 × 390, and 1440 × 900. Before and after files are in the ignored `test-results/learn-home/` directory. Baselines for the remaining Learn activities are still part of their own migration passes.

The production build, 132 unit tests, and 42 focused desktop and emulated mobile browser checks passed. The four shortcuts were 63 px tall at each capture size, with no horizontal page overflow. Physical Android and Pages verification remain open.

## Latest recorded checkpoint

- `a5dd2a2` added the Stitch handoff and six Obsidian Jade screen references. Use the [Stitch handoff](stitch/README.md) for the reference renders and design nodes. The additional HTML export is design evidence.
- `f8bd466` published the Settings and Insights polish and the additional Stitch export on `main`. Its [Pages run](https://github.com/lifehacker1/chesslens/actions/runs/47815420999) completed successfully.
- New Game includes Untimed and five-minute play, saved clocks, promotion on demand, and confirmation focus recovery. The [New Game controls audit](new-game-controls.md) records behavior and evidence.
- The production preview built successfully. Local checks passed 124 unit tests, 88 focused UI tests with two existing desktop skips, and two separate sync-settings tests. Those checks used the working tree that became `f8bd466`. The earlier 190-pass full browser run predates the latest Stitch changes.

## Next passes

| Order | Work | Acceptance |
| --- | --- | --- |
| 1 | Check the Pages run and test New Game on physical Android in portrait and landscape. | Play a legal pawn move as each side, verify input unlocks after Stockfish replies, and check reload, timer, promotion, focus and save recovery. Record device, browser, build and results. |
| 2 | Close the New Game visual gaps against the Obsidian Jade reference. | Verify font files actually load, compare typography, control states, corners, shadows and dock clearance at the four audit sizes, and capture matched screenshots with computed styles. |
| 3 | Use the verified patterns in Review, followed by Games and the remaining screens. | Preserve the selected move, alternate lines, analysis and saved game during theme changes. Record each screen's findings and pass its browser checks before moving on. |

Current remains the default pending the physical Android check. The earlier pawn failure has not reproduced in the automated desktop and mobile browser tests.

## Record each change

Add a dated entry here with scope, commit, expected and observed behavior, evidence links, commands, results and remaining gaps. Keep screen-specific screenshots and reproductions in the relevant audit folder, and link them from the entry. Record local tests and deployment verification separately.

## Active game visual pass

Baseline uses the local production preview of `f8bd466` plus the pending bundled fonts. Edge captured a timed Obsidian Jade game after White's e4 and a real engine reply at the four audit sizes. Files are under `test-results/active-game/before/`.

| Observation | Planned adjustment |
| --- | --- |
| The active workspace still says “Play a new game” and pushes the setup-style heading above a second action row. | Use a short title for play and finished states to leave more space for the board. |
| The active player is indicated through the clock in timed play. Untimed player surfaces look alike. | Add an accent edge and a turn marker to the active player row for either mode. Keep the explicit turn status. |
| The history reads as a line of ungrouped notation and both last-move squares get the same emphasis. | Group SAN by full move and give the source square a subtler outline than the destination. Preserve board colours and keyboard names. |

The updated view uses “In play” and “Game finished” headings, a turn marker on the player row, aligned clock pills, numbered move chips, and differentiated last-move outlines. The same four timed Obsidian Jade views were captured under `test-results/active-game/after/`. Run `node scripts/capture-active-game.cjs <output-directory>` against the production preview to repeat the comparison. The 390px heading actions still wrap onto a second row and remain reachable by scrolling.

The production build and focused UI suite passed 88 browser checks with two existing skips. Four follow-up clock and save/resume checks passed after adjusting whitespace between move chips. Physical Android remains open.

## Review, Library and play controls follow-up

**Implementation brief.** Keep Review tools above overlapping board elements and reachable by pointer and keyboard. Show Rename and Delete on each Library card beside Open and Export. Keep recoverable deletion and the rename dialog. Highlight selected pieces and legal destinations without changing square geometry. Prefer recognizable icons with accessible labels for frequent compact actions, and keep confirmation text visible. Offer common no-increment and increment clocks, preserve existing saved games, and verify legal moves, clock expiry and PGN metadata.

The touch audit found that StudyBoard placed Review's `.legal` marker class on entire buttons. Its absolute positioning and percentage height could shrink or relocate a legal destination. The board now has a separate target class for the indicator. The regression checks the square's bounds before and after selection and attempts the move near the destination's edge. The Review change raises the enclosing panel while the tools are open, so its children can stack above adjacent content.

The local production build passed, with 125 unit tests and 68 focused desktop/mobile browser tests. An Edge hit test confirmed the overlaid Review menu receives pointer events over the board at 390 × 844. At 1440 × 900 it opened alongside the board, and the same menu action opened New Game. Physical Android acceptance is still pending.

## Review badges and Game Summary links

- Review combines the grade symbol and percentage into a compact high-contrast badge on the destination square. Move list grade icons use a 26px outlined marker.
- Game Summary labels the White and Black columns. Clicking a nonzero count opens Review on the first matching move and filters the move list by side and grade. Show all moves clears the filter. Zero counts stay plain text.
- The production build and 16 focused desktop/mobile browser checks passed. Coverage includes the category link, board badge, move list reset, review state on navigation, and alternative-line badges.
- Replaced the glyph text with nine shared classification icons. Review board badges, the move list, Game Summary and the advantage timeline use the same symbols. The production preview build and 12 desktop/mobile browser tests passed, including a check that all nine summary icons are distinct.

## New Game font and layout check

- Measured the deployed baseline and revised local production preview using Edge at 360 × 640, 390 × 844, 844 × 390 and 1440 × 900. The capture script saved 20 setup screenshots per build under `test-results/new-game-font-audit/`, covering Current, the three light themes and Obsidian Jade.
- The baseline had no registered DM Sans or Space Grotesk font face. The local build bundles the Latin variable fonts and their licenses. Both faces loaded in all four Obsidian Jade setup sizes. The 20 revised setup fixtures showed no horizontal overflow.
- The small and standard Obsidian Jade phone captures retained the 24px dock radius. The landscape start action ended around y=356 in the 390px viewport. On the 360px-wide setup the board continues below the fold, where the dock remains fixed.
- A separate 390 × 844 Obsidian Jade check captured a 3px focus outline, an inset shadow during press, and disabled Undo at game start. The production build and focused UI run passed 88 tests with two existing skips.
- Physical Android acceptance remains open. The workstation had no accessible Android debugging tools or connected device. The remaining on-device check covers legal pawn taps for both sides, the engine reply, rotation, reload, and safe-area clearance.
