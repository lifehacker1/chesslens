# ChessLens Next Feature & UX To-Do

Prioritized plan combining user feedback, bug fixes, and improvised UX improvements.

## New Game, Review and Learn

[Implementation plan, verification and portrait evidence](play-review-learn.md) · [Original request](<to do .txt>)

- [x] Pause automatically recovered games until explicit resume or a legal move. Settle an expired clock before play.
- [x] Offer an optional native Stockfish Elo target and retain it on resume. Keep existing difficulty presets and engines.
- [x] Refine Brilliant, Great, Miss and Blunder decisions. Share classification context with the player dashboard.
- [x] Persist replay speed, pause in the background and restart from the end. The final autoplay note was incomplete.
- [x] Rename the archive to Grand Masters. Offer three championship games and a separate full replay. Keep progress isolated and answers hidden during retries.
- [x] Replace the Endgames dropdown with a lesson list and offer follow-up activities.
- [ ] Verify touch and PWA recovery on a physical Android phone. Benchmark Elo targets and scoring thresholds against a labelled sample before making calibration claims.

## P0 · Bug Fixes & Immediate Polish

- [x] **Fix `Start game` button not working in New Game (`src/PlayGame.tsx`)**
  - Reproduce in mobile & desktop (Games → ChessLens → New game and direct New Game setup), verify `commit(newPlaySession(...))` / `savePlaySession` / button hit target & dock clearance, and add regression coverage in `e2e/play.spec.ts`.
- [x] **Reposition Board Accuracy Badge (`src/BoardAppearance.tsx`, `src/style.css`, `src/review-workspace.css`)**
  - Move `.board-move-badge` higher toward the upper corner (`top: -6px; right: -6px;` / compact pill) so the chess piece stays clearly visible, and render the accuracy `%` **horizontally to the right** of the classification icon (`flex-direction: row`) instead of stacked below it.

## P1 · New Game Direct Setup, Opponent Engines & Time-Control Categories

- [x] **Open Game Setup directly in New Game tab (`src/main.tsx`, `src/PlayGame.tsx`)**
  - Render `PlayGame` setup immediately when selecting the **New game** tab when there is no active session. The **Saved games** action opens Games → ChessLens.
- [x] **Opponent Engine Selector (`src/engine.ts`, `src/playStorage.ts`, `src/PlayGame.tsx`)**
  - Allow choosing among all bundled/configured engines (`Stockfish 19 · Lite`, `Stockfish 19 · Full`, `Lozza 12.1 · Neural`, `Lozza 12.1 · Classical`, plus custom engines) in `newPlaySession`, `validatePlay`, and setup UI.
- [x] **Categorized Time Controls: Bullet / Blitz / Rapid / Daily / Untimed (`src/playClock.ts`, `src/PlayGame.tsx`)**
  - Group presets cleanly with category pills (`Untimed`, `Bullet`: `1+0`, `2+1`, `Blitz`: `3+0`, `3+2`, `5+0`, `Rapid`: `10+0`, `15+10`, `30+0`, `Daily`: `1 day/move`) and preserve backward compatibility in `validatePlay`.
- [x] **Consolidate the play toolbar and replay controls**
  - Keep the move arrows, icon-only Undo and Hint, and the three-dot Game actions menu above the move list. Show First and Back to live while replaying earlier positions. Saved games and Focused play are in the menu. Practice an opening is on setup, and Appearance is in Settings.
- [x] **Return to setup after Play later or Resign**
  - Play later keeps the session resumable in Games. Resign saves the result. Both actions return to setup.
- [x] **Show two count-up clocks in untimed games**
  - Persist elapsed time by side and advance only the clock of the side to move. Legacy saves resume from their saved position without reconstructing past turn durations.

## P2 · Games Tab ("ChessLens" + Analysis Badges)

- [x] **Separate Games by source**
  - ChessLens lists games played in the app. Chess.com contains Recent games and Saved & downloads. PGN imports have their own tab.
- [x] **Paginate Games and simplify review status**
  - Show 30 matching games per page with Previous and Next controls. Show an **Analysed** badge for completed reviews. In Filters, **Pending** includes games with partial or absent analysis.

## P3 · Practice & Learn Redesign, Timers & Content Expansion

- [x] **Add Timer / Time-Limit Option across Practice & Learn (`src/LearningHub.tsx`, `src/MasterOpenings.tsx`)**
  - The shared exercise timer offers `Untimed`, `1 min`, `3 min`, `5 min`, and `10 min` in Practice, starter skills, Opening Drills, Master Games challenges, and Endgames. It shows the countdown during an exercise and elapsed time and moves tried on completion or expiry.
- [x] **Redesign Practice Page + Starter Must-Learn & Popular Skills Packs (`src/LearningHub.tsx`, `src/learning.ts`)**
  - Practice includes six starter exercises (**Forks**, **Pins & Skewers**, **Back-Rank Mates**, **Discovered Attacks**, **Removing the Defender**, **Classic Opening Traps**), personal drills, due dates and a quick launch.
- [x] **Expand Master Openings (`src/openingCatalogue.ts`)**
  - Added **French Defense C11**, **King's Indian Defense E97**, **London System D02**, **Slav Defense D15**, **Scotch Game C45**, and **English Opening A20** with plans, checkpoints, attributed historical game scores, and interactive drills. See the [opening data sources](../master-openings.md).
- [x] **Expand Endgames (`src/learning.ts`)**
  - Add essential practical endgames (**Lucena & Philidor Rook Endgames**, **Bishop vs Knight**, **Queen vs Pawn on 7th**, **Triangulation & Distant Opposition**, **Pawn Breakthrough**, **Wrong-Colored Rook Pawn**) with multi-move responses where helpful.
- [x] **Add a Master Games archive**
  - Browse six world champion profiles and three championship matches. Search Games, Players, or Championships, then study key positions and replay a full game. The [feature brief and historical sources](../master-games-archive.md) document the starter collection.
- [x] **Make Review available from Learn and Games**
  - Open recorded games in Review from the selected move in Learn, or review the moves already played in an active game. Use shared study board controls for move jumps and flipping. The [UI behavior contract](behavior-contract.md#reviewing-a-game-from-another-screen) applies to future screens.
- [x] **Add a static Current players catalogue**
  - Bundle 20 grandmaster profiles and 100 games. Fetch game scores by event when a player opens one, and reuse the Learn replay and Review controls. See the [catalogue data and refresh process](../master-games-archive.md#current-players).

## P4 · Google Sign-In & Google Drive Backup

- [x] **Google Sign-In + Google Drive App-Data Backup (`src/BackupSettings.tsx`, `src/backup.ts`)**
  - Add client-side **Sign in with Google** (Google Identity Services OAuth 2.0 token flow using `https://www.googleapis.com/auth/drive.appdata`) with explicit offline/local-first fallbacks, **Save backup to Google Drive**, and **Restore from Google Drive** for `chesslens-backup` v1 JSON files.

## Implementation and verification

- Saved games from New Game opens Games → ChessLens. The Games lists keep existing saves and show each record under its source.
- The local production build and 142 unit tests passed. The focused desktop and mobile browser runs covered Games source separation, pagination, analysis filters, archive downloads, and both untimed clocks across turns and reload. The Games and clock changes are local.
- The Start game regression checks the centre hit target, starts games from both routes, selects Lozza Classical, and confirms that two distinct sessions reach Games. Both desktop and mobile passed. The reported unresponsive tap did not reproduce on the revised setup.
- Clocks support nine timed presets and untimed play. Daily gives each side a fresh day for its next move. The shared practice timer covers personal puzzles, skill packs, opening drills, master challenges and endgame exercises.
- Six starter packs have White and Black exercises. All six new ECO lessons use recorded game scores with source links and checked legal moves. The endgame classroom now has sixteen lessons, including multi-move triangulation and pawn breakthrough.
- The production build and 142 unit tests passed. Ten desktop/mobile browser checks covered starting games, clocks, legacy saves, timed skills, and Drive backup and restore preview. [Responsive Games captures](audits/unified-games/)
- The Drive integration check used simulated Google Identity and Drive responses. Live account verification needs a public OAuth web client registered for the deployment origin. The setup instructions are in the [README](../../README.md#google-drive-backup).
- The broader UI run passed 126 checks. Three mobile-only cases skipped on desktop. The remaining desktop check tried to hit-test an auto-hidden dock. After updating the test to reveal it by scrolling up, the check passed on both desktop and mobile. The mobile study and game-management run passed 12 of 13 initially. The opening-recovery test now waits for the engine reply to be saved before navigating and passed on rerun.

## Pending

- [x] [Audit all destinations and compare nine phone captures](audits/cross-tab-2026-12-24/README.md). [Portrait implementation and control map](audits/cross-tab-2026-12-24/portrait.md).
- [x] NG2, NG3, IN1, RV1, RV2 — fit both clocks, separate setup actions, show gaps in the timeline, collapse engine details and standardize Review tools on phones.
- [x] GA1, GA2 — display one source strip, [bookmark filter and saved icons](audits/cross-tab-2026-12-24/bookmarks/README.md), search, filter, list and game menus. Keep download recovery, PGN, selection and filtered analysis.
- [x] CO1, LE1–LE5 — keep Compare and opening boards stable, compact Endgames, distinguish Championship training, simplify Master Games and Practice, align the first check label.
- [x] Use one Championship training title for Learn home and the lesson at every width. Keep the original activity ID and saved progress.
- [x] MO1, ST1 — restore More focus, link empty Patterns to Games, offer settings jumps and preserve all theme options.
- [ ] Verify high-volume saved games, long names and populated Practice queues with large system text. Consider live summaries for Settings after testing the section picker.
- [ ] NG1 is landscape-only and outside the portrait pass. Desktop remains deferred.
- [ ] Reproduce the reported clock starting on app open with a new profile and a resumed game. Agree first-move timing before changing clock behaviour.
- [ ] Calibrate engine strength levels on a controlled game set before displaying rating estimates.
- [ ] Check Brilliant, Miss and Blunder disagreements against annotated positions. Record engine parameters and classification criteria separately.

- [ ] Push the local Games and New Game changes, then verify the full browser suite and GitHub Pages deployment for that commit.
- [ ] Test on a physical Android phone, including Learn flows, pawn taps for both colours, the engine reply, clock and board recovery after rotation or reload, dock safe-area clearance, and touch feedback.
- [ ] Finish the remaining Review and Games styling checks and verify updated screens against the [migration checklist](migration-todo.md).
- [ ] Show the practice streak in the Practice UI. The scheduling logic already stores it, and the list currently shows attempts and due dates.
- [ ] Verify Google Drive backup and restore with a real Google account on the deployment origin using a registered OAuth web client.
