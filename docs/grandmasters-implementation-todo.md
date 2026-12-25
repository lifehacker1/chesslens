# Grandmasters implementation checklist

Approved to begin by Mohan on 25 December 2026 IST. This is the execution checklist for the [roadmap](grandmasters-intelligence-plan.md) and [team board](chesslens-team-board.md#grandmasters-corpus-and-bot-expansion-25-december-2026-ist). Work in verified increments; do not mark an entire epic complete when its first test passes. Existing Learn/Game Review layout, dock, clock and private-game behavior remain requirements. Pull latest main before starting every increment; preserve concurrent changes and publish only tested changes.

## Next delivery sequence after Expanded v4

This queue takes precedence over historical milestone notes below. Keep the public library, editorial selections and training datasets independently versioned. A player can have a published factual profile before qualifying for either lessons or a bot.

### 1. Measure gaps and fetch the right games

- [x] [Audit v4](grandmasters-coverage-v4.md) with `node scripts/audit-grandmaster-coverage.mjs`. Export to a fresh local JSON path for the 399 player queues. The 100 highest-coverage profiles have 5,000 candidate assignments across 4,312 games. 25 have zero alternatives at 50. No selections have been approved by this audit.
- [x] Freeze the [first ten-player editorial queue](grandmasters-editorial-roster-v1.md): 473 candidate assignments across 453 scores, 0 reviewed/approved under the new editorial standard; includes four women, seven federations, thin Gukesh (23) and reserve-free Humpy (50). Exact IDs, colours, opponent/event/format gaps and reserves tracked. Historical masters separate.
- [ ] Expand to 25 then 100 after the first Anand review batch and source-ledger workflow.
- [ ] For the provisional 100, budget 1,240 more appearances for 75 collected each or 8,083 for 150 each. These are planning buffers for selecting 50 or 100. Two roster members may share a game. Recalculate after every import. Prioritize months outside Aug–Nov 2026 and underserved players over total volume.
- [ ] Create a resumable monthly source ledger. Record source URL, event, month, rights for publication and model use, attribution, retrieval date, bytes and SHA-256. Discover licensed broadcast dumps, stage locally and approve pins before import. Skip verified files, bound retries, pause on rate limits, quarantine changed files and unresolved identities. Exclude private saves and unlicensed annotations.
- [ ] Run build-masters-corpus → merge-masters-corpora → partition-masters-corpus → verify-partitioned-master-pack in staging. Test a repeated month, conflicting results, two games with identical moves and different rounds, and an interrupted run. Require legal replay, stable IDs, exact counts, retained previous scores and a rejection report. Publish immutable credited files first and switch the Pages pointer last. Verify rollback and old offline pins.

### 2. Publish the first reviewed profiles

- [ ] Start with Anand. Review the candidate 50 plus reserves in batches of ten. Score instructional clarity, quality of the critical decision and historical significance separately (0–2 each, with evidence). Break ties by underrepresented colour, opening, event, outcome and phase. Include draws and instructive losses. Require a reviewer, rationale, exact ply, legal alternatives, source and original takeaway per pick. Keep rejected and replacement reasons. Label unfinished sets as candidates.
- [ ] Store picks by edition, player, game ID and ply. One canonical score can teach different lessons for each side. Promote only after 50 approved picks per player, then grow toward 100. Report collected, reviewed and approved counts independently.
- [ ] Separate formal titles and dates from tournament victories, shared wins and championship matches. Cite dated FIDE or organizer records for each claim. Provide a correction trail and show gaps explicitly.
- [ ] Estimate strengths and learning areas from all eligible games. Compare conversion, defence, tactical misses and endings against peers matched by era, opposition, format and colour. Start with ≥30 opportunities across ≥3 events per metric, report uncertainty by event and suppress directional claims when inconclusive. Link each supported observation to examples and counterexamples in Review.

### 3. Calendar and storage on portrait phones

- [ ] Replace master date dropdowns with year → month rows and counts, plus an All dates reset. Use compact result buttons. Share the same scope for player and global lists, saved editions, search, pagination and offline downloads. Count unique games before pagination. Keep year-only and undated records separate when supported. Back from Review must restore the filter, page, scroll and ply.
- [ ] Test 360×640, 390×844 and 407×904 portrait, then physical Android. Check that initial load fetches only bootstrap metadata, a selected month loads only matching partitions and opening a score fetches its shard. Show incremental download bytes, shared storage and available quota before pinning. Verify eviction, interrupted upgrades and cancellation preserve the last valid pin.

### 4. Calibrate strength and test style separately

- [ ] Freeze an independent public training manifest before fitting anything. Split by tournament family and time, remove repeated positions across splits including transpositions, and isolate editorial examples from final evaluation. Use all eligible training games including losses. Cache offline MultiPV by position, history relevant to draws, engine build, network and search budget. Resume by game and ply.
- [ ] Pilot Anand with colour-specific opening frequencies and a small bounded reranker over one Stockfish search. Train on unforced moves, shrink sparse patterns toward a generic policy and fall back to normal play for low confidence. Reject illegal choices, missed forced mates, avoidable forced losses and draw-rule errors. Keep clock safety and configured strength limits ahead of style.
- [ ] Compare generic, named and shuffled-player policies at equal strength and search budget. Measure held-out move likelihood, top choices, error severity and paired game results with uncertainty. Require ≥1,000 independent eligible held-out decisions per player and a preregistered improvement over controls before any named release. Otherwise offer examples and drills only.
- [ ] Keep the [rejected beginner experiment](human-rating-calibration-v1.md) separate. Use fresh development pairs with identical starts and swapped colours. Freeze acceptance thresholds before the locked set. Never tune against locked outcomes or infer a FIDE rating from engine level.
- [ ] Benchmark one active play worker against baseline on Android. Log cold/warm start, p50/p95 reply, peak memory, clock overruns, cancellation, offline recovery and UI stalls. Suspend background jobs during play, cap search by remaining time and discard stale replies after undo or restart. Require no clock/state regressions and no second style search.

## P0 / GM-01 — source inventory and safe 1,000-game pilot (delivered)

- [x] Confirm scope and first-milestone approval; preserve prior CL-09 corpus/index and parked BOT-01/CL-02/05 style gates.
- [x] Pull latest main (`be3dc66` including concurrent local merge) before edits; current starter catalogue has 20 GMs/100 games.
- [x] Pin licensed broadcast archive checksums from Lichess and a dated FIDE title/rating source; retain archive paths, attribution and digests. Do not publish raw archives, ratings dump or proprietary annotations.
- [x] Add a safe staged output path, report counts/rejections and configurable minimum profile coverage; failed inputs must leave the published corpus intact.
- [x] Make game identity deduplication conservative: preserve separate games with identical moves but different players, dates or rounds; retain one exact duplicate. Reject invalid dates and quarantine unsupported/partial records rather than invent metadata. Full cross-source conflict/partial-date support remains a follow-on.
- [x] Run fixture tests for duplicate vs distinct scores, missing/checksum mismatch, staged output, invalid data and existing corpus. No network in test suite.
- [x] Produce a temporary verified 1,000+ unique-game pilot, report per-player counts and legal replay, source checksum, shard sizes and total bytes. If the single-month count is insufficient, add verified months incrementally, not guessed records.
- [x] Measure pilot coverage against first ten-player target, both colours/time class; note missing reliable clock data and historical-source constraints. Do not claim 50 curated games or style-bot readiness from the pilot.
- [x] Record [actual pilot evidence](grandmasters-pilot-2026-11.md): 1,150 independently replayed legal games, 67 GMs, 48 shards; 192 unit tests, production build passed. Existing live catalogue unchanged.
- [x] Diagnose inherited mobile CI failures from the local merge: opening timer clearance and the new Advanced tactics test path. See [portrait follow-up](ui-design/audits/cross-tab-2026-12-24/portrait.md#follow-up-learn-regression-after-the-local-merge-25-december-ist).
- [x] Confirm full successor CI and deployment: [run 51669413115](https://github.com/lifehacker1/chesslens/actions/runs/51669413115), 192 unit tests, 159 mobile first, 156 desktop, 3 existing skips; live JS/CSS HTTP 200.
- [x] Publish separately versioned pilot pack after schema, attribution, integrity and mobile entry/offline checks. Default 100-game Starter retained; Expanded is live ([run 51679434252](https://github.com/lifehacker1/chesslens/actions/runs/51679434252), 198 unit, 162 mobile first, 159 desktop, 3 skips; live assets and both versioned catalogue/selected score hashes verified).

## P1–P3 / GM-02, GM-03, GM-04 — catalogue and distribution

First increment: [versioned pack delivery contract](grandmasters-pack-delivery.md). Existing 20 GMs/100 scores are repackaged, not replaced.

- [x] Implement schema-v1 version pointer, manifest, build-time legal replay and content-addressed static files for existing starter; generate ID-only player/year/month/event associations and byte/hash budgets.
- [x] Add verified selected-shard loader with independent public cache, byte/hash/schema checks, retry, cancellation and last-valid catalogue fallback; [deployed run 51673345806](https://github.com/lifehacker1/chesslens/actions/runs/51673345806) verified, 196 unit/160 mobile/157 desktop plus 3 skips.
- [x] Add explicit player download controls for the active version; atomic pin record, cancellation/retry, incomplete status on eviction, shared-shard-aware removal and quota failure handling. [Release 51676350871](https://github.com/lifehacker1/chesslens/actions/runs/51676350871) verified: 197 unit/161 mobile/158 desktop, 3 skips.
- [x] Prepare separate checksum-pinned normalized 1,150-game archive in Git, immutable expanded pointer and Starter/Expanded/Downloads selector; saved-version reopening independent of latest pointers. Live release verified above. Per-month/event downloads and explicit version updates remain open.

- [x] Versioned schema, manifest, public cache and canonical associations shipped. Cross-source alias reconciliation and partial-date precision remain open.
- [x] Immutable packs, byte and hash checks and shard limits implemented. See measured schema 2 root below.
- [x] Group visible game lists by civil PGN year/month, newest first, 30 rows per page with repeated month headings; one date filter composes with All games search/result, and player lists retain selected month on replay/back. Applies to Starter, Expanded and saved versions. Current schema accepts exact dates only.
- [x] Implemented [partitioned indexes](grandmasters-index-partition-plan.md) for player, year, month and event. Event UX and partial dates remain open.
- [x] Implemented selective Pages loading, verification and saved-version fallback. Retest network budgets per release.
- [x] Extend existing explicit offline player packs to a selected civil year/month, without new storage types or automatic downloads. Scope counts and labels are explicit; old unscoped v1 pins keep their original path and metadata. Same-version shared shards retained across full-player and scoped packs. Scoped Downloads reopen only their exact recorded date scope and immutable version.
- [ ] Event-scoped download, explicit version update, final quota/budget dashboard and physical-device storage acceptance remain open.
- [ ] Test offline reload, partial/corrupt download, stale and new manifest activation, quota/eviction, shared references, save/backup and exact-ply Review. Test mobile-first at 360×640, 390×844, 407×904 portrait, long labels, touch/rotation, then desktop. Physical Android acceptance separate.
- [x] Independently verify the staged [3,350-score/174-GM collected cohort](grandmasters-expansion-2026-08-11.md), preserving all original 1,150 canonical IDs, no cross-source duplicate or conflict among selected records; 29 profiles have ≥50 collected scores. Deployed [run 51690840209](https://github.com/lifehacker1/chesslens/actions/runs/51690840209): 204 unit, 165 mobile first, 162 desktop, 3 skips; actual pointers and files verified.
- [x] Independently verify 10,000 unique legal games and 399 verified formal GM profiles; earlier 3,350 canonical scores preserved. Actual schema 2 graph verified, 35,265-byte gzip root; see [partition evidence](grandmasters-index-partition-plan.md). [Deployment run 51695292725](https://github.com/lifehacker1/chesslens/actions/runs/51695292725) passed 215 units, 167 mobile first, 164 desktop with 3 skips, and exact tested artifact comparison.
- [x] Derive factual per-player collected-game insights for 399 profiles, 13,321 exact FIDE associations; optional versioned companion and coverage limitations documented. [Release run 51698811862](https://github.com/lifehacker1/chesslens/actions/runs/51698811862) passed 221 unit, 168 mobile-first, 165 desktop (3 skips), exact tested artifact comparison and Pages deployment.
- [x] Publish targeted v4 delta (142 source-verified additional games): independent merge verified 10,142 unique games, 101 profiles with at least 50 collected, and 87 Anand games; zero conflicts, all earlier 10,000 scores and roster preserved. Local build replays all versions, 225 unit tests and 17 mobile-first/17 desktop archive checks passed; targeted final mobile matrix and desktop rerun passed. Exact 4,211-file artifact comparison matched. [Hosted CI 51704037287](https://github.com/lifehacker1/chesslens/actions/runs/51704037287) passed 225 units, 169 mobile-first, 166 desktop, 3 skips; deployed and actual five pointers/score/profile samples and app assets verified. Collection count is not curation.
- [x] Release the [verified public corpus build cache](verified-corpus-cache.md): exact input/output pin, cold replay, warm local restoration and same tested output. [Pages run 51718588941](https://github.com/lifehacker1/chesslens/actions/runs/51718588941) passed 248 unit, 171 mobile-first, 168 desktop (3 skips), exact artifact comparison and first hosted cache save.
- [x] Measure first hosted cache hit: [Pages run 51724185538](https://github.com/lifehacker1/chesslens/actions/runs/51724185538) restored and verified all 4,172 public files in ~2.34s, versus 5m32.536s cold replay. Exact artifact and full browser gates passed. No private data or skipped browser checks.
- [ ] Extend beyond the collected roster with richer verified profiles; include women GMs, diverse era/region/approach; distinguish pre-FIDE historical legends. Verified aliases, official titles/federation, dated sourced tournament achievements and career timeline.
- [ ] Curate 50–100 representative scores per profile: both colours, wins/draws/losses, opening structures, attack, positional/defensive and endgame decisions. Record curation rationale and original lesson notes; do not duplicate canonical scores per player. First 100 profiles target 5,000–10,000 associations and ≥10,000 unique games across catalogue.
- [ ] Profile sections and shared mobile Review-style controls: discovery, search, continue/downloaded, profile, strengths/learning areas with sample size and evidence, repertoire, year/month/events, comparison, winners, game/lesson/coach actions.
- [ ] Add quality dashboard for coverage, exclusions, transfer and cache reuse. Unique count and player coverage are measured above.

## P4 / BOT-01 + GM-07 — calibrated engine and runtime

- [x] Freeze a balanced 72-position sample and reproduce the actual Play preset calibration on 36 development positions; 144 legal choices and separate UCI smoke. Two Casual experiments rejected, locked validation untouched. See [baseline evidence](bot-engine-calibration-v1.md). No production policy change.

- [ ] Inventory existing Stockfish options, workers and playDifficulty policy; separate strength, engine fidelity, clock and style. Beginner levels should be realistically forgiving, not just slower.
- [ ] Define matched opening pairs, both colours, fixed budgets, reproducible seed, independent test sets; measure score/error severity by phase and blitz/rapid/classical separately, confidence bands. No FIDE-equivalent marketing claim.
- [ ] Measure cold/warm startup, p50/p95 reply latency, memory, cancellation, legal moves, pause/resume and session recovery; keep one accepted engine reply and existing review accuracy path. Physical device thermal/haptics separate.
- [ ] Version calibration policies and record existing session policy; no silent mid-game strength changes. Mobile-first full CI before desktop.

## P5–P6 / GM-06 + CL-02/05 — verifiable grandmaster bots

- [ ] Separate general corpus, player highlight catalogue and training-eligible decisions. Offline feature extraction with pinned engine/network/options, canonical position identity, phase, recorded move, MultiPV candidates, evaluations, lawfully sourced labels and time classes.
- [ ] Freeze whole-event train/development/held-out splits, deduplicate repeated/transposed positions across them, protect locked Anand tests; meet ≥1,000 unforced held-out positions per GM where possible and report coverage.
- [ ] Start with Anand: training-only opening-frequency profile and one bounded MultiPV rerank using fitted evidence, legal/safety guards; compare ordinary Stockfish, generic human and matched peer-GM policies on identical candidates. Do not ship a label unless paired held-out improvement and equal-strength quality/latency gates pass.
- [ ] Document model card: data/licence/split hash, confidence, coverage, strength band, operating budget and limitations; preserve matched baselines. Store compact validated weights/versioned release only; raw analyses outside Git.
- [ ] Add Carlsen, Tal, Capablanca and more masters only as evidence qualifies; coach-only profiles allowed. No claim of 100 validated named bots merely because 100 profiles exist. Compare lightweight shared model/player adapters only after V1 is measured; rollback/fallback and offline package integrity verified.

## P7 / GM-05, GM-08 + CL-03/04 — coaching and improvement

- [x] Add two independently engine-screened [Anand check-evasion coaching exercises](anand-defense-coaching-2026.md) reusing the shared board/Review and normal Stockfish; preserve exact corpus records, source/license, opposite sides and win/loss context. [Pages run 51708130533](https://github.com/lifehacker1/chesslens/actions/runs/51708130533) passed 227 units, 170 mobile-first, 167 desktop, 3 skips and exact artifact comparison; published app bytes verified.
- [x] Release the [Carlsen rook-ending coach](carlsen-rook-coaching-2026.md): two connected recorded decisions, explicit accepted alternatives and exact Review handoff, with independently replayed engine evidence. [Pages run 51724185538](https://github.com/lifehacker1/chesslens/actions/runs/51724185538) passed 250 unit, 172 mobile-first, 169 desktop (3 skips), exact production artifact comparison and deployment.
- [x] [Tal historical coaching correction](tal-coaching-audit-2026.md): seven existing checkpoints engine-audited; practical versus stronger defensive replies, legal pin correction, explicit score excerpt. [Pages run 51735318388](https://github.com/lifehacker1/chesslens/actions/runs/51735318388) passed 261 units, 177 mobile-first and 174 desktop (three skips); exact app deployed. No style bot.
- [ ] Connected signature-game decisions, openings/structures, middlegame tactics and plans, defence and ending conversion; opponent best reply/candidates first, verified alternatives, original explanations and exact-ply Review.
- [ ] Study games / Coach me / Play as master / Style-inspired sparring, with transparent actual engine/model. Offer daily challenge and local weakness-to-master lesson recommendations, never upload user data.
- [ ] Organize paths by skill level with fresh-position tests, then 3+2, 15+10 and classical training seasons; keep format-specific progress, conversion, defence, missed tactics and clock usage. Full timed conversion/defence beyond existing scorecard tracked separately.
- [ ] Practice retention schedule, profile comparison and repertoire fingerprint; report sample size and before/after transfer, not inflated levels or ratings.
- [ ] Release increment mobile-first, test every workflow with current shared UI, keep dock behavior; record physical Android acceptance and remaining limitations.


#### Date grouping release gate follow-up (25 Dec 2026 IST)

The [date grouping CI run 51682552071](https://github.com/lifehacker1/chesslens/actions/runs/51682552071) passed 199 unit tests and 162 mobile checks, then blocked deployment on a Review dock tap timeout in the existing mobile-shell test. The previously deployed 1,150-game catalogue stayed live. A local real demo last-position jump reproduced the dock hiding during automatic smooth move-list centering; the previous 150 ms marker ended before late scroll events, including a persistent hidden dock at 360×640 under 4× CPU throttling. A strengthened existing mobile regression detects even a transient hide and fails against the original production bundle. Follow-up tracks the actual scroll completion (with bounded fallback and explicit user-input interruption); styling, dock auto-hide on real swipes, board, selected ply, and navigation remain unchanged. The alternative-line centering uses the same protection. No weakened assertions or removed checks.

Local validation: production bundle and 202 unit tests across 45 files passed. All 18 relevant mobile browser cases passed (17 unchanged tests and the strengthened mobile-shell check repeated three times after replacing an incidental exact-bottom assertion with actual selected-move visibility). Then 15 desktop cases passed; 3 existing mobile-only cases skipped on desktop. Real demo checks at 390×844 (normal and 4× CPU throttling), 360×640, 407×904 and 844×390 (4× CPU) retained ply 33 and did not hide the dock during centering. Existing real touch auto-hide regression passed. Browser emulation and throttling are not physical Android verification. Full successor [CI run 51685219836](https://github.com/lifehacker1/chesslens/actions/runs/51685219836) passed: 202 unit tests, 163 mobile browser checks first, 160 desktop checks with 3 skips. Live HTML/JS/CSS and both immutable catalogue manifests/indexes/notices/selected score hashes verified; date grouping and Review repair deployed.

### GM-08 / check-evasion transfer pilot

- [x] Select and legally validate six fresh candidate positions across six distinct events, with complete fixed-budget root-reply evidence, separate from the two Anand lessons and frozen model evaluation data.
- [x] Release the [check-evasion scorecard](check-evasion-scorecard-v1.md) with independent versioned first-decision attempts, explicit timestamped coach solve/assisted/reveal history, local backup merge, and direct coaching-to-scorecard return. [Pages run 51712693928](https://github.com/lifehacker1/chesslens/actions/runs/51712693928) passed 232 unit, 171 mobile-first, 168 desktop (3 skips); verified actual public deployment and prior catalogue pointers.
- [ ] Review actual learner results, add delayed parallel forms and timed full-game conversion/defense. No rating or proof of coaching improvement from three decisions per form.

### Human-rated difficulty evidence

- [x] [Beginner v2 independent validation](beginner-calibration-v2.md): unchanged frozen candidate lost 21/24 development and 22/24 locked holdout matches to Casual, 2 draws in each, 1 unresolved development cap, no flags. All 2,831 match plies and 576 locked single-position choices independently legal. No production level or Elo label.
- [ ] Run the optional Beginner level through a dedicated real-device novice playtest before production; preserve existing difficulty/session settings and app UI.


- [x] Prepare an independently replayed 192-position [CC0 human rating-band pilot](human-rating-calibration-v1.md), 96 development and 96 locked holdout. Compare existing actual policies and human choices on all 96 development positions (480 legal moves). No numerical rating mapping or app policy change.
- [x] Pre-registered developmental Beginner probe v1 and tested against actual Casual in twelve paired starts: candidate won five, Casual one, repetition one, five unresolved caps; 1,047 moves legal. Rejected as less approachable; no policy or holdout changes.
- [ ] Expand representative samples; pre-register next Beginner candidate with fresh development full-game starts (both colors, same clocks/positions); then validate locked holdout without fit and benchmark physical mobile runtime.
