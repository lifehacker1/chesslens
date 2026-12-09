# ChessLens Next Feature & UX To-Do

Prioritized plan combining user feedback, bug fixes, and improvised UX improvements.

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

## P2 · Games Tab ("ChessLens" + Analysis Badges)

- [x] **Rename `Library` tab to `ChessLens` and show all ChessLens games (`src/GamesWorkspace.tsx`, `src/SavedGames.tsx`)**
  - Display both Review-saved games and locally played ChessLens games under the **ChessLens** tab.
  - Add a clear **Analysed / Partial / Not analysed** icon + badge next to each game title, plus keep the existing **Analysed only** / **Pending** filter chip so the previous Library workflow stays one tap away.

## P3 · Practice & Learn Redesign, Timers & Content Expansion

- [x] **Add Timer / Time-Limit Option across Practice & Learn (`src/LearningHub.tsx`, `src/MasterOpenings.tsx`)**
  - Add configurable session/move timers (e.g. `Untimed`, `1 min`, `3 min`, `5 min`, `10 min`) across **Practice**, **Opening Drills**, **Master Games**, and **Endgames**, with visible countdown & summary stats on completion.
- [x] **Redesign Practice Page + Starter Must-Learn & Popular Skills Packs (`src/LearningHub.tsx`, `src/learning.ts`)**
  - Replace the empty/sparse default Practice screen with curated starter skill & tactical motif sets (**Forks**, **Pins & Skewers**, **Back-Rank Mates**, **Discovered Attacks**, **Removing the Defender**, **Classic Opening Traps**), paired with personal game mistakes, due streaks, and a quick-launch card.
- [x] **Expand Master Openings (`src/openingCatalogue.ts`)**
  - Add high-frequency ECO repertoires (e.g. **French Defense C11**, **King's Indian Defense E97**, **London System D02**, **Slav Defense D15**, **Scotch Game C45**, **English Opening A20**) with plans, checkpoints, public-domain model games, and interactive drills.
- [x] **Expand Endgames (`src/learning.ts`)**
  - Add essential practical endgames (**Lucena & Philidor Rook Endgames**, **Bishop vs Knight**, **Queen vs Pawn on 7th**, **Triangulation & Distant Opposition**, **Pawn Breakthrough**, **Wrong-Colored Rook Pawn**) with multi-move responses where helpful.

## P4 · Google Sign-In & Google Drive Backup

- [x] **Google Sign-In + Google Drive App-Data Backup (`src/BackupSettings.tsx`, `src/backup.ts`)**
  - Add client-side **Sign in with Google** (Google Identity Services OAuth 2.0 token flow using `https://www.googleapis.com/auth/drive.appdata`) with explicit offline/local-first fallbacks, **Save backup to Google Drive**, and **Restore from Google Drive** for `chesslens-backup` v1 JSON files.

## Implementation and verification

- Games has two destinations, **ChessLens** and **Chess.com**. The existing stored section key continues to work for returning players. Saved games in setup opens the ChessLens list. Both the dock and the list provide a route to setup.
- The Start game regression checks the centre hit target, starts games from both routes, selects Lozza Classical, and confirms that two distinct sessions reach Games. Both desktop and mobile passed. The reported unresponsive tap did not reproduce on the revised setup.
- Clocks support nine timed presets and untimed play. Daily gives each side a fresh day for its next move. The shared practice timer covers personal puzzles, skill packs, opening drills, master challenges and endgame exercises.
- Six starter packs have White and Black exercises. All six new ECO lessons use recorded game scores with source links and checked legal moves. The endgame classroom now has sixteen lessons, including multi-move triangulation and pawn breakthrough.
- The production build and 142 unit tests passed. Ten desktop/mobile browser checks covered starting games, clocks, legacy saves, timed skills, and Drive backup and restore preview. [Responsive Games captures](audits/unified-games/)
- The Drive integration check used simulated Google Identity and Drive responses. Live account verification needs a public OAuth web client registered for the deployment origin. The setup instructions are in the [README](../../README.md#google-drive-backup).
- The broader UI run passed 126 checks. Three mobile-only cases skipped on desktop. The remaining desktop check tried to hit-test an auto-hidden dock. After updating the test to reveal it by scrolling up, the check passed on both desktop and mobile. The mobile study and game-management run passed 12 of 13 initially. The opening-recovery test now waits for the engine reply to be saved before navigating and passed on rerun.
