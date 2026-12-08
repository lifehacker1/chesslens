# UI migration to-do

Update this checklist as work progresses. Add reproductions, commit links, screenshots and test results to the [progress log](progress.md). Check off an item when its acceptance checks pass.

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
- [ ] Record physical Android acceptance for the Learn migration.
- [x] Audit and repair Learn screen titles, board-first layouts, and same-session return routes. See the [Learn flow audit](learn-flow-audit.md).
- [x] Implement the durable session and library changes in the [position-practice plan](../learn-position-practice.md#implementation-to-do).



- [ ] Reproduce the reported pawn issue on physical Android. Verify legal taps for both colours, input after the engine replies, and rotation and reload behavior.
- [x] Keep the next click, tap or keyboard selection responsive after a rejected drag. Reproduced with Chromium; not yet linked to the reported physical Android issue.
- [x] Check New Game pressed, focus and disabled states in Obsidian Jade using Edge.
- [ ] Check dock safe-area clearance and touch feedback on physical Android.
- [ ] Apply the verified styles to Review. Verify the selected move, alternate line, and saved analysis survive theme changes.
- [ ] Apply the verified styles to Games, then audit the remaining destinations.
- [ ] Complete Android acceptance before considering a default theme change.

## Earlier Android feedback

Android feedback, 6 December 2026, on the initial Jade Glass deployment
(`b7a7d8e`). Treat the play issues as release blockers for a default switch.

| Priority | To-do | Acceptance |
| --- | --- | --- |
| 1 | Board glitches during play | Board remains mounted and sized consistently through a move, promotion, engine turn and undo. Legal moves, turn state and saves are unchanged. |
| 1 | Choppy piece movement | Adjacent moves glide without blinking. Capture, castling and promotion settle on the correct square. Reduced motion snaps immediately. |
| 1 | Board coordinates | Verify edge-only file and rank labels in both orientations, including on a small phone. Preserve accessible square names and keyboard operation. |
| 1 | Focused play mode | Show the board, turn, essential actions and a visible exit. Entering, rotating and exiting preserve the game and engine search. |
| 2 | Inconsistent colors, controls and surfaces | Share semantic styling across Review, Games, New game, Learn, Insights, Settings and More. Support Jade, Ivory, Sky and opaque surfaces independently of board/piece preferences. |
| 3 | Release checks | Verify existing behavior and accessibility in desktop/mobile browser tests. Repeat the Android check in portrait and landscape before changing the default. |

## Implemented in this increment

- Keep the Play board mounted through moves and stop shrinking it at game start. Exit Review focus before entering Play.
- Animate adjacent human and engine moves, including the rook in castling. Respect the app setting and the OS reduced-motion preference. Undo and other position jumps settle directly.
- Use edge-only coordinate labels in Play, with the correct order for either orientation. Preserve screen-reader names and keyboard access.
- Add Focused play with a sticky exit, turn status and essential actions. Play state, saves and the active engine job are not replaced by Focus.
- Apply shared theme colors across the seven destinations and turn off navigation blur in Solid surfaces mode. The preference remains device-local; board and piece preferences stay separate.
- Add Dark Glass app themes (`obsidian-jade`, `smoked-espresso`, `abyssal-sapphire`), independent low-glare dark board palettes (`obsidian-jade`, `smoked-walnut`, `abyssal-slate`), shared `TabStrip` / `DialogShell` / `StatusBanner` / `SurfacePanel` primitives (`src/uiPrimitives.tsx`), and `--ui-*` token coverage across `Games`, `Learn`, `Insights` (`EvalGraph`), `Settings`, and `Review` (`docs/ui-design/component-guide.md`).
- Whitelist `chesslens-app-appearance-v1` and dark board palettes in `src/backup.ts` with validation coverage (`src/backup.test.ts`).
- Verified locally on 6 December 2026: `npm test` (24 files / 124 tests passed), `npm run build` passed, and `npm run test:ui -- --workers=2` (84 passed, 2 existing desktop skips of mobile-only `mobile-shell.spec.ts` checks).

## Rollout

- Keep Current selectable and default. Do not clear installed-app storage to fix a style issue.
- Review docs/ui-design/behavior-contract.md and release-checklist.md before accepting the rollout.
- On Android: play several moves including a capture, enter/exit Focus, rotate the phone, toggle blur and switch themes. Check reachability, board stability, motion and session restoration after reload. Report what failed and which view was open.
