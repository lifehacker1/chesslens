# ChessLens Next Feature & UX To-Do

Prioritized plan combining user feedback, bug fixes, and improvised UX improvements.

## P0 · Bug Fixes & Immediate Polish

- [ ] **Fix `Start game` button not working in New Game (`src/PlayGame.tsx`)**
  - Reproduce in mobile & desktop (`PlayLibrary` → setup and direct New Game setup), verify `commit(newPlaySession(...))` / `savePlaySession` / button hit target & dock clearance, and add regression coverage in `e2e/play.spec.ts`.
- [ ] **Reposition Board Accuracy Badge (`src/BoardAppearance.tsx`, `src/style.css`, `src/review-workspace.css`)**
  - Move `.board-move-badge` higher toward the upper corner (`top: -6px; right: -6px;` / compact pill) so the chess piece stays clearly visible, and render the accuracy `%` **horizontally to the right** of the classification icon (`flex-direction: row`) instead of stacked below it.

## P1 · New Game Direct Setup, Opponent Engines & Time-Control Categories

- [ ] **Open Game Setup directly in New Game tab (`src/main.tsx`, `src/PlayGame.tsx`)**
  - Render `PlayGame` setup immediately when selecting the **New game** tab (with a compact **Saved / In-progress games** drawer or toggle pill to access `PlayLibrary` without blocking quick play).
- [ ] **Opponent Engine Selector (`src/engine.ts`, `src/playStorage.ts`, `src/PlayGame.tsx`)**
  - Allow choosing among all bundled/configured engines (`Stockfish 19 · Lite`, `Stockfish 19 · Full`, `Lozza 12.1 · Neural`, `Lozza 12.1 · Classical`, plus custom engines) in `newPlaySession`, `validatePlay`, and setup UI.
- [ ] **Categorized Time Controls: Bullet / Blitz / Rapid / Daily / Untimed (`src/playClock.ts`, `src/PlayGame.tsx`)**
  - Group presets cleanly with category pills (`Untimed`, `Bullet`: `1+0`, `2+1`, `Blitz`: `3+0`, `3+2`, `5+0`, `Rapid`: `10+0`, `15+10`, `30+0`, `Daily`: `1 day/move`) and preserve backward compatibility in `validatePlay`.

## P2 · Games Tab ("ChessLens" + Analysis Badges)

- [ ] **Rename `Library` tab to `ChessLens` and show all ChessLens games (`src/GamesWorkspace.tsx`, `src/SavedGames.tsx`)**
  - Display both Review-saved games and locally played ChessLens games under the **ChessLens** tab.
  - Add a clear **Analysed / Partial / Not analysed** icon + badge next to each game title, plus keep the existing **Analysed only** / **Pending** filter chip so the previous Library workflow stays one tap away.

## P3 · Practice & Learn Redesign, Timers & Content Expansion

- [ ] **Add Timer / Time-Limit Option across Practice & Learn (`src/LearningHub.tsx`, `src/MasterOpenings.tsx`)**
  - Add configurable session/move timers (e.g. `Untimed`, `1 min`, `3 min`, `5 min`, `10 min`) across **Practice**, **Opening Drills**, **Master Games**, and **Endgames**, with visible countdown & summary stats on completion.
- [ ] **Redesign Practice Page + Starter Must-Learn & Popular Skills Packs (`src/LearningHub.tsx`, `src/learning.ts`)**
  - Replace the empty/sparse default Practice screen with curated starter skill & tactical motif sets (**Forks**, **Pins & Skewers**, **Back-Rank Mates**, **Discovered Attacks**, **Removing the Defender**, **Classic Opening Traps**), paired with personal game mistakes, due streaks, and a quick-launch card.
- [ ] **Expand Master Openings (`src/openingCatalogue.ts`)**
  - Add high-frequency ECO repertoires (e.g. **French Defense C11**, **King's Indian Defense E97**, **London System D02**, **Slav Defense D15**, **Scotch Game C45**, **English Opening A20**) with plans, checkpoints, public-domain model games, and interactive drills.
- [ ] **Expand Endgames (`src/learning.ts`)**
  - Add essential practical endgames (**Lucena & Philidor Rook Endgames**, **Bishop vs Knight**, **Queen vs Pawn on 7th**, **Triangulation & Distant Opposition**, **Pawn Breakthrough**, **Wrong-Colored Rook Pawn**) with multi-move responses where helpful.

## P4 · Google Sign-In & Google Drive Backup

- [ ] **Google Sign-In + Google Drive App-Data Backup (`src/BackupSettings.tsx`, `src/backup.ts`)**
  - Add client-side **Sign in with Google** (Google Identity Services OAuth 2.0 token flow using `https://www.googleapis.com/auth/drive.appdata`) with explicit offline/local-first fallbacks, **Save backup to Google Drive**, and **Restore from Google Drive** for `chesslens-backup` v1 JSON files.
