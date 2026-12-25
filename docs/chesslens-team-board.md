# ChessLens team board

One place for priorities, acceptance criteria and decisions. The [product plan](championship-training-plan.md) describes the curriculum and UI contract. Git is the source of truth for implementation; use Activity for current status and release links, not a second backlog.

**Current priority:** Finish the [Learn UI parity pass](ui-design/migration-todo.md) before new training feature work. Existing lessons and the first-move scorecard remain available.

[Local implementation and verification](ui-design/play-review-learn.md) adds two more championship games, selectable Stockfish strength and follow-up activities. This expands the original CL-01 pack. CL-03 skill assessment remains separate.

## Delivery queue

| ID    | Status                                  | Work                                                          | Acceptance and review                                                                                                                                                                                                                                                               |
| ----- | --------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CL-01 | Live                                    | Shared Learn layout and Capablanca training pack              | CI passes; mobile Pages walkthrough verifies the six checkpoints, reload recovery and exact-ply Review handoff.                                                                                                                                                                     |
| CL-02 | Coach live; bot offline                 | Anand-inspired coach and sparring pilot                       | One coach lesson with an original explanation, candidate lines and a handoff to a sparring match from the learner's position. The opponent's move preferences must be measured, not inferred from difficulty or a theme label.                                                      |
| CL-03 | 15+10 pilot playable; skill levels next | Skill levels and connected 15+10 challenge                    | The pilot carries the learner’s line into a resumable game and back to Review. Endgame coverage and level unlocks on unseen decisions are still open.                                                                                                                               |
| CL-04 | First-decision pilot                    | Before-and-after scorecard                                    | Compare the first committed moves on three matched rook-ending positions per check, at 90 seconds each. Full play-out and rating calibration are separate.                                                                                                                          |
| CL-06 | Local verification                      | Dedicated Middlegames classroom & Championship training split | Separate standalone Middlegames classroom (12 multi-move lessons across Pawn Structures, Piece Activity, and Attack/Prophylaxis) from full-game Championship training simulation while preserving existing `chesslens-training-*` saves.                                            |
| CL-07 | Local verification                      | Advanced Tactics, Find the Brilliant Move (`!!`) & Review v4  | Multi-ply GM calculation & brilliancy packs (3–7 plies, progressive hints, refutations) in Practice plus upgraded `verifiedSacrifice` in `src/review.ts` covering declined sacrifices, cross-board _en prise_ offers, and multi-ply recovery with historical benchmark checks pending. |
| CL-08 | Local verification                      | Openings (24+) & Endgames (30+) expansion                     | Repertoire-filtered openings linked to middlegame structures and categorized multi-move endgame conversion/defence drills with legality tests and pending tablebase checks.                                                                                                     |
| CL-09 | 100-game pilot                          | Expanded Grand Masters & safe sharded 1,000s-of-games corpus  | Add historical World Champions/matches plus offline SHA-256-pinned Lichess CC BY-SA 4.0 / CC0 sharded ingestion (target of `2,500–5,000+` games in lazy event shards capped at 150 KiB, comments stripped, `chess.js` verified, deduplicated, paginated).                                     |

## Separate feature track (parked / not progressed — independent of Learn releases)

| ID            | Status                                         | Work                                                              | Guardrails and resume criteria                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------- | ---------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BOT-01 | Independent candidate gate passed; phone playtest pending | Easier Beginner opponent; no Elo mapping yet | [Beginner v2](beginner-calibration-v2.md) lost 21/24 fresh development and 22/24 locked November games to Casual, two draws in each; no flags. Actual novice experience and physical Android gate remain open. |
| CL-02 / CL-05 | Coach live; style bots parked (not progressed) | Grandmaster style sparring bots (Anand, Tal, Carlsen, Capablanca) | Kept explicitly separate from Learn, Review, and Corpus releases. Initial 128-position pilots showed no GM-specific lift over baseline Stockfish (`76/128` vs `78`). Do not resume fitting until `CL-09` supplies `1,000+` unforced held-out positions per GM; combine an authentic recorded GM opening book with bounded `styleSparring.ts` MultiPV affinity under transparent _"Style-Inspired Sparring"_ framing. |

## Tracked follow-on scope

- **CL-03:** Connected opening → middlegame → ending decisions. Add advanced
  tactics and defence as separate training drills before expanding the level
  ladder. Blitz (3+2) tests recognition, rapid (15+10) tests planning and clock
  use, and longer classical-style sessions test written calculation. Keep the
  formats separate in reports.
- **CL-04:** Extend evidence beyond the first move with unseen timed
  conversion and defence games only after the initial scorecard works.
- **CL-02 / CL-05:** Each grandmaster has two deliverables: a coached lesson
  and a style sparring opponent. Anand is first; Magnus and Mikhail Tal remain
  queued. Do not ship a named bot before independent style and strength checks.

## CL-03 playable pilot

In Learn, select **Middlegames → Opening** under _Capablanca’s rook activity_.
Select **Play 15+10 → Start game** to start from the original checkpoint,
even if you revealed the historical move. The 15+10 preset and the side to
move are selected in the existing game setup. **Open in Review** is still
available separately for studying the recorded game. The default opponent is Stockfish. As of Dec 22, both offline game clocks pause when you leave and resume when you return. Use **Games →
ChessLens → Filters → Game status → In progress** to resume the same game.
Use **Completed → Review** after finishing; the replay starts at the practice
checkpoint and shows your line rather than Capablanca’s continuation.

The desktop and mobile Chromium regression plays 7…c6 instead of 7…c5,
waits for a real Stockfish reply, checks the 10-second increment and frozen
clock across departure and reload, then opens the identical completed Library record and
compares the resulting boards. No theme or engine settings are changed; the separate timed scorecard still uses its original deadline. Physical Android and full endgame/level progression remain separate
acceptance checks.

## CL-04 first-decision pilot

**Learn → Training scorecard** leads to a baseline of three original rook
endings, followed by the Capablanca endgame lesson and three different
positions testing the same objectives. If you've already studied the lesson,
the baseline is your current skill, not a retroactive pre-lesson score. Both
checks use 90 seconds per position and score the first legal move (or
timeout), with all tablebase-equivalent moves that meet the objective
accepted. Scoring a first move does not establish conversion of a full
endgame, improvement beyond the small sample, or a rating.

Positions and clocks are fixed for this pilot. Answers stay hidden until both
checks are complete. Reload and backgrounding do not reset the clock.
First decisions are stored on-device and included in full JSON backups.
Restores add missing attempts without replacing an existing one. No account,
new board design, online evaluation dependency or level unlock is required.

## CL-02 implementation

1. **Evidence first.** Inventory an approved collection of Anand scores with stable IDs, exact sides, event, date, time class and provenance. Use only scores with a clear reuse basis and our own notes. Split whole games before feature fitting; keep events together for the final split and remove shared transpositions and duplicate positions across splits. Exclude forced moves and report opening-book hits separately. Freeze the held-out set before tuning. No claim of resemblance if the available sample is too small.
2. **Coach.** In Review use the existing Learn lesson frame and board. Ask for a candidate and the opponent's reply before revealing them; accept verified alternatives and explain why they work. Start from one annotated reference game and one user-selected position, with a separate unseen exercise to test transfer. Keep review use local; no user game uploads.
3. **Sparring.** Keep strength, style and clock separate. Use one Stockfish MultiPV search per turn; apply a versioned style score only within a fixed evaluation-loss budget. Protect mates and sole defences; fall back to the strongest verified legal move when evidence is weak. A generic profile or test fixture must never appear in UI as Anand. The first benchmark compares the style policy and best-candidate baseline on identical candidate sets, reporting eligible coverage, exact matches and move quality. Then run equal-clock games against a calibrated ordinary bot; equal candidate budget is not proof of equal playing strength.
4. **Ship criteria.** Preregister a reasonable held-out sample and threshold before fitting. Require a positive per-game paired match-rate lift with a game-level confidence interval, no systematic quality loss beyond the agreed band, a bounded engine latency, and playable desktop/mobile and offline-after-cache paths. Show the candidate and limitation clearly in the review. Until then it is an experimental policy, not a claimed imitation.

## Games backlog (22 December 2026 IST)

| ID    | Status | Work                                      | Acceptance and review                                                                                                                                                                                                         |
| ----- | ------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GL-01 | Hosted validation passed | [Group Games → Chess.com by year and month](chesscom-date-browsing.md) | Bounded Recent or explicit local archive month, unknown and partial coverage separate, same filters/search/export/Review. [Pages 51729932437](https://github.com/lifehacker1/chesslens/actions/runs/51729932437): 257 unit, 175 mobile-first and 172 desktop, 3 skips. Exact artifact deployed. |
| GL-02 | Hosted validation passed | [Game activity calendar](chesscom-date-browsing.md)                    | GitHub-style daily heatmap of unique played games, starting in Games → Chess.com. Year/month selection, accessible day counts and tap a day to filter the real games. No invented dates, duplicate counts or account uploads. |
| GL-03 | Implemented locally | [Portrait year and month navigation](ui-design/games-calendar.md) | Recent by default, calendar beside Saved, a full 12-month activity grid, and direct day filtering. [Portrait screen evidence and open checks](ui-design/audits/games-calendar/README.md). |

Both features must use the existing Games design system, responsive layouts and dock behavior. [Mobile-first date browsing and activity design](chesscom-date-browsing.md) establishes shared list/date indexing before the calendar increment. GL-01 passed hosted release; GL-02 selected-month calendar passed [Pages run 51732770171](https://github.com/lifehacker1/chesslens/actions/runs/51732770171): 259 units, 176 mobile-first and 173 desktop checks (3 skips), exact artifact deployed. Year-wide overview is a follow-on, not implied by the selected month. Neither changes the clock fix or training layouts.

## Grandmasters corpus and bot expansion (25 December 2026 IST)

[Detailed proposed roadmap](grandmasters-intelligence-plan.md) covers data sources, GitHub Pages delivery and per-pack local/offline storage, validation, profiling, training and mobile engine budgets. **Approved to start;** follow the [detailed implementation checklist](grandmasters-implementation-todo.md). Keep CL-09 as the parent corpus track, preserve the Learn UI priority and the BOT-01 and CL-02/CL-05 model gates.

| ID | Status | Deliverable |
| --- | --- | --- |
| GM-01 | Pilot delivered | [1,150 legally replayed games, 67 GMs](grandmasters-pilot-2026-11.md). See [current coverage by player and month](grandmasters-coverage-v4.md) for v4. |
| GM-02 | In progress | Versioned Starter, explicit player downloads and 1,150-game/67-GM expanded pilot live; 3,350-game/174-GM corpus live; 10,000-game/399-GM partitioned graph independently verified and [deployed on run 51695292725](https://github.com/lifehacker1/chesslens/actions/runs/51695292725). Prior edition pins retained. 10,142-game v4 delta live; [verified corpus reuse](verified-corpus-cache.md) in release validation. |
| GM-03 | In progress | 399 verified collected GM profiles live (101 with at least 50 collected games, 11 with at least 100); optional factual collected-game insight companion live (13,554 exact associations); [First ten-player editorial queue](grandmasters-editorial-roster-v1.md) frozen with 473 candidate assignments (0 approved); still need 50–100 reviewed games per profile, sourced achievements and measured strengths/weaknesses. |
| GM-04 | In progress | Civil year/month grouping and filtering for current and downloaded profiles and All games; physical metadata partitions and scoped offline storage deployed; event filtering/scoped packs and source-aware partial-date import remain open. |
| GM-05 | In progress | [Two Anand defensive coaching exercises](anand-defense-coaching-2026.md) live on run 51708130533; connected opening, middlegame, endgame and further advanced tactical/defence training pending. |
| GM-06 | Queued | Offline analysis, feature extraction, frozen dataset splits and profile-specific benchmarking; prerequisites for CL-02/05. |
| GM-07 | In progress | Mobile engine performance, offline downloads, memory, latency and reliability budget; BOT-01 calibration separate. |
| GM-08 | In progress | [Check-evasion first-decision transfer pilot](check-evasion-scorecard-v1.md), separate from rook-endings baseline: actual coaching solves between assessments, local backup merge and six independent engine-checked decisions. [Live Pages run 51712693928](https://github.com/lifehacker1/chesslens/actions/runs/51712693928) verified, 232 unit/171 mobile-first/168 desktop (3 skips); seasons and full-playout tests remain queued. |

Targeted v4 delta independently verified 10,142 distinct legal games / 399 GMs, 101 profiles with ≥50 collected games, and 87 Anand scores. Live [Pages run 51704037287](https://github.com/lifehacker1/chesslens/actions/runs/51704037287); 50-per-player metadata-diversity candidates are not yet coach-curated. Profile companion v3 deployed in [run 51698811862](https://github.com/lifehacker1/chesslens/actions/runs/51698811862).

The 10,000 unique-game target and 100-player curation target are separate counts. A profile is not a validated named bot. Gate named style sparring on fresh independent move and strength evidence, not counts or Stockfish difficulty alone.

## Operating rhythm

- **Queue → building → ready for your review → release verification → live.** Each item has one outcome, an acceptance test and a linked change or evidence. A failing check stays visible.
- At each milestone send a short **shipped / testing / next / decision** update. For UI and coaching review, show an actual screen or demo, make a recommendation, and ask one concrete question. Record the answer and what changed. Don't ask for approval on ordinary reversible implementation details or repeat an unresolved Android prompt.
- Use the existing UI and chess regression gates. No new custom board or engine worker just for a profile. Test reload/recovery, real engine response, small portrait and landscape, keyboard/touch, and explicit app-vs-board settings separation. Full release CI and public verification are separate from local passes.
- Keep the backlog and source technical. Never put private PGNs or personal progress in public GitHub. Move to GitHub Issues/Projects only if a shared board is wanted; keep one authoritative queue rather than syncing parallel copies.

## Decisions

- 16 Dec 2026: Mohan asked for both grandmaster-inspired teaching and sparring, beginning with Anand. Player identity, strength and style are distinct. Keep coach and bot local and use evidence from recorded games; no endorsement or impersonation claims.
- 16 Dec 2026: Start with the benchmark foundation and a small reviewable pilot. Keep the Capablanca release check independent.

Run the benchmark coordinator with Node 22+: `npm run benchmark:sparring -- held-out.json 15`. Each row supplies `gameId`, `fen`, `played` (UCI), and ranked `candidates` with `uci`, root-mover `cp`, optional `mate`, and a separate fitted `affinity`. Freeze that input before comparing policies. The current test fixtures are synthetic and validate plumbing only. No Anand model or UI is shipped by this increment.

- 16 Dec 2026: Mohan chose to start the first demo from an Anand game. Start with Aronian–Anand, Tata Steel round 4 (2013): calculate the reply to 16…Nde5, find the intervening check and identify the final mate threat. The demo uses the existing Master Games coaching and Review paths, with clearly labelled **Stockfish** sparring from the position. The benchmark has no player-trained profile yet. The [round record](https://theweekinchess.com/chessnews/events/75th-tata-steel-wijk-aan-zee-2013/anand-crushes-aronian-to-join-carlsen-and-karjakin-in-tata-steel-lead-after-round-4) was used to verify the individual game's move facts and date; lesson prompts are original. No annotations or bulk archive are redistributed.

### CL-02 dataset checkpoint

- [Anand seed corpus](../data/anand/README.md): 96 unique scores from verified
  Lichess broadcast exports; 13 confirmed classical scores from two
  tournaments. Importer, source checksums and tests are versioned. This is
  enough to exercise data preparation, not enough to validate a style policy.
- Next: expand classical coverage across independent events before freezing
  the blind test. Don't fit or release an Anand-branded opponent on this seed.

- Historical sample: [55 classical World Championship games](../data/anand/README.md#historical-championship-scores)
  verified against independent scores; 68 confirmed classical games in total.
  The sample is weighted toward match play. Before fitting, freeze unsampled
  events and report how much of the held-out set actually offered a meaningful
  choice among Stockfish candidates.

- [Measured a fixed Stockfish baseline](../data/anand/README.md#baseline-v1-observed-results):
  66/119 top-choice agreements; 33 additional recorded moves were available
  within the safety budget. That is headroom, not a model result. Next, fit
  on development events only and compare the locked model on unseen games.

- [Anand v1 style experiment stayed offline](../data/anand/README.md#held-out-result-no-lift-do-not-ship):
  64/119 exact choices vs 66/119 for ordinary Stockfish. Carlsen matches
  dominate the holdout. Do not release this model or tune on the same test.
  Next requirement: independent classical events and a non-Anand control.

- [Reserved a new classical Bundesliga cohort](../data/anand/README.md#prospective-v2-bundesliga-holdout-candidate):
  15 verified Anand games and 30 same-round controls. All four seasons
  count as one event family. Do not open the new test yet: add independent
  events and train the non-Anand comparison on a separate source.

- Reserved [Wijk 2020 and separate Candidates development](../data/anand/README.md#prospective-v2-wijk-test-and-candidates-comparison-development):
  13 additional Anand games, 26 matched test controls, and 56 non-Anand
  comparison training games. The two new test families are pinned. No model
  changes; the next experiment must exclude shared positions and report by family.

- [Fresh Anand-versus-peer identity result](../data/anand/README.md#v2-result-no-anand-specific-lift):
  76/128 Anand moves matched, vs 78 for Stockfish and 77 for the other-GM
  control. Relative gains were on matched peers, not Anand. Keep the
  coach live, the style bot offline, and v2 events retired for testing.
