# IF12 / PERF-01 — lazy Learn entry, first increment

Owner: dot-shell-one (implementation; runtime model label unavailable), [issue #7](https://github.com/lifehacker1/chesslens/issues/7).
Base `1e71523f469dd7544658c338a9a4df4e1a5bdee9`.
Scope: Learn/coach and My Patterns module activation; installed offline shell.
No new storage schema, user-data migration, engine policy, visual redesign or
navigation behavior changes.

## Decision and evidence

The published 3503ea2 application entry contained 1,889.24 kB JS (391.35 kB
gzip). The first local candidate production bundle measured 566.16 kB JS
(186.46 kB gzip), with 1,324.52 kB deferred Learn module (207.01 kB gzip).
That is about 70% less initial uncompressed JS and 52% fewer compressed
entry bytes. It is not a measured physical-phone startup time. The stylesheet
remained exactly `index-i-5tortl.css`, SHA-256
`e75286f7f1a843e6d8421d540fd532965d269317e27c80968d1deda77a4f2355`.

React lazy entry is scoped to existing Learn and My Patterns render branches.
Keep the intentionally retained opening subtree mounted on return. Shared
CSS remains eager to preserve its cascade. A failed module load has a
recoverable message and leaves app navigation and saved records intact.

The service worker is release-keyed from hashed entry/route asset names
plus its template and source HTML. It caches route JS/CSS during offline shell
installation, without evaluating Learn or requesting remote master data;
worker scripts are requested only when used. Installation verifies that
the fetched shell's referenced JS/CSS belongs to the same release.
One previous release cache remains available for older open tabs; hashed
assets can reuse cached content, while unversioned pages remain network-first.
This deliberately preserves first-use offline lessons rather than claiming the
initial installation downloads less overall. Public master-pack verification,
engine caching and user IndexedDB remain separate.

## Acceptance and handoff

The production Playwright regression asserts no Learn module or master-pack
request during Review with service workers blocked, one module request on
first Learn entry, exact opening and Review ply on revisit, and no horizontal
overflow at 360×640, 390×844, 407×904 and 740×360 before returning to portrait.
A separate installed-shell test reloads offline before the first Learn visit,
checks the Italian Game board and rejects master-pack/Patterns-worker
precache. Existing opening, championship and coordinate flows remain part of
the release gate; verify mobile before desktop against the same artifact.

No IndexedDB metadata page/query, hot data cache budget, migration or backup
extension has been implemented here. Latest-game sync still may scan saved
games for its explicit or automatic task. Next: GA11 legacy parity fixture
and additive indexed metadata sidecar under PERF-06/PERF-02; then scoped
LE13 bounded cache. No real Android capacity or latency guarantee. Roll back
by reverting this PR; no persistent game schema changes to reverse.

## PR #8 validation follow-up — 26 December 2026

Exact first candidate `2d5054bffd64ed0fb4623f34012966a8bc2dc2d2`:
[full PR gate](https://github.com/lifehacker1/chesslens/actions/runs/51920211494)
and [UI gate](https://github.com/lifehacker1/chesslens/actions/runs/51920211428)
both passed 288 unit tests and production build; mobile gates each had one
distinct failure (197 and 147 passes, respectively). The new lazy route's
three browser assertions passed locally and on hosted full mobile CI.

- Theme test checked `home.isVisible()` immediately after activating the
  lazy route and incorrectly clicked a non-existent Back to Learn button.
  The recorded failure snapshot showed all eight Learn Home activities.
  Wait for Learn Home instead, preserving all three themes, row count,
  hit-target and overflow assertions.
- Storage retention test tried clicking the dock immediately after a
  reload restored the scrolled Settings screen. The failure screenshot
  showed the restored Settings/retention control and offscreen dock. Assert
  the restored view, value and saved count first; scroll to top before
  explicitly asserting the actual dock is in the viewport and using it.
  This strengthens the existing recovery check without changing dock
  design, auto-hide, CSS, or any runtime code.
- Focused mobile rerun: 3/3 theme and 3/3 storage-retention passes on the
  unchanged final production artifact. Local related mobile suite 20/21:
  one existing 120-second Rapid practice test timed out near the final
  Review move; both hosted mobile runs passed that exact test (5.6s and
  9.7s). No assertion or timeout was relaxed. Full successor CI remains
  mandatory before merge.

## Verified release

On 26 December, PR #8 reconciled main's OPS02 changes without overlapping files and passed all three protected-main gates at `53dac9b`: [provenance](https://github.com/lifehacker1/chesslens/actions/runs/51924507922), [full validation](https://github.com/lifehacker1/chesslens/actions/runs/51924507925) and [UI gate](https://github.com/lifehacker1/chesslens/actions/runs/51924507923). Self-review only; no independent review was available. The merge `6fec6b8610df117afa9a0c6511b82cd4dee8f46e` has parents `63e943f` and `53dac9b` and exactly the tested tree `4393ca0e81773dec847c361329d27508d5a37a8c`.

[Pages deployment 51927590912](https://github.com/lifehacker1/chesslens/actions/runs/51927590912) independently passed 288 unit, 198 mobile-first and 195 desktop checks (three existing desktop skips). Its verified artifact ZIP SHA-256 is `64fb7702e40edac07f3803912951a84eda78a21170bc418620d8199cf9be8bf0`. On 26 December 09:54 UTC, compared 19 public HTTP responses byte-for-byte with that artifact: index, entry JS (566,156 bytes), lazy JS (1,324,516 bytes), unchanged CSS, service worker and seven master-pack pointers plus seven matching version manifests. All seven preserved prior version IDs and manifest digests. This establishes delivery and initial bundle reduction, not a measured 70% startup-time gain or a physical Android result. IF12 is partial: other heavy routes, hidden reads and startup-time measurements remain. [PERF-06](https://github.com/lifehacker1/chesslens/issues/9) is next; no storage change in this release.

## PERF-12 / IF12 — defer Games workspace code

Owner: dot-games-shell (implementation/performance; runtime model label unavailable), [issue #29](https://github.com/lifehacker1/chesslens/issues/29).
Base `1910f03e1666bd1ef66416ee16a1142d53aa7fde` (PR #28: deployed 751 checks, prior production artifact unchanged).

**Decision:** reuse the existing deferred-view boundary around the already conditionally mounted Games workspace. The module is only requested when Games is first entered; keep Archive Calendar, ListNumber and Games CSS eager at their existing import point. Do not change preferences, session state, Games mount/unmount, source loading, offline policy, database, analysis, engine, board or dock. Vite's current release manifest precaches the new chunks for installed-shell offline use; no service worker source change. A failed route load leaves Review and the dock usable with a reload action.

**Measured production assets:** compared the exact previous Pages archive with a single build of the candidate. Browser network trace at 390×844, service worker blocked, auto-sync off; cold Review had one application JS request in both cases.

| Local asset measure                             |    Previous |      Candidate |
| ----------------------------------------------- | ----------: | -------------: |
| Initial Review JS (raw)                         |   568,175 B |      509,055 B |
| Initial Review JS (Node gzip default)           |   187,232 B |      169,063 B |
| Additional JS on first Games entry              |         0 B | 58,620 + 919 B |
| Total release route JS, excluding workers (raw) | 1,894,624 B |    1,895,084 B |

Initial Review transfers 59,120 fewer raw JS bytes (10.4%), or 18,169 fewer gzip bytes (9.7%). These are bundle/network measurements, **not** a measured startup time improvement. Installed-shell precache still downloads all route modules; total route JS is 460 B larger. Stylesheet SHA-256 remains exactly `e75286f7f1a843e6d8421d540fd532965d269317e27c80968d1deda77a4f2355`; 8,736 common files are identical, including all 8,700 public master-pack files, engine/worker assets and CSS. Only common index.html and generated sw.js change; two prior JS chunks replaced by four. Sample 390×844 Review screenshots were pixel-identical; empty Games screenshots differed in 78/329,160 pixels, at most five RGB levels, no horizontal overflow. This is one emulated comparison, not physical Android acceptance.

**Acceptance:** production test covers cold Review no Games module, pending module request with immediate Review navigation and preserved ply, first entry and revisit one request, persisted PGN imports source, 360/390/407 portrait and short landscape overflow, failed route recovery via Review, installed shell first Games offline and no master data or Patterns worker precache. Existing Games source/calendar/Review return, persistence, unified Play identity and clock and UI layout regression suites remain required. The app still reads the legacy Saved + Play library on Games mount; this change does not promise 10k-game library latency or enable the synthetic v2 index. Next complete joined count/selection/export and real reader migration/fallback, while keeping data safety and device benchmarks explicit.

Final local candidate: 300 unit tests (71 files); 40 mobile checks (7.1 min), then 40 desktop checks (6.3 min), including three new lazy Games cases per project, lazy Learn, saved/recent source, archive/calendar and account/timezone recovery, exact Review return and game clock/identity, persistence, portrait and UI theme/landscape layout. TypeScript/build, register (91 task IDs, 427 links), skill/format/diff checks passed. All 8,742 tested artifact files match their pre-test hashes. Self-review only; protected full-suite CI and public release verification remain required.

## PERF-33 / GA11 / IF12 — native Storage Settings count

Owner: dot-settings-count (implementation and release verification, runtime model label unknown), [issue #72](https://github.com/lifehacker1/chesslens/issues/72). Base `7c5402e65083f45ad35e7b2dcf89496010f42405`.

PR #71 deployed with all 917 distinct checks (370 unit, 275 mobile, 272 desktop; three existing desktop skips). First Pages attempt had a 120-second Playwright navigation visibility stall after the dock reveal assertion, before cache work; the unchanged retry passed the same scenario in 9.7s mobile / 10.1s desktop. Actual Pages ZIP 18050646689, SHA-256 `c7a24e6caf7c393a1d86e7342f69221284a55b198d8fdfe983e5faa3ad9307a4`, matched all 8,742 candidate files, all 8,700 previous corpus files and CSS; 21 public URLs matched byte-for-byte.

**Question:** why does Storage management read every stored game just to show the count? The old `listSavedGames()` copies all PGNs and evaluations into JS, validates each record and sorts the result. The new [storage helper](../../src/reviewStorage.ts) uses the existing games store's readonly native `count()` request with no value or key materialization by JS. The Settings label is now explicitly **saved game records**, including unreadable entries, rather than claiming the validated or joined Games total; no count is presented on failure, a subsequent refresh clears the error. It is not a count of separately stored Play sessions. This choice avoids a schema upgrade and preserves the full validated Games listing and its existing error behavior. No actual library data, settings, cleanup semantics, dock or CSS change.

**Regression:** actual production Settings screen, separate synthetic fixture with 9k short raw games, 1k 80-ply games with 81 synthetic evaluations each and an unreadable record. Count 10,001, add another unreadable record in a separate tab, refresh offline to 10,002, inject a native count failure and recover, reload Settings and compare every stored record against the original deterministic oracle. Forbidden full/value/key scan and write instrumentation scoped to reviews.games; the active Review's existing demo point reads are allowed and counted separately, not confused with the Settings count. No fixture values/keys read by the app, no writes to games, no schema change. The initial overly broad probe caught legitimate demo point reads; the narrower probe distinguishes these from any library scan without preventing existing Review recovery.

The app still performs the legacy reads for other features. Native count avoids materializing the library for this one view; no startup/total heap/device capacity claim. Keep indexed Games authority and portable recovery gated until parity, independent review and physical Android acceptance. The next work should similarly target unnecessary live reads where safe, or finish the recovery adapters before index activation.

Actual focused browser gate passed four mobile checks (1.9 min), then four desktop checks (3.7 min), including exact 10,002-record integrity, refresh/error recovery, retention, preference recovery and reset. Instrumentation after reload: one native count, zero scans, zero fixture reads, zero game writes, two existing Review point reads. Fixture navigation-to-count timings varied (4.4s mobile, 16.4s desktop on the slow cloud host); these are not native count timings or physical Android guarantees. Final TypeScript/Vite candidate fingerprint `560884856d74eab1c7b5c9d20d3dc3883b0d60977c14858c4dfac83d004d3a9a` for all 8,742 files. All 8,700 corpus files and CSS match the previous actual Pages ZIP. Only four JS chunk filename pairs plus index/service worker references differ. Register 91/428, eight skill entries, three worktree/register tests, scoped formatting/diff checks passed; self-review only and protected full CI required.

Full local unit suite: 370/370 across 77 files; 240.59s on the shared cloud host. All checks on candidate; no test timeouts or assertions weakened.

## PERF-34 / GA11 / IF12 — bound selected Chess.com job reads

Owner: dot-filtered-save (implementation and release verification; runtime model label unknown), [issue #74](https://github.com/lifehacker1/chesslens/issues/74). Base `76c7949a73b66fdca8edf40b0081a62c7f089f07` PR #73.

PR #73 passed all 919 checks (370 units, 276 mobile, 273 desktop; three existing desktop skips). Its first PR CI job exceeded the 30-minute job budget just before the last desktop cases; unchanged retry passed (10.7min mobile, 11.5min desktop). Pages run 52312856844 completed all checks. Actual Pages ZIP 18057329035 SHA-256 `8ba4610ec9ef436d73c96f7f774c2d897cd207d1fc030417868bf8ff9359419b`. The preliminary local PERF-33 fingerprint was from the pre-formatting build and differs from the final committed source build. Fresh clean checkout of exact merged tree, TypeScript/Vite rebuild from the verified corpus and exact 8,742-file fingerprint `6f780cc97abea62e86c8f701d21e08061ab6a7460a691ae86d03cd1ebb4d5f9b` matched the tested Pages ZIP; all 8,700 corpus files and CSS matched PR #71, and 21 sampled public responses matched the actual Pages ZIP. This supersedes the preliminary PERF-33 fingerprint. No assertion or test timeout was relaxed.

**Question:** why does saving or analysing a filter-selected group of Chess.com games materialize every saved game? [Filtered jobs](../../src/filteredGames.ts) read and sorted the whole validated library merely to look up each incoming canonical PGN. Replace the initial full map with one `getSavedGame(canonicalPgn(...))` point read per selected record and a new pause/cancel checkpoint after the read. The writer already atomically merges current local records and metadata; keep that writer, strategy for analysis options/caches, progress and per-game commit semantics unchanged. Unlike a frozen map, a duplicate selected item now sees the previously saved or newly manually updated record. No schema change, no new query authority, no personal data upload or destructive cutover.

**Regression:** actual save/analysis job functions in the isolated [browser harness](../../e2e/storage-concurrency.spec.ts) with 9,000 short raw and 1,000 80-ply analysed synthetic games. Three selected saves (one duplicate and one new record); repeat an analysed game twice, with an intervening separate manual transaction while the managed job is paused. The duplicate retains the new selected ply, board orientation, name, collections, options and deeper analysis. Abort during a selected point read, then inject quota failure on the second game of a separate batch. First completed game remains saved, failed and unvisited records remain exact. Independent streamed oracle checks 9,997 unmodified records out of 10,001 total and exact selected outcomes. Instrumentation allows only selected canonical IDs: eight readonly point reads, nine successful game writes (including one manual write), zero full scans/unselected reads. The job uses already complete synthetic evaluations, while the existing Recent Chess.com filter regression exercises real engine analysis and saved-review/export UI separately.

This removes one full library materialization from the job only. Games view still has its own current library loading/refresh, archive download and other readers remain unchanged, and the indexed production migration and portable restore remain gated. No claim of total UI or real Android performance. Future bounded work should prioritize actual expensive readers without changing existing library identity or source semantics.

Final focused gates: five mobile (46.8s) before five desktop (51.7s), all passed. Fixture job-only time was 431ms on mobile Chromium and 854ms desktop (synthetic/host-dependent, not production or device latency); both recorded 8 selected readonly reads, 9 successful writes, 0 full scans, 9,997 untouched. Real Recent filter/export/engine analysis/review and separate concurrent writer, queue cancellation and collection checks passed. Final production build from formatted source: 8,742-file fingerprint `c4efff8cc584655de20a58f1ebff50394329bc9767b6bdce6a3240273eec4767`; all 8,700 public corpus files and CSS exact prior actual Pages ZIP; four changed JS chunk names and index/service worker references. Register 91/428, eight skill entries, three workflow/register tests and scoped formatting/diff passed. Self-review; protected CI and deployed artifact verification required.

Full local unit gate: 370/370 across 77 files, 196.61s. No assertion or per-test timeout changed. Production fingerprint unchanged after tests.

## PERF-35 / GA11 / IF12 — bound latest-game match memory

Owner: dot-latest-match (implementation and release verification; runtime model label unknown), [issue #76](https://github.com/lifehacker1/chesslens/issues/76). Base `2a966dae5ecfa5e098c5abe14c63ea742e784808` PR #75.

PR #75 passed 921 checks (370 unit, 277 mobile, 274 desktop; three existing desktop skips). Initial full PR job stopped at the 30-minute job cap near desktop completion, unchanged retry passed; Pages run 52334997212 succeeded on the exact merge. Pages ZIP 18069206334 SHA-256 `1954d1cf8b0201b191063be0b3fe6927846831e06bd45687126f4a8110aaa995` matches the local 8,742-file fingerprint, all 8,700 corpus files and CSS match PR #73, and 21 public URLs match the tested ZIP. The named fixture and existing Recent engine/filter flow passed on both projects. No test was weakened.

**Question:** automatic [latest-game sync](../../src/latestGame.ts) loads, validates, sorts and retains the entire Saved library to find one game. Identity is canonical PGN **or** source URL, with newest valid session timestamp first and stable primary-key ordering for ties. An ID point read alone changes duplicate URL behavior. Instead the new [readonly cursor](../../src/reviewStorage.ts) holds a single best validated match, checks the raw identity/name before validating PGN and analysis, and cancels its transaction on abort. Strictly greater timestamp replaces the winner; same timestamp retains the earlier key. No schema/index authority change, no record writes during lookup, no changes to engine options/cache or subsequent writer. Old full reader remains valid for rollback.

**Evidence:** [synthetic fixture](../../e2e/storage-concurrency.spec.ts) 9,000 raw plus 1,000 80-ply analysed records. Three complete 10k scans: same URL beats an older canonical match; newer invalid version/name rejected; equal-timestamp URL matches use first primary key; newer canonical match wins despite different URL; missing ID/URL returns null. Cancellation during cursor read and injected cursor error reject; all 10,000 records byte-equivalent at JSON record level. Instrumentation counted 30,000 raw cursor values, 14 matching-session property reads across all three lookups (including copies, not 14 separate validations), zero getAll/point reads and zero writes. Fixture lookup-only three scans plus interrupted scans 4,959ms mobile, 4,283ms desktop on cloud Chromium: still O(n) raw values, not a database index or a device latency benchmark. A single readonly transaction can delay other writers while scanning; monitor that and latency on real Android before generalizing. Existing sync/reload, opt-out, pause/cancel, manual refresh, competing tabs and selected-job tests passed. Eight mobile (six in 1.3min, two in 1.1min) before eight desktop (2.0min), with no assertion or timeout relaxation. No claim of entire Games screen scan-free or Android 10k capacity.

Final formatted TypeScript/Vite artifact before tests: 8,742 files, fingerprint `89c1beb535aeba6b834fc0a97909a11c21882037b3a7637289e4114cc39b7ed9`. Self-review; protected CI and deployment verification required.

Full local unit suite passed 370/370 across 77 files (180.92s). Register 91/428, eight skills and three worktree/register tests passed. The production fingerprint remained exact after browser and unit gates; all 8,700 corpus files and CSS match the actual prior Pages ZIP. Only four JS chunk pairs plus index/service-worker references change.

## PERF-37 / GA11 / IF12 — stream collection-analysis candidates

Owner: dot-collection-analysis (implementation/release verification, model unknown), [issue #89](https://github.com/lifehacker1/chesslens/issues/89), base `6af670bf`. Prior PR #88 deployed: 929 distinct tests (370 unit, 281 mobile, 278 desktop, three existing desktop skips); actual Pages ZIP 18099884709 SHA-256 `1726b312d1d5e136de8b7a674b1c9e4dba7ac3865a855d8fc6a8b9f2e43269bc`, all 8,742 candidate files and 21 public resources verified.

**Question:** [collection analysis](../../src/archiveLibrary.ts) loads every Saved record, including unrelated full evaluations, then keeps all validated collection sessions for an entire engine job. Instead a cancellable readonly cursor retains only validated matching game keys/timestamps, sorts newest first with stable primary-key ties, and reads each selected original at its job checkpoint. A raw cursor still visits every record; retained IDs are canonical PGN strings, not a fixed byte bound. One readonly transaction may delay writers during discovery. No index, database version, engine, clock, CSS, corpus, archive download or backup changes. Full collection download, removal and Games view remain legacy readers.

**Safety:** membership is checked at each selected read and again in the same [atomic checkpoint transaction](../../src/reviewStorage.ts) that merges the analysis. A removed or deleted game cannot be put back by an old checkpoint. The current name, selected ply, board orientation and memberships are retained even if a stale analysis snapshot commits with a newer timestamp. Existing option-specific cache and deeper-per-ply merge, five-position checkpoints, manual keep and pause/resume remain. A newly added member after selection starts is intentionally processed on the next run (snapshot membership; removed members are skipped). No production index activation or device capacity guarantee.

**Test:** [storage harness](../../e2e/storage-concurrency.spec.ts) seeds 9,000 raw four-ply and 1,000 synthetic fully analysed 80-ply games; four selected plus one invalid matching record. Three discovery scans, 30,000 raw cursor rows, seven selected point reads, zero full-store/unselected reads. Inject quota during second selected game, cancel after first selected read on next run, then resume and pause after first completed game for manual rename/ply/deeper analysis/keep and membership removal/deletion. Explicit stale checkpoint verifies the current state and no resurrection. Independent raw oracle requires 9,996 untouched records, including the invalid matching record, and unchanged failed/cancelled entries. Real archive UI regression separately exercises actual engine analysis. Synthetic timings are not engine throughput, peak heap, or Android acceptance. Self-review only; protected full CI and deployed-artifact verification required.

Final formatted TypeScript/Vite build: 8,742-file fingerprint `3146344617cadca5a45486daaa44f7d15ed182ac374d24a79632fd73c2e6f701`; all 8,700 data files, CSS, worker and engine files match actual PR #88 Pages. Only index.html, sw.js and four JS chunk filename pairs differ.

Local gates: seven targeted mobile checks (40.1s), then seven desktop (52.5s), including archive engine flow, queued jobs and other storage regressions. Strengthened exact quota/cancellation and stale-write oracle then passed the new test again mobile first (7.2s, job-only 4.342s) and desktop (6.8s, job-only 4.163s); first draft accidentally reacted to the initial queued-status update rather than the completed-game callback, corrected the new fixture before passing. Final job recorded 54 successful game writes (including manual/collection mutations and explicit stale checkpoint), 7 point reads, 0 unrelated reads, both guard rejections, all 9,996 untouched. Full unit suite 370/370 across 77 files (105.51s), register 91/428, eight skills, five workflow/skill tests passed; no existing assertions or timeouts relaxed.

## PERF-38 / GA11 / IF12 — archive-download URL locators

Owner dot-archive-locators (model unknown, implementation/release verification), [issue #91](https://github.com/lifehacker1/chesslens/issues/91), base `25f6496f`. Prior PR #90 Pages 52425501628 passed all 931 distinct checks (370 unit, 282 mobile, 279 desktop; three existing desktop skips). ZIP 18105023616 SHA-256 `87af6c1fa9370a6ef5e51e22e8963b7e27df487ab9d9c90dea80552176919028`, all 8,742 candidate files and 21 public resources verified.

**Problem:** archive downloads previously held the entire validated Saved library in two maps for the duration of the job. [Read-only discovery](../../src/reviewStorage.ts) now retains URL-to-primary-key/timestamp candidates only; raw cursor visits each record once, no unrelated session replay/analysis retention. Legacy newest-first list then Map overwrite actually preferred the oldest valid record per URL, and the final primary key for equal timestamps; order all candidates accordingly even if the oldest is invalid. Exact canonical PGN fallback is a point transaction, not another whole scan. [Archive job](../../src/archiveLibrary.ts) retains rolling aliases while the mapped current record still has the URL last written by this job. Missing, invalid or differently sourced URL candidates are skipped, not revived. A corrupt exact-key record fails safely rather than being overwritten. The archive transaction updates only metadata/membership and retains the original existing review session, deeper evaluations, selected move and manual keep; new games use the incoming session. Signals are rechecked within the point transaction; quota/abort keep finished month progress and existing activity coverage behavior. No schema, index authority, theme, engine or backup format change.

**Tradeoff:** this is still O(n) raw discovery, O(n) URL and canonical-key strings (not a fixed byte bound), and a single readonly scan can delay writes. No actual Android latency or heap claim. The current Games view and removal still use legacy full reads.

**Regression:** [10k fixture](../../e2e/storage-concurrency.spec.ts) seeds 9,000 raw and 1,000 80-ply analysed records. A duplicate URL has an invalid oldest candidate, two equal-time valid candidates and one newer, with an incoming different PGN. Verify selected legacy candidate, canonical new URL and old/new aliases, same-URL duplicate newly downloaded, external manual rename/flip/ply/deeper evaluation/keep and changed source after snapshot. Failed stale URL resolves only incoming canonical key. Inject quota in month two, cancel during selected write read, resume missing month twice; month one fetched once, corrupt exact-key guard leaves invalid original unchanged. Independent oracle proves 9,997 untouched existing records, 4 new games, original duplicate session byte-equivalent, no duplicate rows for aliases. Three discovery scans, 30,006 raw rows, 17 selected point reads and 12 successful writes including two manual changes; zero whole-store or unselected reads. Existing archive UI and calendar response reuse tests are separate. Local first mobile fixture passed with job-only 4.846s; synthetic host-dependent, not a device benchmark.

Production artifact fingerprint `8c8eea6037cb0d0bb44a40877fe606408557c9ee414f7c95c511e84e386da224` for 8,742 files. Compared with actual PR90 Pages ZIP: all 8,700 corpus files, CSS, worker and engines unchanged. Four JS chunk filename pairs plus index.html and sw.js differ. Self-review only; protected CI and deployment verification required.

Local browser gates: nine targeted tests mobile first (1.0m), nine desktop (58.1s), including actual archive download/analysis and calendar response reuse, queued jobs, prior 10k selected/latest/collection analysis fixtures, and new exact archive locator regression (8.9s/7.8s, job-only 4.785s/4.384s on the cloud host). No existing test or timeout changed.

Full unit suite 370/370 across 77 files (101.05s), register 91/428, eight skills, five workflow/skill checks passed. All 8,742 production file hashes unchanged after tests.
