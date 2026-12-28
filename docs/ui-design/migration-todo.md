# UI migration to-do

[Local Learn and Review audit](next-wave-review.md) covers blind decisions, practice streaks, v4 sacrifice checks, catalogue safeguards and [pending validation](next-todo.md#local-verification).

Record acceptance evidence in the [progress log](progress.md). The [master register](../MASTER-TODO.md) owns current status. Older entries here describe the specific scope at the time.

## Portrait follow-up

- [x] The [mobile-first Pages gate](https://github.com/lifehacker1/chesslens/actions/runs/51756656784) ran mobile before desktop. Physical Android remains IF03.
- [ ] Validate a dedicated Android device profile and high-DPI captures against existing dock, import and toolbar regressions before making it a mandatory gate.

- [x] [Play, Review and Learn](play-review-learn.md) adds paused recovery, Stockfish opponent targets, autoplay speed, Grand Masters naming, championship replay and a shared lesson chooser. Keep the physical phone gate open.

- [x] [Run the cross-tab portrait pass](audits/cross-tab-2026-12-24/portrait.md) at 360 × 640, 390 × 844 and 407 × 904. Check board edges as well as page width. Verify opening handoff, game recovery, Compare, list actions and return focus.
- [ ] Check the same tasks on physical Android, including system text scaling and touch targets. Complete broader release checks separately. Keep desktop and landscape outside this pass.

## Done

- [x] Add the Stitch references and opt-in light and dark themes.
- [x] Add New Game promotion on demand, optional clocks and confirmation focus recovery.
- [x] Publish Settings and Insights polish to `main` in `f8bd466`.
- [x] Confirm the Pages deployment for `f8bd466`.
- [x] Bundle the Stitch fonts and confirm both load in New Game.
- [x] Capture matched deployed and local New Game setup states at the four audit sizes.
- [x] Refine active-game player rows, clocks, move history and last-move highlights. Capture four matching before and after views.

- [x] Make Review tools open above the board and verify its actions on phone and desktop.
- [x] Put Rename and Delete icons directly beside Library review and export actions. Retain the rename dialog and deletion undo.
- [x] Give selected pieces and legal squares visible feedback. Verify tapping the edge of a legal square still plays the move without shrinking its hit target.
- [x] Replace frequent game actions with recognizable icons, accessible names, and 44px targets. Keep visible text in destructive confirmations.
- [x] Offer untimed, 1+0, 3+0, 3+2, 5+0, 10+0, 15+10, and 30+0. Verify increment, expiry, resume, and PGN metadata.
- [x] Verify the revised Review accuracy badges and Game Summary category links on desktop and mobile.
- [x] Verify the shared move classification icons on the board, in the move list, and in Insights.

## Up next

Master Openings is tracked in the [delivery roadmap](../delivery-roadmap.md#master-openings). See the [feature record](../master-openings.md) for the Learn and New Game entry points and browser checks.

- [x] Capture the Learn Home baseline and implement icon-first Learn Home using the [Learn migration plan](learn-migration-plan.md).
- [x] Apply the selected [Learn Home and Master Openings mockup](references/learn-home-and-master-openings.png) to the launcher, catalogue, study, model replay, and drill.
- [x] Migrate Move Coach, comparison, Practice, Master Games, and Endgames using the [Move Coach and Practice mockup](references/learn-move-coach-and-practice.png) and mapped Stitch exports.
- [x] Verify the Learn release on [GitHub Pages](https://github.com/lifehacker1/chesslens/actions/runs/48023803756).
- [ ] Close Learn board layout parity before adding training features. Verify one shared board/toolbar across opening study, model and drill; Middlegames; Endgames; Master Games challenge and replay; Practice and Coach; and the scorecard. Keep supported board actions in fixed slots and exercise-only actions separate. Require desktop/mobile browser checks and a short Android acceptance pass.
  - December 22: implementation approved; use the linked redesign checklist below.
- [ ] Record physical Android acceptance for the Learn migration.
- [x] Audit and repair Learn screen titles, board-first layouts, and same-session return routes. See the [Learn flow audit](learn-flow-audit.md).
- [x] Implement the durable session and library changes in the [position-practice plan](../learn-position-practice.md#implementation-to-do).



- [ ] Verify the Dec 22 New Game clock pause/resume fix on physical Android: switch tabs, background, reopen and resume a saved game. Both clocks must remain frozen while away; increments and active-play expiry must still work. See [New Game behavior](../new-game-workspace.md).
- [ ] Reproduce the reported pawn issue on physical Android. Verify legal taps for both colours, input after the engine replies, and rotation and reload behavior.
- [x] Keep the next click, tap or keyboard selection responsive after a rejected drag. Reproduced with Chromium; not yet linked to the reported physical Android issue.
- [x] Check New Game pressed, focus and disabled states in Obsidian Jade using Edge.
- [ ] Check dock safe-area clearance and touch feedback on physical Android.
- [x] Complete the Review styling audit. [22 December Review and Games audit](audits/review-games-2026-12-22/README.md) records the short-landscape repair and tested geometry. Full CI and physical Android verification are separate.
- [x] Verify desktop and mobile Chromium retain the move, alternate line, board orientation and completed analysis when switching to Frosted Ivory in Settings. Return to game restores the original move. This is browser evidence, not physical Android acceptance.
- [ ] Apply the verified styles to Games, then audit the remaining destinations. The targeted Games styling repair passed local checks in the [22 December Review and Games audit](audits/review-games-2026-12-22/README.md); follow-on destination and physical-device checks remain separate.
- [ ] Complete Android acceptance before considering a default theme change.

## Approved Learn mobile redesign (22 December 2026 IST)

Source: [ten-screen audit and latest prototype](audits/learn-mobile-2026-12-21/README.md). Keep the eight publishable originals in Git and the two account-bearing Practice originals private. Keep Game Review as the reference; don't change Review's existing move list, or the dock's appearance, destinations, or auto-hide.

- [ ] **Learn replay controls (LM-04/05):** One horizontal strip with numbered moves, fixed center marker and highlighted selection. Support swipe, tap, Previous/Next and keyboard. No duplicate count, vertical list or layout selector. Reuse Review action styling and haptics (existing preference, supported devices, once per deliberate move). Put **Open in Game Review** inside the shared menu only when sourced; preserve exact position, supported first/last, flip, key positions and play actions. Never reveal answers in blind drills.
- [ ] **Small-screen board clearance (LM-03/06):** Compact heading and pre-board actions; ensure all content can scroll above the existing dock. Test Opening Study, Model and Drill, Middlegames, Endgames, Master Games, Practice, Coach and Scorecard. Leave dock code/settings alone.
- [ ] **Learn text and list layouts (LM-01/02/09):** Stack title and supporting text; use consistent catalogue/Practice rows and action hierarchy; isolate delete controls and keep long names and enlarged text readable.
- [ ] **Scorecard (LM-07/08):** Compact stage and instructions, make practice the suggested primary action, keep the optional second check explicit, and preserve saved attempts, deadlines and hidden answers.
- [x] **Max board view** — [Board tools](../../src/LearnBoardActions.tsx) and [opening replay coverage](../../e2e/learn-board-controls.spec.ts) verify entry, exit and position. Other routes remain in LE12.
- [x] **Rounded Classic** — [Optional design](../../src/pieces.ts) and [preference validation](../../src/backup.test.ts) are present. Physical theme acceptance remains IF03.
- [ ] **Regression gate:** Check small portrait, landscape, enlarged text, keyboard/touch, exact-ply Review handoff and no answer leakage. Keep physical Android sign-off separate from Chromium and do not claim deployment until checked.
- [x] **Earlier checklist reconciliation** — [Audit and evidence](../PROJECT-STATUS.md) map source rows, shipped functionality, phone checks and remaining work.

## Earlier Android feedback

Android feedback, 6 December 2026, on the initial Jade Glass deployment
(`b7a7d8e`). Treat the play issues as release blockers for a default switch.

| Priority | To-do | Acceptance |
| --- | --- | --- |
| 1 | Board glitches during play | Board remains mounted and sized consistently through a move, promotion, engine turn and undo. Legal moves, turn state and saves are unchanged. |
| 1 | Choppy piece movement | Adjacent moves glide without blinking. Capture, castling and promotion settle on the correct square. Reduced motion snaps immediately. |
| 1 | Board coordinates | Hide visual labels in Focused Play. Keep edge-only file and rank labels in regular Play, with accessible square names and keyboard operation in both modes. |
| 1 | Focused play mode | Show the board, turn, essential actions and a visible exit. Entering, rotating and exiting preserve the game and engine search. |
| 2 | Inconsistent colors, controls and surfaces | Share semantic styling across Review, Games, New game, Learn, Insights, Settings and More. Support Jade, Ivory, Sky and opaque surfaces independently of board/piece preferences. |
| 3 | Release checks | Verify existing behavior and accessibility in desktop/mobile browser tests. Repeat the Android check in portrait and landscape before changing the default. |

## Implemented in this increment

- Keep the Play board mounted through moves and stop shrinking it at game start. Exit Review focus before entering Play.
- Animate adjacent human and engine moves, including the rook in castling. Respect the app setting and the OS reduced-motion preference. Undo and other position jumps settle directly.
- Use edge-only coordinate labels in regular Play, with the correct order for either orientation. Hide visual labels in Focused Play while preserving screen-reader names and keyboard access.
- Add Focused play with a sticky exit, turn status and essential actions. Play state, saves and the active engine job are not replaced by Focus.
- Apply shared theme colors across the seven destinations and turn off navigation blur in Solid surfaces mode. Appearance is stored locally and included in JSON backups; board and piece preferences stay separate.
- Add Dark Glass app themes (`obsidian-jade`, `smoked-espresso`, `abyssal-sapphire`), independent low-glare dark board palettes (`obsidian-jade`, `smoked-walnut`, `abyssal-slate`), shared `TabStrip` / `DialogShell` / `StatusBanner` / `SurfacePanel` primitives (`src/uiPrimitives.tsx`), and `--ui-*` token coverage across `Games`, `Learn`, `Insights` (`EvalGraph`), `Settings`, and `Review` (`docs/ui-design/component-guide.md`).
- Whitelist `chesslens-app-appearance-v1` and dark board palettes in `src/backup.ts` with validation coverage (`src/backup.test.ts`).
- Verified locally on 6 December 2026: `npm test` (24 files / 124 tests passed), `npm run build` passed, and `npm run test:ui -- --workers=2` (84 passed, 2 existing desktop skips of mobile-only `mobile-shell.spec.ts` checks).

## Rollout

- Current remains selectable. The shipped fallback is Obsidian Jade for new profiles, invalid preferences and settings reset; existing valid choices take precedence. This describes the release, not approval of the default or physical Android sign-off.
- Do not change the default again before physical Android acceptance. Do not clear installed-app storage to fix a style issue.
- Review docs/ui-design/behavior-contract.md and release-checklist.md before accepting the rollout.
- On Android: play several moves including a capture, enter/exit Focus, rotate the phone, toggle blur and switch themes. Check reachability, board stability, motion and session restoration after reload. Report what failed and which view was open.

## December navigation revision

Baseline `3b50b0b`. The phone walkthrough used the Opera Game at move one, saved it to Library, opened Chess.com, started an untimed game and visited Learn. Matched captures are under `audits/navigation/`.

| Entry | Destination and return state |
| --- | --- |
| Review toolbar | Game Insights returns to the mounted review. Category and timeline selections explicitly navigate to a main-line ply. |
| Review move | Explain move and Compare share the selected move. Retry opens a hidden-solution puzzle in Practice. |
| More | My Patterns owns saved-game history. Appearance stays in Settings. |
| Games | Library owns import, search, collections and saved-game management. Chess.com owns account fetch and matching results. |
| New game | Play Library opens setup or resumes a saved session. Position practice keeps its source return handler. |
| Learn | Practice, Openings, Master Games and Endgames open from home. Nested activities return to their parent. |

The Review detail screens leave the board mounted and pause replay. A game-summary count narrows the move list to that colour and grade. A timeline jump clears that filter and the critical-only preference so the chosen move is visible. More → My Patterns opens the existing saved-game analysis and exports.

Play retains its existing session IDs, autosaves and clock calculations. Side and strength share the segmented control used elsewhere. The time control picker includes every existing preset. Settings owns appearance during setup, and the active-game menu keeps appearance reachable during an engine turn or save conflict.

The screen captures use Chromium CSS viewports of 407 × 904, 360 × 640, 844 × 390 and 1280 × 800. Search for the same viewport and screen name in [before](audits/navigation/before/) and [after](audits/navigation/after/). The 407 × 904 set also covers the filter sheet and move explanation.

| Motorola Edge 50 preview | Before | After |
| --- | --- | --- |
| Review | [Board and toolbar](audits/navigation/before/407x904-review.png) | [Board and toolbar](audits/navigation/after/407x904-review.png) |
| Game Insights | [Combined Insights](audits/navigation/before/407x904-insights.png) | [Current game](audits/navigation/after/407x904-insights.png) |
| Explain move | [Move Coach](audits/navigation/before/407x904-explain.png) | [Review explanation](audits/navigation/after/407x904-explain.png) |
| Games | [Library](audits/navigation/before/407x904-library.png) | [Library](audits/navigation/after/407x904-library.png) |
| Filters | [Inline filters](audits/navigation/before/407x904-filters.png) | [Filter sheet](audits/navigation/after/407x904-filters.png) |
| New Game | [Setup](audits/navigation/before/407x904-setup.png) · [In play](audits/navigation/before/407x904-play.png) | [Setup](audits/navigation/after/407x904-setup.png) · [In play](audits/navigation/after/407x904-play.png) |
| Learn | [Home](audits/navigation/before/407x904-learn.png) | [Home](audits/navigation/after/407x904-learn.png) |

### Verification and remaining work

- The production build succeeded. All 133 unit tests passed, including the real Stockfish WASM integration.
- The mobile and desktop UI migration suite passed 94 checks with two existing skips. The focused mobile run passed 19 of 20 initially. The opening-drill recovery check exposed a timing gap between autosave and the navigation lock. Updating the lock before paint fixed the issue, and the recovery check passed on the rebuilt app.
- All 35 before-and-after pairs have matching screen names and pixel dimensions. The four viewports above were browser previews. Physical Android acceptance and the full release browser suite remain outstanding.

## Unified Games library

Games separates ChessLens play sessions, Chess.com games and PGN imports into their own tabs. Chess.com includes recent games and locally saved downloads. Lists show 30 games per page, with an Analysed badge for completed reviews and a review-status selector in Filters. New Game opens setup or returns to active play. Starting a game creates its first row. Moves, renames and completion retain the play-session ID. Select a row's Details to inspect players, engine strength, clocks' time control, play dates and termination, or to export, rename or delete.

The existing play store owns boards, clocks, practice origins and revisions. The review store owns analysis and review progress. A local PGN identity tag distinguishes separate new games with identical moves. Untagged legacy saves retain their existing PGNs and link to matching reviews. Games with missing dates or unknown results show that information explicitly. Date played sorts by recorded play time, independently of review activity.

The filter sheet combines source, play status, type, result, date, time control, review status and saved collections. Searches and filters survive review or resume. The phone walkthrough starts from the [previous Games screen](audits/navigation/after/407x904-library.png) and [former Play Library](audits/navigation/after/407x904-play-library.png).

The timed-game walkthrough verified that the same row resumed with its board and clocks, then opened Review after resignation. An untagged legacy save recovered its untimed board and moves. The opening-drill check recovered the practice session after reload and returned to the original lesson position.

| Browser viewport | ChessLens | Filters |
| --- | --- | --- |
| 407 × 904 | [Game list](audits/unified-games/library-407x904.png) | [Filter sheet](audits/unified-games/filters-407x904.png) |
| 360 × 640 | [Game list](audits/unified-games/library-360x640.png) | [Filter sheet](audits/unified-games/filters-360x640.png) |
| 844 × 390 | [Game list](audits/unified-games/library-844x390.png) | [Filter sheet](audits/unified-games/filters-844x390.png) |
| 1280 × 800 | [Game list](audits/unified-games/library-1280x800.png) | [Filter sheet](audits/unified-games/filters-1280x800.png) |

The follow-up review confirmed the ChessLens and Chess.com destinations and removed stale Library wording from play, Learn and backup screens. Backup restore retains the game filters and study timer preference. The [feature checklist](next-todo.md#implementation-and-verification) records the build, browser and unit test results. Device coverage used Chromium viewport emulation. Physical Android and live Google account verification remain open.
### Learn and Games review handoff

The Master Games replay baseline at `09ea668` had navigation buttons and a Stockfish handoff. The replay now has the shared icon controls, board flip, a move picker, and Open in Review. Opening lessons and game-derived drills open their original score at the selected position. Games can review the played moves of an active session from its card while retaining Resume.

Captured the same Fischer–Spassky replay at 390 × 844 and 1280 × 900 before and after the change. Local captures are in `test-results/learn-review-audit/`. The focused UI checks covered theme reflow, the mobile dock, Review handoff, and session recovery. Physical-device verification remains open.

## Focused Play and touch input

- At baseline `fcfb00b`, Focused Play showed all 16 visual coordinate labels. Matched Chromium captures at 407 × 904 and 844 × 390 show that hiding them leaves the board dimensions unchanged (353 and 248 CSS pixels, respectively). Exiting Focused Play restores the edge labels; the board and accessible square names remain intact.
- [Pages release 48985817304](https://github.com/lifehacker1/chesslens/actions/runs/48985817304) published `2e80885` after 143 unit and 253 browser checks (3 existing skips). The live mobile browser check verified the focused board in portrait and landscape, a touch move and state preservation on exit.
- Browser coverage now uses touch gestures for mobile rejected drags and checks cancellation, release outside the board, slight tap drift and the first tap after the engine replies. Existing mouse and keyboard checks remain. These checks do not reproduce or close the intermittent physical Android report.

### Current players replay labels

Baseline `c4a5fcd`: eight pairs in the bundled catalogue share player names, event, date and result but have different scoresheets. Add the broadcast's numbered game, round and speed when present in its source link, in both the picker and replay. Keep IDs, scores, results, on-demand loading and exact-ply Review handoff unchanged. Verify a cross-format pair and a same-format pair; do not infer labels from unrecognized source slugs.

Confirmed the identical Hong–Assaubayeva labels on live mobile Chromium before the change. The updated replay distinguishes Game 3 · Blitz and Game 5 · Rapid, and the Vaishali–Lagno picker distinguishes Quarterfinals Games 1 and 3. The 10 desktop/mobile Master Games browser checks and 143 unit tests passed locally. These are browser results, not physical Android acceptance.

### Learn move-strip enlarged text (UI-01)

[Matched mobile evidence and regression](audits/learn-move-strip-text/README.md) covers overlapping move labels at 200% text without changing the dock, the shared board, or the centered move navigation. LE12 and IF04 remain partial until broader parity and physical-device acceptance.

### Shared board-tools keyboard focus (UI-02)

[Matched mobile focus evidence and regression](audits/board-tools-focus/README.md) restores the menu trigger after same-board actions, preserves destination focus during Max board and exact-ply Review handoff, and leaves pointer dismissal and dock behavior unchanged. LE12/IF04 remain partial.

### Shared board menu reflow (UI-04)

[Matched short-landscape evidence and regression](audits/board-menu-reflow/README.md) keep the open menu reachable after rotation and page scrolling, without changing the dock or selected position. Internal menu scrolling does not reposition it. Physical Android acceptance remains separate.
