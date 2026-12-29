# ChessLens Next Feature & UX To-Do

Use the [master register](../MASTER-TODO.md) for priority and status. This page retains UI requirements, milestone evidence and remaining acceptance details. The [calendar issue](../KNOWN-ISSUES.md) is GA06.

## Games · GL-03 portrait calendar

- [x] [Design and prototype](games-calendar.md) Recent → calendar icon beside Saved → years → 12 months → day.
- [x] Integrate portrait navigation, cache-aware year summaries, calendar filtering and Review return. See [screens and evidence](audits/games-calendar/README.md).
- [x] [Cancellation, cross-account isolation and offline partial-history resume](calendar-interruption-recovery.md): focused mobile-first and desktop regression passes on verified GA06 and `691f9c5`. Offline timezone reload UTC → Asia/Kolkata → UTC also passed on both projects without extra requests. No runtime change.
- [x] [Exact Review return](calendar-review-return.md): verified synthetic day + search/speed/result + page 2 retained and restored selected row location, with Back focus and narrow portrait/landscape geometry. [Hosted and public verification](calendar-review-return.md#hosted-and-public-verification) passed.
- [ ] Verify physical Android and remaining review-status or other filter combinations, particularly when the reviewed game ceases to match.
- [x] [Persist generated activity, generate/resume all history and reuse saved archive sources](calendar-persistence.md): [Pages run 51776503899](https://github.com/lifehacker1/chesslens/actions/runs/51776503899) passed 275 unit / 181 mobile-first / 178 desktop (3 skips); exact published app and unchanged master-game data verified. Physical Android remains separate.
- [x] [Refresh latest discovers a new archive month](calendar-rollover.md): synthetic January boundary, failure and offline retention verified; 281 distinct unit, 21 mobile-first and 21 desktop local checks passed; hosted 281 unit, 185 mobile-first and 182 desktop checks passed, public verified. GA06 remains separately tracked below.
- [x] [Distinguish fetched sources from undated games](calendar-undated-coverage.md): 283 distinct unit, 22 mobile-first and 22 desktop local checks passed; hosted 283 unit, 187 mobile-first and 184 desktop checks passed, public verified. Retain unknown daily counts and only retry missing or invalid sources.

Prioritized plan combining user feedback, bug fixes, and improvised UX improvements.

## Shared list numbering · portrait

- [x] Document the [numbered list design and acceptance criteria](numbered-lists.md) using Endgames as the badge reference.
- [x] Introduce one shared number badge. Preserve completion marks and continue numbering across pagination and date groups.
- [x] Apply to Games and Learn including Practice, Openings and Grandmaster Games.
- [ ] Audit the remaining content lists and verify portrait layouts. See the linked rollout checklist.

## Mobile performance follow-up

- [ ] Profile the main bundle and patterns worker on a cold phone load. Measure startup and interaction latency before splitting routes or deferring worker dependencies. Recheck offline launch and first-use latency after changes.

## Learn P1 · Practice and drills

- [x] Document [Learn interaction rules](design-system.md#learn-interaction-rules) before changing the controls.
- [x] Move Starter skills and Advanced tactics to dedicated lists, retain category filters and remove solution spoilers.
- [x] Use direct side and timer buttons on drills, saved puzzles, skills, tactics and master challenges.
- [x] Verify Back, saved progress, touch targets and board geometry with portrait captures and automated tests.

See [portrait verification and follow-up](audits/cross-tab-2026-12-24/portrait.md). Device acceptance remains open below.

## New Game, Review and Learn

[Implementation plan, verification and portrait evidence](play-review-learn.md) · [Original request](<to do .txt>)

- [x] Pause automatically recovered games until explicit resume or a legal move. Settle an expired clock before play.
- [x] Offer an optional native Stockfish Elo target and retain it on resume. Keep existing difficulty presets and engines.
- [x] Refine Brilliant, Great, Miss and Blunder decisions. Share classification context with the player dashboard.
- [x] Persist replay speed, pause in the background and restart from the end. The final autoplay note was incomplete.
- [x] Rename the archive to Grand Masters. Offer three championship games and a separate full replay. Keep progress isolated and answers hidden during retries.
- [x] Open Middlegames, Endgames and Championship training on [browsable lists](audits/learn-lists/README.md). Use one plain title and a Back arrow on the board. Keep the classroom timer choices visible as buttons.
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

- [x] **GM07 Grand Masters filters** — [Direct result choices and year/month picker](audits/master-filters-2026-12-29/README.md), preserving search, download scope and exact Review return in mobile-first and desktop tests.

- [x] **Add Timer / Time-Limit Option across Practice & Learn (`src/LearningHub.tsx`, `src/MasterOpenings.tsx`)**
  - The shared exercise timer offers `Untimed`, `1 min`, `3 min`, `5 min`, and `10 min` in Practice, starter skills, Opening Drills, Master Games challenges, and Endgames. It shows the countdown during an exercise and elapsed time and moves tried on completion or expiry.
- [x] **Redesign Practice Page + Starter Must-Learn & Popular Skills Packs (`src/LearningHub.tsx`, `src/learning.ts`)**
  - Practice includes six starter exercises (**Forks**, **Pins & Skewers**, **Back-Rank Mates**, **Discovered Attacks**, **Removing the Defender**, **Classic Opening Traps**), personal drills, due dates and a quick launch.
- [x] **Opening catalogue expansion** — 26 validated entries under LE04. Exact requested variants are tracked separately under LE06.
  - Added **French Defense C11**, **King's Indian Defense E97**, **London System D02**, **Slav Defense D15**, **Scotch Game C45**, and **English Opening A20** with plans, checkpoints, attributed historical game scores, and interactive drills. See the [opening data sources](../master-openings.md).
- [x] **Endgame catalogue expansion** — 30 exercises under LE05. Technique depth and equivalent defences remain under LE06.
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
- [x] Use Championship training for Learn home and the game list. Title each board with the selected game. Keep the original activity ID and saved progress.
- [x] MO1, ST1 — restore More focus, link empty Patterns to Games, offer settings jumps and preserve all theme options.
- [ ] Verify high-volume saved games, long names and populated Practice queues with large system text. Consider live summaries for Settings after testing the section picker.
- [ ] NG1 is landscape-only and outside the portrait pass. Desktop remains deferred.
- [ ] Reproduce the reported clock starting on app open with a new profile and a resumed game. Agree first-move timing before changing clock behaviour.
- [ ] Calibrate engine strength levels on a controlled game set before displaying rating estimates.
- [ ] Check Brilliant, Miss and Blunder disagreements against annotated positions. Record engine parameters and classification criteria separately.

- [x] Games and New Game landed on main. The [post-calendar repair](https://github.com/lifehacker1/chesslens/actions/runs/51756656784) passed both browser projects and Pages. Track subsequent deployments separately.
- [ ] Test on a physical Android phone, including Learn flows, pawn taps for both colours, the engine reply, clock and board recovery after rotation or reload, dock safe-area clearance, and touch feedback.
- [ ] Finish the remaining Review and Games styling checks and verify updated screens against the [migration checklist](migration-todo.md).
- [x] Show the stored practice streak alongside attempts and due dates.
- [ ] Verify Google Drive backup and restore with a real Google account on the deployment origin using a registered OAuth web client.

## Local verification

See [review findings, screenshots and test results](next-wave-review.md). The following items describe the target scope. An open item may already have a working implementation with pending validation.

- [x] Add 90-second and three-minute blind attempts, check alternatives with Stockfish Lite and exercise timeout and cancellation in the browser.
- [x] Require tactical evidence for declined offers in v4 and add a negative regression.
- [x] Verify pinned ingestion on a fixture and check the existing 100-game catalogue.
- [ ] Add position-specific explanations for tempting wrong moves and verify the resistance and motifs of each tactical line.
- [ ] Record engine evidence for all four historical Brilliant examples and check coverage against the exact ECO and endgame lists below. Verify claimed equivalences with tablebases where applicable.
- [ ] Validate a large pinned import in staging, review attribution and test cold loading and memory use on Android before publication.

## P5 · Learn IA Split: Dedicated Middlegames Classroom vs. Championship Training

- [x] **Separate `Middlegames` and `Championship training` into two distinct Learn Home pillars (`src/LearningHub.tsx`, `src/ChampionshipTraining.tsx`)**
  - Preserve existing `chesslens-championship-pack-v1` and `chesslens-training-*` storage keys and deep-link restoration while introducing a standalone **Middlegames** classroom alongside `Openings` and `Endgames`.
- [x] **Build the Dedicated Middlegames Classroom (12 multi-move lessons across 3 strategic modules)**
  - _Pawn Structures & Breaks:_ Isolated Queen's Pawn (IQP), Minority Attack (Carlsbad), Hanging Pawns, Closed Centre & Flank Storms (French/KID).
  - _Piece Activity & Weak Squares:_ Outposts & Good Knight vs. Bad Bishop, The Bishop Pair, Open Files / Rook Lifts / 7th-Rank Invasion, Improving the Worst-Placed Piece.
  - _Attack, Prophylaxis & Transition:_ Opposite-Side Castling & Hook Pawns, Central King Punishment, Prophylaxis ("Stop the opponent's plan first"), Simplifying into a Won Endgame.
- [ ] **Refine Championship Training as Full-Game Tournament Decision Simulation**
  - Frame clearly why `Opening → Middlegame → Endgame` checkpoints appear together (one connected classical game under contender conditions).
  - Support blind/no-hint candidate commitment with decision clocks (`90s` / `3m`), _"Find the opponent's threat"_ and _"Why the tempting move fails"_ prompts, Stockfish-verified equivalent move acceptance (`<= 0.02` expected-point loss), `15+10` sparring handoff, and Training Scorecard readiness checks.

## P6 · Advanced Tactics, "Find the Brilliant Move (`!!`)" & Review `v4` Brilliancy

- [ ] **LE09 · Partial** — Advanced Tactics and 12 challenges exist. Verify the following depth, difficulty and defence requirements for each line.
  - Multi-ply (3–7 ply) calculation lines against forced toughest resistance, tiered by `Club`, `Master`, and `GM Brilliance` with optional calculation timers (`3 min`, `5 min`, `Untimed`).
  - _Brilliancy Pack:_ Accepted & declined sacrifices (Greek Gift `Bxh7+`, `Nxf7`/`Bxf7+` king extractions, exchange sacrifices `Rxc3!`), cross-board _en prise_ offers, clearance, deflection, and decoy combinations.
  - _GM Calculation Motifs Pack:_ `Zwischenzug` (in-between moves), Quiet Killer Moves (non-check, non-capture dual threats), Interference / X-Ray / Windmill, and Defensive Brilliance ("only-move" saves under attack).
  - Include 3-step progressive hints (_Theme → Candidate piece/threat → Refutation/line_) and refutation feedback for tempting wrong tries.
- [ ] **RV04 · Partial** — Expected-score v4 is implemented in [review.ts](../../src/review.ts). Complete the labelled validation below before changing thresholds.
  - Detect **declined sacrifices** (offered non-pawn piece legally capturable for `>= 2` pawns net investment even when opponent's best PV declines capture to avoid mate or collapse).
  - Detect **cross-board offers** (leaving an already-attacked own non-pawn piece _en prise_ while playing a top counter-blow elsewhere).
  - Inspect 3–4 PV plies for delayed recovery while excluding routine equal trades and already-overwhelming (`> 0.88` expected points) positions; validate against a canonical GM brilliancy regression suite (`Opera 16.Qb8+!!`, `Byrne–Fischer 17...Be6!!`, `Kasparov–Topalov 24.Rxd4!!`, `Aronian–Anand 16...Nde5!!`).

## P7 · Openings (24+), Endgames (30+), More GMs & Safe 1,000s-of-Games Pipeline

- [x] **Catalogue count only · Expand Master Openings from 11 to 26 with White/Black Repertoire Filters (`src/openingCatalogue.ts`, `src/MasterOpenings.tsx`)**
  - Filter by _For White (`1.e4`, `1.d4`, Flank)_ and _For Black (vs `1.e4`, vs `1.d4`)_ and link each opening to its resulting Middlegame structure lesson.
  - Add Ruy López Closed (`C84`), Evans Gambit / Two Knights (`C51`/`C57`), Petrov (`C42`), Vienna / King's Gambit (`C25`/`C30`), Sicilian Najdorf (`B90`) & Dragon (`B70`), French Winawer/Advance (`C18`/`C02`), Caro-Kann Advance (`B12`), Scandinavian (`B01`), Pirc (`B07`), QGD Orthodox/Tartakower (`D53`/`D58`), Nimzo-Indian (`E20`), Grünfeld (`D85`), Queen's Indian (`E15`), Benko/Benoni (`A57`), Catalan (`E04`), and Réti (`A09`).
- [x] **Catalogue count only · Expand Endgame Classroom from 16 to 30 Categorized Practical Lessons (`src/learning.ts`)**
  - Group by _King & Pawn_, _Rook Endgames_, and _Minor Pieces & Queen_, emphasizing multi-move conversion and active defence (Square of the Pawn, Key Squares, Outside Passer Decoy, Mutual Zugzwang/Trebuchet, Full Lucena Bridge, Full Philidor Defence, Vancura Defence, Short- vs Long-Side Rook Defence, Checking Distance, Opposite-Colored Bishops Fortress vs Two Weaknesses, Same-Colored Bishops, Good Knight vs Bad Bishop, Dominating a Rim Knight, Queen vs 7th-Rank Rook/Bishop Pawn Stalemate Traps).
- [ ] **Expand Historical World Champions & Landmark Matches (`src/masterArchive.ts`, `src/masterGames.ts`, `src/championshipGames.json`)**
  - Profile Morphy, Steinitz, Alekhine, Smyslov, Petrosian, Karpov, Kasparov, Kramnik, Carlsen, Ding Liren, Gukesh D, Judit Polgár, Hou Yifan, and Ju Wenjun, plus landmark matches (1927, 1953 Zürich, 1985, 2000, 2013, 2024).
- [x] Ship versioned master-game ingestion, partitioned delivery and civil year/month groups. Expanded v4 covers [10,142 unique games and 399 GM identities](../grandmasters-coverage-v4.md). Preserve distinct encounters with the same moves.
- [ ] Replace master date and result dropdowns with portrait year → month rows and direct result buttons. Preserve search, player, saved edition, page, scroll and exact Review position. Show collected and curated counts separately.
- [ ] Follow the [profile and training checklist](../grandmasters-implementation-todo.md) for sourced titles, achievements, evidence-linked strengths and weaknesses and the first 50 approved games per profile.

## Engine calibration and GM style research

- [ ] **EN04 · Beginner release** — [V2 passed the independent candidate gate](../beginner-calibration-v2.md). Real novice testing and session safeguards remain. No rating claim.
  - Refine Casual/Club MultiPV candidate weighting below Stockfish's `1320` `UCI_Elo` floor by phase and tactical complexity so lower bots make natural human inaccuracies rather than alternating GM moves with sudden blunders.
- [ ] **Grandmaster Style Sparring Personas (`src/styleSparring.ts` — Anand, Tal, Carlsen, Capablanca)** — Catalogue volume reached. Begin with Anand offline. Keep named releases gated on player-specific evidence.
  - Revisit with 1,000+ unforced positions per GM using: (1) authentic recorded GM opening book by colour, (2) bounded MultiPV style-affinity reranking guarded by mate/loss caps, and (3) transparent _"Style-Inspired Sparring"_ lab framing gated on held-out paired match-rate lift and mobile latency.
