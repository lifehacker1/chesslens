# ChessLens master backlog

[Health and counts](PROJECT-STATUS.md) · [Delivery sequence](ROADMAP.md) · [Reproductions](KNOWN-ISSUES.md) · [History](CHANGELOG.md)

This is the authoritative task register. Each ID is one independently tracked outcome. Earlier CL, GL, GM and BOT identifiers are source references. In particular GM01 here covers the cumulative collection, including the old GM-01 and GM-02. Never add the old checkboxes to these counts. Completed requires working code and evidence for the stated scope. A linked test on an open item is the suite to extend. Deployment is recorded separately.

**Status key** — Completed means verified for stated scope. Partial has working pieces and outstanding acceptance. In progress requires a named current work item and active work. Pending is planned. Blocked needs a stated prerequisite. Proposed awaits selection. Deferred is intentionally held. Obsolete remains for traceability.

P0 covers outages and data loss, P1 usability and reliability, P2 migration and performance, P3 learning and assessment, P4 master data and bots, P5 later work. S is one localized change, M spans a flow, L spans components or datasets and XL requires multiple milestones. A dash means no predecessor. Run the linked checks and add assertions for each acceptance condition before closing a row.

## Review

| ID | Status | Priority · Size | Needs | Outcome and acceptance | Component · Test · Record |
|---|---|---|---|---|---|
| RV01 | Completed | P1 · M | - | **Board, transport and autoplay** — Flip, stop on background and restore speed without moving the cursor. | [ReplayNavigation.tsx](../src/ReplayNavigation.tsx) · [browser](../e2e/replay-scroll.spec.ts) · [notes](ui-design/play-review-learn.md) |
| RV02 | Completed | P1 · L | - | **Compare and exact-ply navigation** — Walk legal engine and played lines independently, restore origin. | [MoveDetails.tsx](../src/MoveDetails.tsx) · [browser](../e2e/variation-navigation.spec.ts) · [notes](learning-architecture.md) |
| RV03 | Completed | P3 · M | - | **Expected-score v4 and move icons** — Classify fixtures including declined-offer negative and distinguish misses. | [review.ts](../src/review.ts) · [unit](../src/review.test.ts) · [notes](ui-design/next-wave-review.md) |
| RV04 | Partial | P3 · L | RV03 | **Audit label disagreements** — Publish reproducible positive and negative cases for all four named games with engine, depth and alternatives. | [review.ts](../src/review.ts) · [unit](../src/review.test.ts) · [notes](ui-design/next-todo.md) |
| RV05 | Completed | P1 · M | - | **Game Insights and timeline** — Pending differs from equality, summary opens the right side and move. | [EvalGraph.tsx](../src/EvalGraph.tsx) · [browser](../e2e/improved-review.spec.ts) · [notes](ui-design/audits/cross-tab-2026-12-24/portrait.md) |
| RV06 | Proposed | P3 · S | RV04 | **Show why a verdict changed** — Explain changed depth or policy on reanalysis, keep original visible. | [reviewProfile.ts](../src/reviewProfile.ts) · [browser](../e2e/review-profile.spec.ts) · [notes](review-scoring-v2.md) |

## Games

| ID | Status | Priority · Size | Needs | Outcome and acceptance | Component · Test · Record |
|---|---|---|---|---|---|
| GA01 | Completed | P1 · L | - | **Source-separated library** — Keep ChessLens, Chess.com and PGN apart, restore drafts, paginate and export only selected rows. | [GamesWorkspace.tsx](../src/GamesWorkspace.tsx) · [browser](../e2e/games-tab-session.spec.ts) · [notes](games-library-release.md) |
| GA02 | Completed | P1 · M | GA01 | **Restore Saved collection on portrait re-entry** — Reload into Recent then reopen Saved with the original collection and analysis filter. | [GamesWorkspace.tsx](../src/GamesWorkspace.tsx) · [browser](../e2e/library-progress.spec.ts) · [notes](games-recent-library.md) |
| GA03 | Completed | P1 · L | GA01 | **Archive operations and autosave** — Resume rate-limited downloads, deduplicate and retain analysed games. | [archiveLibrary.ts](../src/archiveLibrary.ts) · [browser](../e2e/archive-library.spec.ts) · [notes](games-library-release.md) |
| GA04 | Completed | P1 · L | GA01 | **GL-01–03 calendar and date scopes** — Browse year and 12 months, filter a day, export exact games and return from Review. | [ArchiveCalendar.tsx](../src/ArchiveCalendar.tsx) · [browser](../e2e/recent-games.spec.ts) · [notes](ui-design/games-calendar.md) |
| GA05 | Completed | P1 · L | GA04 | **Persist activity and generate history** — Resume missing sources after reload and reuse downloads without counting twice. | [calendarActivityStore.ts](../src/calendarActivityStore.ts) · [browser](../e2e/recent-games.spec.ts) · [notes](ui-design/calendar-persistence.md) |
| GA06 | Completed | P1 · M | GA05 | **Separate fetched months from known dates** — One dated plus one undated game gives one fetched month, one unplaced game and no ineffective retry. Local 283 units, 22 mobile-first / 22 desktop checks passed; included in [Pages 51830314985](https://github.com/lifehacker1/chesslens/actions/runs/51830314985); [hosted and public verified](ui-design/calendar-undated-coverage.md#hosted-and-public-verification). | [ArchiveCalendar.tsx](../src/ArchiveCalendar.tsx) · [unit](../src/calendarActivity.test.ts) · [evidence](ui-design/calendar-undated-coverage.md) |
| GA07 | Partial | P2 · M | GA05 | **Exercise recovery across calendar views** — Cancel mid-year, change accounts and zones, reopen offline, restore focus, scroll, filters and page. [Refresh latest rollover](ui-design/calendar-rollover.md): synthetic new month discovery and offline retention verified; [hosted and public verified](ui-design/calendar-rollover.md#hosted-and-public-verification). [Cancellation/account isolation and offline timezone reload](ui-design/calendar-interruption-recovery.md): both synthetic regressions passed [hosted and public verification](ui-design/calendar-interruption-recovery.md#hosted-and-public-verification). [Review return](ui-design/calendar-review-return.md): reproduced a 167px jump, restored exact row position with day, search, speed, result and page 2 retained; [hosted and public verified](ui-design/calendar-review-return.md#hosted-and-public-verification). Remaining physical Android and combinations where review-status filtering removes the reviewed row. | [useChesscomDateBrowse.ts](../src/useChesscomDateBrowse.ts) · [browser](../e2e/recent-games.spec.ts) · [notes](ui-design/calendar-persistence.md) |
| GA08 | Partial | P2 · M | GA01 | **Consistent numbering and long lists** — Keep absolute order through 30→31 and 9999→10000 with large text, long titles and completed rows. | [ListNumber.tsx](../src/ListNumber.tsx) · [browser](../e2e/skill-packs.spec.ts) · [notes](ui-design/numbered-lists.md) |
| GA09 | Obsolete | P2 · S | GA04 | **Retire the portrait month dropdown task** — Keep the calendar as the single portrait route, retain desktop picker. | [GamesWorkspace.tsx](../src/GamesWorkspace.tsx) · [browser](../e2e/recent-games.spec.ts) · [notes](ui-design/games-calendar.md) |
| GA10 | Proposed | P2 · M | GA05 | **Account-level calendar cleanup** — Preview per-account bytes and clear activity without deleting PGNs or reviews. | [calendarActivityStore.ts](../src/calendarActivityStore.ts) · [unit](../src/calendarActivity.test.ts) · [notes](ui-design/calendar-persistence.md) |
| GA11 | Partial | P2 · XL | GA01, ST02 | **Personal library capacity** — Benchmark current storage and delivery with larger raw and analysed histories; introduce indexed/lazy pages, separate analysis, quota-aware resumable downloads and incremental backups. Target 10,000 games per user after mobile acceptance; no count guarantee before measured gates. | [reviewStorage.ts](../src/reviewStorage.ts) · [benchmark](../benchmarks/library-capacity.mjs) · [plan](personal-library-capacity.md) · [legacy parity](architecture/legacy-library-parity.md) · [shadow experiment](architecture/library-shadow-index.md) · [compatibility baseline](architecture/review-db-compatibility.md) · [same-DB prototype](architecture/library-index-prototype.md) |

## New Game

| ID | Status | Priority · Size | Needs | Outcome and acceptance | Component · Test · Record |
|---|---|---|---|---|---|
| NG01 | Completed | P1 · L | - | **Direct setup and legal play** — Start both colours, allow pawn moves after reply and show four promotion choices only when legal. | [PlayGame.tsx](../src/PlayGame.tsx) · [browser](../e2e/play.spec.ts) · [notes](new-game-workspace.md) |
| NG02 | Completed | P1 · L | NG01 | **Timers, pause and resume** — Keep both count-up clocks, switch on legal moves, freeze inactive sessions, preserve recovery. | [playClock.ts](../src/playClock.ts) · [unit](../src/playStorage.test.ts) · [notes](ui-design/play-review-learn.md) |
| NG03 | Completed | P1 · M | NG01 | **Game actions and replay** — Return to live, keep Hint and Undo reachable, Play later and Resign return to setup. | [PlayGame.tsx](../src/PlayGame.tsx) · [browser](../e2e/new-game-audit.spec.ts) · [notes](ui-design/new-game-controls.md) |
| NG04 | Pending | P1 · M | NG02 | **Investigate first-open clock report** — Record new and resumed starts, first move, background and reload on Android before changing policy. | [PlayGame.tsx](../src/PlayGame.tsx) · [browser](../e2e/play.spec.ts) · [notes](ui-design/next-todo.md) |
| NG05 | Proposed | P2 · S | NG02 | **Show clock state by the board** — Paused, awaiting resume and live have distinct accessible labels with no extra toolbar. | [PlayGame.tsx](../src/PlayGame.tsx) · [browser](../e2e/play.spec.ts) · [notes](new-game-workspace.md) |

## Learn

| ID | Status | Priority · Size | Needs | Outcome and acceptance | Component · Test · Record |
|---|---|---|---|---|---|
| LE01 | Completed | P1 · L | - | **Learn navigation and source recovery** — Home has one route per activity, Back recovers list and separate position-practice session. | [LearningHub.tsx](../src/LearningHub.tsx) · [browser](../e2e/master-openings.spec.ts) · [notes](learn-position-practice.md) |
| LE02 | Completed | P1 · M | LE01 | **Shared study controls** — Keep strip, timer, flip, Max board exit and exact-ply Review on tested boards. | [LearnBoardActions.tsx](../src/LearnBoardActions.tsx) · [browser](../e2e/learn-board-controls.spec.ts) · [notes](ui-design/audits/learn-lists/README.md) |
| LE03 | Completed | P3 · L | LE01 | **Starter skills and practice** — Start drills without a library, preserve solved state and streak, hide solutions until requested. | [StarterSkills.tsx](../src/StarterSkills.tsx) · [browser](../e2e/skill-packs.spec.ts) · [notes](learning-release.md) |
| LE04 | Completed | P3 · L | LE01 | **38 opening lines and model games** — Validate legal lines, attributed models, both colours and Stockfish handoff. | [openingCatalogue.ts](../src/openingCatalogue.ts) · [unit](../src/masterOpenings.test.ts) · [notes](master-openings.md) |
| LE05 | Completed | P3 · M | LE01 | **30 endgame lessons** — Verify legal sequences and objectives, including promotion and rook techniques. | [learning.ts](../src/learning.ts) · [unit](../src/learning.test.ts) · [notes](ui-design/next-wave-review.md) |
| LE06 | Partial | P3 · L | LE04, LE05 | **Check exact repertoire and endgame scope** — All twelve documented missing ECO codes now have exact licensed source models (LE18); [LE21](endgame-correctness-v1.md) repairs 30-lesson root/line correctness, including full Lucena conversion; genuine triangulation, eight-piece resistance and broader alternatives remain. | [openingCatalogue.ts](../src/openingCatalogue.ts) · [unit](../src/masterOpenings.test.ts) · [notes](ui-design/next-todo.md) |
| LE07 | Completed | P3 · M | LE01 | **Dedicated Middlegames classroom** — Keep strategic lessons independent of Championship and preserve progress. | [MiddlegameClassroom.tsx](../src/MiddlegameClassroom.tsx) · [unit](../src/middlegameLessons.test.ts) · [notes](championship-training-plan.md) |
| LE08 | Partial | P3 · L | LE07 | **Complete connected championship practice** — Blitz 3+2, Rapid 15+10, Rapid 30+0 and Classical 60+30 sparring from exact championship checkpoints; full-game start and return (LE14), connected timed rehearsal (LE19), with broader tournament progression and transfer measurement remaining. | [ChampionshipTraining.tsx](../src/ChampionshipTraining.tsx) · [browser](../e2e/championship-training.spec.ts) · [notes](championship-training-plan.md) · [format sparring](championship-format-sparring.md) |
| LE09 | Partial | P3 · M | LE03 | **Improve advanced tactics** — Verified mate/stalemate alternatives, corrected windmill and material, with specific legal defensive feedback for tempting lines, plus two verified underpromotion motifs (LE17); wider advanced curriculum and additional alternative coverage remain. | [AdvancedTactics.tsx](../src/AdvancedTactics.tsx) · [unit](../src/advancedTactics.test.ts) · [verification](advanced-tactics-verification.md) · [notes](ui-design/next-wave-review.md) |
| LE10 | Completed | P3 · M | LE03 | **Evidence-linked coaching** — Open Anand defence and passed-pawn, Carlsen rook and Tal lines at recorded positions with legal replies. | [masterArchive.ts](../src/masterArchive.ts) · [browser](../e2e/master-archive.spec.ts) · [notes](anand-passed-pawn-coaching-2026.md) |
| LE11 | Partial | P3 · L | LE10 | **Connect coach modules by level** — Anand path includes eleven connected opening, defence, calculation and passed-pawn decisions; LE20 connects four curriculum stages to existing assessments, with verified mastery thresholds, broader unseen samples and format-specific training remaining. | [TrainingScorecard.tsx](../src/TrainingScorecard.tsx) · [browser](../e2e/training-scorecard.spec.ts) · [path](anand-coaching-path.md) · [notes](check-evasion-scorecard-v1.md) · [delayed transfer](check-evasion-retention-v1.md) · [timed conversion pilot](timed-rook-conversion-v1.md) · [timed defence pilot](timed-rook-defence-v1.md) |
| LE12 | Partial | P2 · M | LE02 | **Finish board parity** — Cover every lesson, challenge and comparison state with shared spacing, tool visibility and exact focus restoration. | [LearnLessonFrame.tsx](../src/LearnLessonFrame.tsx) · [browser](../e2e/portrait-layout.spec.ts) · [notes](ui-design/migration-todo.md) |
| LE13 | Partial | P2 · XL | LE01, GM02, IF12 | **Usage-aware Learn caching** — Lazy-load independent Learn sections, cache verified metadata/pages and recently opened positions under bounded RAM/storage budgets, retain offline pins and exact lesson/board state; validate 1,000-entry study tabs without loading full scores. | [Expanded metadata cache slice](architecture/learn-metadata-cache.md) · [requirements PERF-03/04](personal-library-capacity.md#functional-and-non-functional-requirements-register-ga11) |
| LE14 | Completed | P3 · M | LE01, NG01, NG02 | **Full-game championship sparring** — Start a separate playable game at move one using the selected clock and return to the original checkpoint; preserve saved game identity and no false solve credit. | [ChampionshipTraining.tsx](../src/ChampionshipTraining.tsx) · [browser](../e2e/championship-training.spec.ts) · [notes](championship-format-sparring.md) |
| LE15 | Completed | P3 · M | LE11, MP03 | **Cross-track assessment overview** — On-demand evidence snapshot and next check; valid complete first-move pairs, delayed and conversion outcomes stay separate, no aggregate rating. | [AssessmentOverview.tsx](../src/AssessmentOverview.tsx) · [unit](../src/assessmentOverview.test.ts) · [browser](../e2e/training-scorecard.spec.ts) · [audit](ui-design/audits/assessment-overview-2026-12-30/README.md) |
| LE16 | Completed | P3 · M | LE15, MP03 | **Timed rook defence** — Two fresh Philidor-family draws against the same fixed engine and five-minute clock; board draw/checkmate win distinguished from agreement, flag or resignation. | [timed defence](timed-rook-defence-v1.md) · [unit](../src/rookDefenceAssessment.test.ts) · [browser](../e2e/training-scorecard.spec.ts) |
| LE17 | Completed | P3 · M | LE09 | **Verified promotion tactics** — Unique knight mate and forced rook-promotion mate with explicit stalemate or insufficient-material feedback; shared picker and correct-solve persistence. | [requirements and verification](underpromotion-tactics.md) · [unit](../src/advancedTactics.test.ts) · [browser](../e2e/skill-packs.spec.ts) |
| LE18 | Completed | P3 · L | LE06 | **Close exact opening ECO gaps** — Twelve exact licensed master scores, 48 original checkpoints, legal replays and existing Study/Model/Drill/Review handoff. | [requirements and evidence](opening-coverage-v1.md) · [unit](../src/openingCoverage.test.ts) · [browser](../e2e/master-openings.spec.ts) |
| LE19 | Completed | P3 · M | LE08, LE11 | **Connected timed championship rehearsal** — Two complete-phase historical games, ten sequential timed decisions, answers only after completion, persisted separate evidence and exact Review handoff. | [requirements](championship-rehearsal-v1.md) · [unit](../src/championshipRehearsal.test.ts) · [browser](../e2e/championship-training.spec.ts) |
| LE20 | Completed | P3 · M | LE11, LE15, LE19 | **Progressive training pathway** — Four selectable curriculum stages, existing verified assessment evidence and recommended next check, direct practice/rehearsal links; no earned-level or Elo claim. | [TrainingPathway.tsx](../src/TrainingPathway.tsx) · [unit](../src/trainingPathway.test.ts) · [browser](../e2e/training-scorecard.spec.ts) · [requirements](progressive-training-pathway-v1.md) |
| LE21 | Completed | P3 · M | LE06 | **Verified endgame lesson corrections** — Audit all 30 constructed starts; repair three illegal diagrams, losing taught moves, true trebuchet and full Lucena promotion, preserve legal alternatives and safe return from obsolete sources. | [evidence](endgame-correctness-v1.md) · [unit](../src/learning.test.ts) · [browser](../e2e/learning.spec.ts) |
| CT01 | Completed | P1 · S | LE01 | **Add Coordinates after Practice with setup and Back** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT02 | Completed | P1 · M | CT01 | **Match all 64 themed squares from both sides without invoking play** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT03 | Completed | P1 · M | CT02 | **Find by tapping and Name by file/rank or keyboard** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT04 | Completed | P1 · M | CT03 | **Verify countdown, 30/60 seconds, unlimited and mixed rounds** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT05 | Completed | P1 · S | CT03 | **Respect sound, motion and haptics and distinguish corrections** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT06 | Completed | P1 · M | CT04 | **Report accuracy, streak, response time and comparable bests** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT07 | Completed | P1 · M | CT04 | **Resume interrupted rounds paused and preserve options and results** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT08 | Completed | P2 · M | CT06 | **Inspect recognition accuracy per square with orientation and sample size** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT09 | Pending | P2 · M | CT08 | **Sample weak, slow and random squares separately from ranked rounds** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT10 | Pending | P2 · M | CT06 | **Add scorecard trends and side comparisons with sample counts** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT11 | Pending | P3 · L | CT02 | **Recall sequences and identify legal piece destinations** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT12 | Pending | P3 · L | CT11 | **Offer audio and blindfold exercises with accessible fallbacks** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |
| CT13 | Completed | P1 · M | CT07 | **Validate backup merge, keyboard access and mobile and desktop flows** | [Coordinates](coordinate-training.md) · [browser](../e2e/coordinates.spec.ts) |

## My Patterns

| ID | Status | Priority · Size | Needs | Outcome and acceptance | Component · Test · Record |
|---|---|---|---|---|---|
| MP01 | Completed | P3 · M | - | **Historical pattern evidence** — Use played dates and genuine repeated positions with castling and en passant rights. | [weaknessPatterns.ts](../src/weaknessPatterns.ts) · [unit](../src/weaknessPatterns.test.ts) · [notes](roadmap-completion-release.md) |
| MP02 | Completed | P3 · M | MP01 | **Turn findings into practice** — Group opening outcomes and tactical evidence, preserve progress and avoid duplicate exercises. | [LibraryInsights.tsx](../src/LibraryInsights.tsx) · [browser](../e2e/roadmap.spec.ts) · [notes](roadmap-completion-release.md) |
| MP03 | Partial | P3 · L | LE11 | **Measure retained improvement** — Seven-day check-evasion transfer pilot follows six first decisions with three additional positions; paired timed conversion and rook-defence pilots; expand delayed and timed samples and uncertainty. | [TrainingScorecard.tsx](../src/TrainingScorecard.tsx) · [unit](../src/scorecardAttempts.test.ts) · [notes](check-evasion-scorecard-v1.md) · [delayed transfer](check-evasion-retention-v1.md) · [timed conversion pilot](timed-rook-conversion-v1.md) · [timed defence pilot](timed-rook-defence-v1.md) |
| MP04 | Proposed | P3 · M | MP01 | **Explain sample coverage** — Show how many games have dates, compatible analysis and player match before comparing equal periods. | [LibraryInsights.tsx](../src/LibraryInsights.tsx) · [unit](../src/weaknessPatterns.test.ts) · [notes](learning-architecture.md) |

## Settings

| ID | Status | Priority · Size | Needs | Outcome and acceptance | Component · Test · Record |
|---|---|---|---|---|---|
| ST01 | Completed | P2 · M | - | **Independent appearance and preferences** — Choose theme, board and pieces including Rounded Classic, reload without resetting game. | [pieces.ts](../src/pieces.ts) · [browser](../e2e/board-appearance.spec.ts) · [notes](piece-designs.md) |
| ST02 | Completed | P1 · L | - | **Storage, backup and recovery** — Recover validated data, protect concurrent writes and exclude private data from published packs. | [BackupSettings.tsx](../src/BackupSettings.tsx) · [browser](../e2e/storage-concurrency.spec.ts) · [notes](storage-reliability-release.md) |
| ST03 | Blocked | P1 · M | ST02 | **Certify real Drive round trip** — Registered deployment origin and consenting test account required. Restore a test backup after reauthorization and compare saved progress. | [driveBackup.ts](../src/driveBackup.ts) · [browser](../e2e/drive-backup.spec.ts) · [notes](backup-sync-release.md) |
| ST04 | Completed | P2 · M | ST02 | **Storage and job controls** — Show supported quota, retention and persistence, pause or cancel controllable work without losing saves. | [JobManager.tsx](../src/JobManager.tsx) · [browser](../e2e/roadmap.spec.ts) · [notes](roadmap-completion-release.md) |
| ST05 | Proposed | P2 · M | ST02 | **Extend the restore preview with conflict counts** — Show added, retained and conflicting records before merge. Cancel leaves stores identical. | [BackupSettings.tsx](../src/BackupSettings.tsx) · [unit](../src/backup.test.ts) · [notes](backup-sync-release.md) |

## Engine and bots

| ID | Status | Priority · Size | Needs | Outcome and acceptance | Component · Test · Record |
|---|---|---|---|---|---|
| EN01 | Completed | P1 · L | - | **Local engine selection and downloads** — Load Stockfish 19 Lite or Full and Lozza neural or classical, report availability and reuse verified downloads. | [engine.ts](../src/engine.ts) · [browser](../e2e/bundled-engines.spec.ts) · [notes](learning-architecture.md) |
| EN02 | Completed | P2 · L | EN01 | **Bounded analysis and caching** — Respect CPU selection, reuse compatible results and cancel stale work. | [cpuBudget.ts](../src/cpuBudget.ts) · [browser](../e2e/cpu-mode.spec.ts) · [notes](games-tab-performance.md) |
| EN03 | Completed | P3 · L | EN01 | **BOT-01 independent difficulty experiment** — Preserve v1 rejection and v2 evidence, replay both-colour paired games and locked decisions. | [playDifficulty.ts](../src/playDifficulty.ts) · [unit](../src/beginnerCalibration.test.mjs) · [notes](beginner-calibration-v2.md) |
| EN04 | Blocked | P3 · M | EN03 | **Beginner release gate** — Requires novice phone trials, user-visible policy version and session continuity. Do not claim calibrated Elo. | [playDifficulty.ts](../src/playDifficulty.ts) · [browser](../e2e/play-difficulty.spec.ts) · [notes](beginner-calibration-v2.md) |
| EN05 | Pending | P2 · M | EN02 | **Measure phone engine cost** — Record cold and warm p50/p95, memory, worker overlap, cancellation, time forfeits and battery under play versus analysis. | [engine.ts](../src/engine.ts) · [browser](../e2e/analysis-status.spec.ts) · [notes](bot-engine-calibration-v1.md) |
| EN06 | Blocked | P4 · XL | GM09, EN05 | **Validate Anand-inspired reranking** — Require eligible event splits, 1,000 unforced held-out decisions, matched peers, mate safety and one search within budget. | [styleSparring.ts](../src/styleSparring.ts) · [unit](../src/styleSparring.test.ts) · [notes](grandmasters-intelligence-plan.md) |
| EN07 | Deferred | P5 · XL | EN06 | **Additional style opponents** — Require a separate model card, results and fallback per player. Keep coach-only profiles when evidence is weak. | [styleSparring.ts](../src/styleSparring.ts) · [unit](../src/styleSparring.test.ts) · [notes](grandmasters-intelligence-plan.md) |
| EN08 | Pending | P3 · L | EN03 | **Calibrate beyond the pilot** — Pre-register fresh human samples stratified by phase and format. Report uncertainty and never refit locked outcomes. | [playDifficulty.ts](../src/playDifficulty.ts) · [unit](../src/humanRatingCalibration.test.mjs) · [notes](human-rating-calibration-v1.md) |

## Grandmasters

| ID | Status | Priority · Size | Needs | Outcome and acceptance | Component · Test · Record |
|---|---|---|---|---|---|
| GM01 | Completed | P4 · XL | - | **Verify cumulative public corpus through v6** — Reconcile 10,729 distinct scores, 399 profiles and immutable prior editions with archive pins. | [masterPartitionReader.ts](../src/masterPartitionReader.ts) · [unit](../src/masterPartitionReader.test.mjs) · [notes](grandmasters-reserve-coverage-v6.md) |
| GM02 | Completed | P4 · L | GM01 | **Partitioned browser and saved versions** — Load player or month on demand, verify hashes and reopen scoped offline pins without deleting shared files. | [masterPartitionStorage.ts](../src/masterPartitionStorage.ts) · [unit](../src/masterPartitionStorage.test.mjs) · [notes](grandmasters-index-partition-plan.md) |
| GM03 | Partial | P4 · L | GM02 | **Finish pack lifecycle** — Add event downloads, version upgrades, incremental bytes and rollback on eviction or stale pointers. | [MasterPlayerDownload.tsx](../src/MasterPlayerDownload.tsx) · [browser](../e2e/master-archive.spec.ts) · [notes](grandmasters-pack-delivery.md) |
| GM04 | Completed | P4 · M | - | **Freeze editorial cohort and source ledger** — Rebuild ten-player queue and resume verified source staging without publishing raw dumps. | [masterArchive.ts](../src/masterArchive.ts) · [unit](../src/editorialRoster.test.mjs) · [notes](grandmasters-source-ledger-v1.md) |
| GM05 | Partial | P4 · XL | GM04 | **Approve instructional games** — Adjudicate ten provisional Anand games, record exact ply, rejection and replacement reasons, then 50–100 approved games per profile. | [masterProfileInsights.ts](../src/masterProfileInsights.ts) · [unit](../src/anandEditorial.test.mjs) · [notes](grandmasters-editorial-roster-v1.md) |
| GM06 | Partial | P4 · XL | GM05 | **Grow sourced player profiles** — [First ten factual profiles](grandmasters-achievements-v1.md): 32 dated FIDE-sourced achievements, [hosted and public verified](grandmasters-achievements-v1.md#hosted-and-public-verification). Scale to 25 then 100, retain separate titles and tournament wins, and suppress unsupported strength or weakness claims. | [MasterProfileInsightsPanel.tsx](../src/MasterProfileInsightsPanel.tsx) · [unit](../src/masterProfileInsights.test.mjs) · [notes](grandmasters-implementation-todo.md) |
| GM07 | Completed | P2 · M | GM02 | **Simplify master filters** — Direct result choices and year→month picker retain scope, search, pagination, downloads and exact Review return; mobile-first and desktop targeted checks passed. Physical Android is tracked by IF03. | [MasterGameFilters.tsx](../src/MasterGameFilters.tsx) · [browser](../e2e/master-archive.spec.ts) · [audit](ui-design/audits/master-filters-2026-12-29/README.md) |
| GM08 | Pending | P4 · L | GM04 | **Expand historical curriculum** — Verify missing champions and landmark matches with original notes, distinguish pre-title players and check attribution. | [masterArchive.ts](../src/masterArchive.ts) · [browser](../e2e/master-archive.spec.ts) · [notes](master-games-archive.md) |
| GM09 | Pending | P4 · XL | GM01, GM04 | **Isolate bot training sets** — Version all eligible sources and settings, exclude private games, split by event family, reject transposition leakage across splits. | [styleSparring.ts](../src/styleSparring.ts) · [unit](../src/styleSparring.test.ts) · [notes](grandmasters-intelligence-plan.md) · [V6 audit](../data/anand/README.md#v6-catalogue-cross-audit-gm09-29-december-2026) · [broadcast inventory](../data/anand/broadcast-inventory-v1/index.json) · [independent replay](../src/anandBroadcastInventory.test.mjs) · [historical coverage audit](../data/anand/historical-coverage-v1.json) |
| GM10 | Partial | P4 · L | GM01 | **Expand underrepresented dates and opponents** — Publish coverage and exclusions by era, format and source. Preserve uncertain dates separately and quarantine aliases and conflicts. | [masterPartitionReader.ts](../src/masterPartitionReader.ts) · [unit](../src/mastersCorpusMerge.test.mjs) · [notes](grandmasters-reserve-coverage-v6.md) |
| GM11 | Proposed | P4 · M | GM01 | **Make the audit edition-aware** — Read a requested verified manifest, fail on an unexpected edition and reconcile the report to its profile totals. | [audit-grandmaster-coverage.mjs](../scripts/audit-grandmaster-coverage.mjs) · [unit](../src/grandmasterCoverage.test.mjs) · [notes](grandmasters-coverage-v4.md) |

## Infrastructure

| ID | Status | Priority · Size | Needs | Outcome and acceptance | Component · Test · Record |
|---|---|---|---|---|---|
| IF01 | Completed | P0 · L | - | **Restore Pages after Saved regression** — Require mobile first, desktop next, compare tested files then deploy the same artifact. | [deploy.yml](../.github/workflows/deploy.yml) · [browser](../e2e/archive-library.spec.ts) · [notes](CHANGELOG.md) |
| IF02 | Completed | P1 · M | - | **Verify service worker and recovery baseline** — Reopen a reviewed game offline and preserve local storage across recovery. | [sw.js](../public/sw.js) · [browser](../e2e/persistence.spec.ts) · [notes](reliability-release.md) |
| IF03 | Partial | P1 · M | IF01 | **Real Android acceptance** — On the Edge 50 verify installed launch, dock, back gesture, pawn taps, clocks, interrupted storage and offline recovery in portrait. | [MobileShell.tsx](../src/MobileShell.tsx) · [browser](../e2e/portrait-layout.spec.ts) · [notes](ui-design/release-checklist.md) |
| IF04 | Partial | P2 · L | IF03 | **Close visual and accessibility gaps** — Record 360, 390, 407 widths, enlarged text, focus, screen reader, contrast and theme transitions across five destinations. | [workspace-layout.css](../src/workspace-layout.css) · [browser](../e2e/ui-migration.spec.ts) · [notes](ui-design/migration-checklist.md) |
| IF05 | Pending | P2 · M | - | **Profile startup and Patterns** — Compare cold/warm loads on Android, measure long tasks and time to first review before changing bundle boundaries. | [patterns.worker.ts](../src/patterns.worker.ts) · [browser](../e2e/reliability.spec.ts) · [notes](TECHNICAL-DEBT.md) |
| IF06 | Proposed | P2 · L | IF05 | **Separate workspace responsibilities** — Move one lifecycle at a time out of large React files, prove identical navigation, cancellation and persisted state. | [GamesWorkspace.tsx](../src/GamesWorkspace.tsx) · [browser](../e2e/games-tab-session.spec.ts) · [notes](TECHNICAL-DEBT.md) |
| IF07 | Pending | P2 · M | EN01, GM01 | **Audit release notices and links** — Check distributed licence, matching source, networks, checksums and broadcast credits on the hosted artifact, record gaps. | [prepare-engine.mjs](../scripts/prepare-engine.mjs) · [browser](../e2e/bundled-engines.spec.ts) · [notes](../THIRD_PARTY_NOTICES.md) |
| IF08 | Proposed | P2 · S | IF01 | **Expose installed revision** — Show build and active service worker versions in Settings, test offline old-tab upgrade with a saved game. | [sw.js](../public/sw.js) · [browser](../e2e/reliability.spec.ts) · [notes](KNOWN-ISSUES.md) |
| IF09 | Deferred | P5 · L | IF04 | **Desktop and landscape redesign** — Wait for explicit scope. Retain desktop regression gates and document any later approved layout baseline. | [workspace-layout.css](../src/workspace-layout.css) · [browser](../e2e/ui-migration.spec.ts) · [notes](ui-design/audits/cross-tab-2026-12-24/portrait.md) |
| IF10 | Completed | P2 · S | - | **Automate documentation checks** — Fail on duplicate IDs, missing references, impossible dependencies or mismatched rollups in a fixture. | [MASTER-TODO.md](../docs/MASTER-TODO.md) · [check](../scripts/check-register.mjs) · [fixtures](../scripts/agent-worktree.test.mjs) |
| IF11 | Completed | P2 · S | IF01 | **Verify merge protections** — Confirm PR enforcement for admins, current base, resolved conversations, three required checks, zero mandatory approvals and blocked force pushes/deletion. | [Checks](../.github/workflows/test.yml) · [read-back](development/protection.md) |
| IF12 | Partial | P2 · L | IF05, IF02 | **Lazy app-shell and route activation** — Split heavy tabs into versioned chunks, gate hidden data reads/worker work, preserve active board and recover offline/navigation state. Learn/Patterns route split shipped; Games route split is being validated in PERF-12. Remaining route activation, startup reads and time measurements remain open. | [main.tsx](../src/main.tsx) · [release evidence](architecture/lazy-learn-rollout.md) · [requirements PERF-01/05/08](personal-library-capacity.md#functional-and-non-functional-requirements-register-ga11) |

### Coordination

| ID | Status | Priority · Size | Needs | Outcome and acceptance | Component · Test · Record |
| --- | --- | --- | --- | --- | --- |
| OPS01 | Completed | P1 · M | - | **Isolate and attribute agent work** — Verify worktree safety, duplicate claims, metadata mismatches and documentation consistency. See IF11 for hosted rules. | [Workflow](development/workflow.md) · [test](../scripts/agent-worktree.test.mjs) · [roles](development/agent-roles.md) |
| OPS02 | Completed | P1 · M | OPS01 | **Package eight portable roles** — Validate all manifests and Codex discovery. Verify the one-role reader for clients with file access and keep UI invocation opt-in. | [Index](../SKILLS.md) · [check](../scripts/skills.mjs) · [evidence](development/skills-verification.md) |
| OPS03 | Pending | P2 · S | OPS02 | **Verify additional clients** — Record actual Antigravity workspace selection and a connected Dot read-only handoff. Check source paths, avoid starting the UI reviewer and distinguish native from file access. | [Client checks](development/skills-verification.md) · [roles](development/agent-roles.md) |

## Source reconciliation

At [76f341e](https://github.com/lifehacker1/chesslens/tree/76f341ea619533e8f9fac315193b8040cbe9888b/docs) there were 263 checkbox entries in nine documents. The line references below point to that immutable revision. 38 release and migration checks recur for every change. The other 225 entries include duplicates, mixed deliverables, release evidence and separate historical stages. The register consolidates them by acceptance outcome and adds proposals. It does not count every reminder as a separate feature. For a mixed entry, follow each listed ID separately.

**[delivery-roadmap](https://github.com/lifehacker1/chesslens/blob/76f341ea619533e8f9fac315193b8040cbe9888b/docs/delivery-roadmap.md)**

60–63 LE04 · 64 IF03 · 70–72 LE01

**[learn-position-practice](https://github.com/lifehacker1/chesslens/blob/76f341ea619533e8f9fac315193b8040cbe9888b/docs/learn-position-practice.md)**

47–52 LE01 · 53 LE12/IF03

**[ui-design/games-calendar](https://github.com/lifehacker1/chesslens/blob/76f341ea619533e8f9fac315193b8040cbe9888b/docs/ui-design/games-calendar.md)**

34–36 GA04/GA05 · 37 GA07 · 38–39 GA04 · 40 IF03/IF04

**[ui-design/numbered-lists](https://github.com/lifehacker1/chesslens/blob/76f341ea619533e8f9fac315193b8040cbe9888b/docs/ui-design/numbered-lists.md)**

31–36 GA08

**[ui-design/migration-checklist](https://github.com/lifehacker1/chesslens/blob/76f341ea619533e8f9fac315193b8040cbe9888b/docs/ui-design/migration-checklist.md)**

All 23 are recurring design and release checks under IF03/IF04 and LE12.

**[ui-design/release-checklist](https://github.com/lifehacker1/chesslens/blob/76f341ea619533e8f9fac315193b8040cbe9888b/docs/ui-design/release-checklist.md)**

All 15 are recurring gates under IF01/IF02/IF03/IF04/IF11.

**[ui-design/next-todo](https://github.com/lifehacker1/chesslens/blob/76f341ea619533e8f9fac315193b8040cbe9888b/docs/ui-design/next-todo.md)**

5–6 GA04 · 7 GA07/IF03 · 8 GA05 · 14–17 GA08 · 21 IF05 · 25–28 LE01/LE03/LE12 · 36 NG02 · 37 EN01 · 38 RV03 · 39 RV01 · 40–41 LE07/LE08 · 42 IF03/EN08/RV04 · 46 NG01 · 48 RV03 · 53–57 NG01 · 59–61 NG03 · 63 NG02 · 68–70 GA01 · 75–77 LE03 · 79 LE04 · 81 LE05/LE06 · 83–85 LE01/LE10 · 87 GM01 · 92 ST02/ST03 · 108 IF04 · 109 NG02/RV05 · 110 GA01/GA02 · 111 LE01/RV02 · 112 LE08 · 113 ST01/MP01 · 114 GA08 · 115 IF09 · 116 NG04 · 117 EN08 · 118 RV04 · 120 IF01 · 121 IF03 · 122 IF04 · 123 LE03 · 124 ST03 · 130 LE08 · 131 RV03 · 132 GM01 · 133 LE09 · 134 RV04/LE06 · 135 GM01/IF03 · 139–141 LE07 · 145 LE08 · 151 LE09 · 156 RV03/RV04 · 163–166 LE04/LE05/LE06 · 168 GM08 · 170 GM01/GM02 · 171 GM07 · 172 GM05/GM06 · 176 EN03/EN04 · 178 EN06/EN07

**[ui-design/migration-todo](https://github.com/lifehacker1/chesslens/blob/76f341ea619533e8f9fac315193b8040cbe9888b/docs/ui-design/migration-todo.md)**

9 IF01 · 10 IF03 · 12 NG02/RV01/LE01 · 14–15 IF03/IF04 · 19 ST01 · 20 NG01 · 21–24 ST01/IF01 · 25 NG03 · 27 RV01 · 28 GA01 · 29 NG01 · 30 IF04 · 31 NG01 · 32–33 RV03/RV05 · 39–42 LE01/LE04 · 43 LE12 · 45 IF03 · 46–47 LE01 · 51–52 NG04/IF03 · 53–54 NG01 · 55 IF03 · 56–58 IF04/RV02 · 59 IF03 · 65 LE02 · 66–67 LE12 · 68 MP03 · 69 LE02 · 70 ST01 · 71 IF04 · 72 this audit and IF10

**[grandmasters-implementation-todo](https://github.com/lifehacker1/chesslens/blob/76f341ea619533e8f9fac315193b8040cbe9888b/docs/grandmasters-implementation-todo.md)**

11 GM01 · 12 GM04 · 13 GM06 · 14 GM10 · 15 GM04 · 16–18 GM01/GM10 · 22–23 GM05 · 24–25 GM06 · 29 GM07 · 30 GM03/IF03 · 34 GM09 · 35–36 EN06 · 37 EN03/EN08 · 38 EN05 · 42–50 GM01/GM04 · 51–52 IF01 · 53 GM01 · 59–69 GM02 · 70–71 GM03 · 72–73 GM01 · 74 GM06 · 75–77 GM01 · 78 GM06 · 79 GM05 · 80 GM06 · 81 GM10/GM11 · 85 EN03 · 87–88 EN01/EN03 · 89 EN05 · 90 EN04 · 94–95 GM09 · 96–97 EN06 · 98 EN07 · 102–105 LE10 · 106–108 LE11/EN06 · 109 MP03 · 110 IF01/IF03 · 121–123 MP03 · 127 EN03 · 128 EN04 · 131–132 EN03 · 133 EN08

### Other inputs

- [Original request](ui-design/to%20do%20.txt) and [team board](chesslens-team-board.md) — CL-01/06 map to LE01, LE02 and LE07–08. CL-02/05 map to LE10 and EN06–07. CL-03/04 map to LE11 and MP03. CL-07 maps to RV03–04 and LE09. CL-08 maps to LE04–06. CL-09 maps to GM01–04 and GM10. GL-01–03 map to GA04–07. BOT-01 maps to EN03–04 and EN08.
- [Legacy GM phases](grandmasters-intelligence-plan.md) — GM-01/02 map to GM01–04. GM-03/04 map to GM05–08 and GM10. GM-05 maps to LE10–11. GM-06 maps to GM09 and EN06. GM-07 maps to EN05. GM-08 maps to MP03.
- [Original three phases](delivery-roadmap.md), [reliability](reliability-release.md), [storage](storage-reliability-release.md), [library](games-library-release.md), [learning](learning-release.md) and [phase-three results](roadmap-completion-release.md) remain historical evidence. Their completion statements apply to their original definitions only.
