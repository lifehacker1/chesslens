# Grandmasters implementation checklist

Approved to begin by Mohan on 25 December 2026 IST. This is the execution checklist for the [roadmap](grandmasters-intelligence-plan.md) and [team board](chesslens-team-board.md#grandmasters-corpus-and-bot-expansion-25-december-2026-ist). Work in verified increments; do not mark an entire epic complete when its first test passes. Existing Learn/Game Review layout, dock, clock and private-game behavior remain requirements. Pull latest main before starting every increment; preserve concurrent changes and publish only tested changes.

## P0 / GM-01 — source inventory and safe 1,000-game pilot (in progress)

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

- [ ] Define versioned schema and latest-pointer/manifest; canonical game ID, source aliases, dates/precision, source, event/round and player associations. Separate public cache from private saves.
- [ ] Implement immutable canonical packs and their SHA-256, bytes, game counts, license and compatible app version; verify every release at build time, size cap ≤150 KiB uncompressed per game shard; measured ≤200 KiB compressed roster/bootstrap target.
- [x] Group visible game lists by civil PGN year/month, newest first, 30 rows per page with repeated month headings; one date filter composes with All games search/result, and player lists retain selected month on replay/back. Applies to Starter, Expanded and saved versions. Current schema accepts exact dates only.
- [ ] Follow the [partitioned index plan](grandmasters-index-partition-plan.md) before the next 10,000-game expansion: per-player, year, month and event metadata partitions, event filters/scoped packs, source-aware partial/undated import and compatible saved-version validation. Reuse date grouping UX with GL-01 without conflating civil PGN dates and local timestamps.
- [ ] Fetch only index/selected shard from GitHub Pages base URL; no tokens/credentials. Verify bytes/schema before storage, cancel stale fetches and surface failures; keep cached valid version online/offline.
- [x] Extend existing explicit offline player packs to a selected civil year/month, without new storage types or automatic downloads. Scope counts and labels are explicit; old unscoped v1 pins keep their original path and metadata. Same-version shared shards retained across full-player and scoped packs. Scoped Downloads reopen only their exact recorded date scope and immutable version.
- [ ] Event-scoped download, explicit version update, final quota/budget dashboard and physical-device storage acceptance remain open.
- [ ] Test offline reload, partial/corrupt download, stale and new manifest activation, quota/eviction, shared references, save/backup and exact-ply Review. Test mobile-first at 360×640, 390×844, 407×904 and landscape, long labels, touch/rotation, then desktop. Physical Android acceptance separate.
- [x] Independently verify the staged [3,350-score/174-GM collected cohort](grandmasters-expansion-2026-08-11.md), preserving all original 1,150 canonical IDs, no cross-source duplicate or conflict among selected records; 29 profiles have ≥50 collected scores. Deployed [run 51690840209](https://github.com/lifehacker1/chesslens/actions/runs/51690840209): 204 unit, 165 mobile first, 162 desktop, 3 skips; actual pointers and files verified.
- [x] Independently verify 10,000 unique legal games and 399 verified formal GM profiles; earlier 3,350 canonical scores preserved. Actual schema 2 graph verified, 35,265-byte gzip root; see [partition evidence](grandmasters-index-partition-plan.md). [Deployment run 51695292725](https://github.com/lifehacker1/chesslens/actions/runs/51695292725) passed 215 units, 167 mobile first, 164 desktop with 3 skips, and exact tested artifact comparison.
- [x] Derive factual per-player collected-game insights for 399 profiles, 13,321 exact FIDE associations; optional versioned companion and coverage limitations documented. Release verification remains pending.
- [ ] Extend beyond the collected roster with richer verified profiles; include women GMs, diverse era/region/approach; distinguish pre-FIDE historical legends. Verified aliases, official titles/federation, dated sourced tournament achievements and career timeline.
- [ ] Curate 50–100 representative scores per profile: both colours, wins/draws/losses, opening structures, attack, positional/defensive and endgame decisions. Record curation rationale and original lesson notes; do not duplicate canonical scores per player. First 100 profiles target 5,000–10,000 associations and ≥10,000 unique games across catalogue.
- [ ] Profile sections and shared mobile Review-style controls: discovery, search, continue/downloaded, profile, strengths/learning areas with sample size and evidence, repertoire, year/month/events, comparison, winners, game/lesson/coach actions.
- [ ] Validate 10,000 unique game count, profile coverage, storage/transfer/caching and corpus quality dashboard; no silent missing-data-as-zero or synthetic records.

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

- [ ] Connected signature-game decisions, openings/structures, middlegame tactics and plans, defence and ending conversion; opponent best reply/candidates first, verified alternatives, original explanations and exact-ply Review.
- [ ] Study games / Coach me / Play as master / Style-inspired sparring, with transparent actual engine/model. Offer daily challenge and local weakness-to-master lesson recommendations, never upload user data.
- [ ] Organize paths by skill level with fresh-position tests, then 3+2, 15+10 and classical training seasons; keep format-specific progress, conversion, defence, missed tactics and clock usage. Full timed conversion/defence beyond existing scorecard tracked separately.
- [ ] Practice retention schedule, profile comparison and repertoire fingerprint; report sample size and before/after transfer, not inflated levels or ratings.
- [ ] Release increment mobile-first, test every workflow with current shared UI, keep dock behavior; record physical Android acceptance and remaining limitations.


#### Date grouping release gate follow-up (25 Dec 2026 IST)

The [date grouping CI run 51682552071](https://github.com/lifehacker1/chesslens/actions/runs/51682552071) passed 199 unit tests and 162 mobile checks, then blocked deployment on a Review dock tap timeout in the existing mobile-shell test. The previously deployed 1,150-game catalogue stayed live. A local real demo last-position jump reproduced the dock hiding during automatic smooth move-list centering; the previous 150 ms marker ended before late scroll events, including a persistent hidden dock at 360×640 under 4× CPU throttling. A strengthened existing mobile regression detects even a transient hide and fails against the original production bundle. Follow-up tracks the actual scroll completion (with bounded fallback and explicit user-input interruption); styling, dock auto-hide on real swipes, board, selected ply, and navigation remain unchanged. The alternative-line centering uses the same protection. No weakened assertions or removed checks.

Local validation: production bundle and 202 unit tests across 45 files passed. All 18 relevant mobile browser cases passed (17 unchanged tests and the strengthened mobile-shell check repeated three times after replacing an incidental exact-bottom assertion with actual selected-move visibility). Then 15 desktop cases passed; 3 existing mobile-only cases skipped on desktop. Real demo checks at 390×844 (normal and 4× CPU throttling), 360×640, 407×904 and 844×390 (4× CPU) retained ply 33 and did not hide the dock during centering. Existing real touch auto-hide regression passed. Browser emulation and throttling are not physical Android verification. Full successor [CI run 51685219836](https://github.com/lifehacker1/chesslens/actions/runs/51685219836) passed: 202 unit tests, 163 mobile browser checks first, 160 desktop checks with 3 skips. Live HTML/JS/CSS and both immutable catalogue manifests/indexes/notices/selected score hashes verified; date grouping and Review repair deployed.
