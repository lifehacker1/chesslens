# Light theme migration to-do

Android feedback, 6 December 2026, on the initial Jade Glass deployment
(`b7a7d8e`). Treat the play issues as release blockers for a default switch.

| Priority | To-do | Acceptance |
| --- | --- | --- |
| 1 | Board glitches during play | Board remains mounted and sized consistently through a move, promotion, engine turn and undo. Legal moves, turn state and saves are unchanged. |
| 1 | Choppy piece movement | Adjacent moves glide without blinking. Capture, castling and promotion settle on the correct square. Reduced motion snaps immediately. |
| 1 | Unwanted square numbers | Hide visual coordinates in Play; preserve accessible square names and keyboard operation. |
| 1 | Focused play mode | Show the board, turn, essential actions and a visible exit. Entering, rotating and exiting preserve the game and engine search. |
| 2 | Inconsistent colors, controls and surfaces | Share semantic styling across Review, Games, New game, Learn, Insights, Settings and More. Support Jade, Ivory, Sky and opaque surfaces independently of board/piece preferences. |
| 3 | Release checks | Verify existing behavior and accessibility in desktop/mobile browser tests. Repeat the Android check in portrait and landscape before changing the default. |

## Implemented in this increment

- Keep the Play board mounted through moves and stop shrinking it at game start. Exit Review focus before entering Play.
- Animate adjacent human and engine moves, including the rook in castling. Respect the app setting and the OS reduced-motion preference. Undo and other position jumps settle directly.
- Remove visible coordinate labels in Play, while retaining screen-reader names and keyboard access.
- Add Focused play with a sticky exit, turn status and essential actions. Play state, saves and the active engine job are not replaced by Focus.
- Apply shared theme colors across the seven destinations and turn off navigation blur in Solid surfaces mode. The preference remains device-local; board and piece preferences stay separate.
- Add Dark Glass app themes (`obsidian-jade`, `smoked-espresso`, `abyssal-sapphire`), independent low-glare dark board palettes (`obsidian-jade`, `smoked-walnut`, `abyssal-slate`), shared `TabStrip` / `DialogShell` / `StatusBanner` / `SurfacePanel` primitives (`src/uiPrimitives.tsx`), and `--ui-*` token coverage across `Games`, `Learn`, `Insights` (`EvalGraph`), `Settings`, and `Review` (`docs/ui-design/component-guide.md`).
- Whitelist `chesslens-app-appearance-v1` and dark board palettes in `src/backup.ts` with validation coverage (`src/backup.test.ts`).
- Verified locally on 6 December 2026: `npm test` (24 files / 124 tests passed), `npm run build` passed, and `npm run test:ui -- --workers=2` (84 passed, 2 existing desktop skips of mobile-only `mobile-shell.spec.ts` checks).

## Rollout

- Keep Current selectable and default. Do not clear installed-app storage to fix a style issue.
- Review docs/ui-design/behavior-contract.md and release-checklist.md before accepting the rollout.
- On Android: play several moves including a capture, enter/exit Focus, rotate the phone, toggle blur and switch themes. Check reachability, board stability, motion and session restoration after reload. Report what failed and which view was open.
