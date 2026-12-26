# LE13 — decoded Expanded catalogue metadata

**Scope / ownership:** [Issue #17](https://github.com/lifehacker1/chesslens/issues/17), dot-learn-one, model unknown (runtime does not disclose it), base `63065a51`. [PERF-03/04](../personal-library-capacity.md#functional-and-non-functional-requirements-register-ga11). First reversible runtime cache slice, not the whole Learn capacity programme or the personal library migration.

## Evidence and decision

The immutable V6 public catalogue has 10,729 legal unique games across 399 profiles; the existing edition-checked Cache Storage serves the disk bytes. A cold Anand profile needs four metadata pages and a score-directory index, but no game score. Concurrent date-group, list and download-plan consumers read the same player file independently. A warm profile reads, hashes and parses those same immutable bytes again. The competing explanation (eager actual PGN score loading) was not observed. No master data was requested before entering Learn.

A disposable local Chromium 158 mobile context (390×844, touch, worker enabled), exact previous Pages artifact (run 51968837920; byte-identical to PR14), three earlier samples: 366,136 declared uncompressed profile response bytes each including two copies of an 11,237-byte group, zero warm master response bodies, nine `Cache.match` attempts cold and warm (3 group, 4 page, 1 score-index, 1 pin-existence). Earlier variable cold 573–1,784 ms (median 730), warm 287–765 ms (median 368). These local response lengths are not actual internet wire bytes, and the timings are not a physical Android device benchmark.

## Implementation contract

- [Cache](../../src/masterMetadataCache.ts): session-local least-recently-used map, maximum 64 completed entries and an **8 MiB estimated decoded-data budget**. Charge each source file four times its verified byte count plus 256 bytes; actual JS heap and browser storage usage differ. Oversize entries are not retained. No persistence writes, telemetry, speculative fetch, or user game data.
- [Partition reader](../../src/masterPartitionReader.ts): opt-in only in [Expanded browsing](../../src/masterCatalogue.ts). The same session pins one verified edition; keys include path and hash. Cache only deeply frozen verified metadata pages, player groups and score-directory descriptors. Coalesce concurrent reads with a separate abort controller and per-caller cancellation; one cancelled consumer cannot terminate a remaining live consumer. All consumers cancelling disowns the result; failures never populate the map. No game-score or shard membership retained.
- Date grouping and 30-row pagination reuse the cache; broad explicit search uses raw verified page reads rather than evicting hot pages. PGNs are still requested only on selection or explicit download. Download size planning may reuse metadata, but status, pinning, removing and verifying saved editions are separate fresh sessions; even the browsing reader's pack verifier re-reads original bytes. A verified RAM object is not proof of a durable offline download.
- Leaving the mounted Current players view or switching editions drops the old browsing session; the existing durable byte cache still serves later visits across remounts. Older pin manifests and actual durable files are untouched. No personal schema, board/dock, clock, theme, CSS, shell pre-cache or engine policy change. Roll back to exact prior production artifact; no migration and no need to clear local data.

## Validation

[Cache tests](../../src/masterMetadataCache.test.mjs) and [reader tests](../../src/masterPartitionReader.test.mjs) establish bounds, immutable values, concurrent cancellation, failed reads, edition separation, actual re-verification and on-demand score reads. [Browser regression](../../e2e/master-archive.spec.ts) alternates between two 30-game pages across 20 page transitions, checks the exact labels, then reopens the same player, tests 360/390/407 portrait and 740×360 landscape, asserts no extra metadata reads or eager PGNs, and hands the exact selected ply to Review. Existing historical offline pin and lazy first-use Learn tests remain required. Run on mobile first, then desktop.

Reproduce the actual navigation baseline and candidate with [the opt-in local harness](../../benchmarks/learn-metadata-cache.mjs): `CHESSLENS_TEST_EXECUTABLE_PATH=/path/to/chromium node benchmarks/learn-metadata-cache.mjs <verified-dist> 3 <label>`. Use separate disposable contexts and idle engine/test fixtures. Record document and worker requests independently and compare declared response lengths and deterministic file reads, not real internet transfer. Keep the complete offline first-use Learn code cache even when the lazy bundle has not been evaluated.

**Remaining:** the trial weighted cache is not a measured aggregate heap limit for the whole app. Active component rows/selected game, directory indexes, broad search results, legacy catalogue and lesson state still have separate lifetimes. No guarantee for 1,000 full lessons, phone memory, or the personal 10k/25k library. Further section lazy activation, limited recently opened positions, idle/memory policy, large-study synthetic measurements and physical Android checks remain open under LE13. GA11's personal DB prototype is not activated; indexed filtering, incremental repairs, reversible fallback and independent rollout review remain open separately.

## Candidate validation (26 Dec 2026)

Exact production build succeeded; unchanged 8,700 corpus files verified (`5d9474645f07e6143046828e4dae92515d170e423ca206d2c59fca62eaee0d1e`). All 8,740 output files present. Entry size remained 567,027 B; Learn chunk 1,326,294 B (+1,778 B), identical CSS. Local focused mobile run 29/29 (master-archive and lazy-learn, one worker), including earlier standalone cache-specific mobile test; actual 360/390/407 portrait and 740×360 landscape checks passed. Desktop focused 7/8 initially: the existing V4 pin test timed out waiting for the plan region (5 s). Its trace had the correct profile rows and "Checking download size…"; player group, four metadata files, and score-index returned HTTP 200 (score-index started at 108,479 ms, 105.6 ms response, assertion ended at 110,220 ms). Controlled repeats of the same built artifact, unmodified assertions, both passed (42.9 s and 55.4 s whole-test time); mobile V4 and desktop V5 also passed. Treat as transient slow readiness, not a proof of a new UI bug or guaranteed latency. Full hosted gates still required; no assertion or timeout weakened.

Full local unit run: default parallel Vitest on the constrained cloud host had seven existing corpus/calibration/profile/replay assertions time out (six 5 s, one 30 s), with 288 passing. Re-ran the identical full suite sequentially with `vitest run src --maxWorkers=1` and unchanged timeouts: **295/295 tests, 70 files passed** (169.13 s). The expected negative corpus fixture still logs its intentionally rejected minimum game count. This supports resource contention rather than failing assertions; do not change CI worker/test policy or relax existing timeouts based on this sample.

## Matched comparative measurement

[Six raw samples](../../benchmarks/data/learn-metadata-cache/2026-12-26.jsonl): identical 390×844 touch Chromium 158, fresh disposable contexts, same local uncompressed HTTP server and worker-aware request instrumentation, three baseline then three candidate with no browser tests or engine jobs running in parallel. Review first actual next-move interaction and worker control were measured separately from data reads. Local declared lengths are not compressed wire transfer.

| Metric                                                       |           Baseline (3) |          Candidate (3) |
| ------------------------------------------------------------ | ---------------------: | ---------------------: |
| Master reads before Learn (HTTP / Cache.match)               |             0 / 0 each |             0 / 0 each |
| Catalogue navigation master response lengths                 |         165,462 B each |         165,462 B each |
| Cold Anand metadata Cache.match calls (excluding pin status) |                 8 each |                 6 each |
| Cold player-group network responses                          |                 2 each |                 1 each |
| Cold profile master response lengths                         |         366,136 B each |         354,899 B each |
| Warm profile metadata Cache.match calls                      |                 8 each |             **0 each** |
| Warm master data response lengths                            |               0 B each |               0 B each |
| Cold Review ready median (range)                             | 2,626 ms (2,350–4,374) | 2,674 ms (2,272–4,618) |
| Worker controlled median (range)                             | 2,660 ms (2,378–4,665) | 2,710 ms (2,301–4,680) |
| Learn home median (range)                                    |   1,336 ms (930–2,905) | 2,435 ms (1,766–2,467) |
| Cold profile median (range)                                  |   1,432 ms (676–1,539) | 1,592 ms (1,000–2,221) |
| Warm profile median (range)                                  |       615 ms (540–833) |       303 ms (290–845) |

Every candidate warm visit still checked the independent pin marker; that is not a metadata-cache miss. The six distinct verified metadata objects total 354,899 bytes before decode, charged 1,421,132 B (~1.36 MiB) of the proposed 8 MiB accounting budget. No eager score/member files. Warm local median fell by about half in this small sample, but ranges overlap and the cold timings were noisy (and not improved on this run). The robust improvement is eliminating all eight repeated metadata disk lookups/verification+decode operations and one duplicated cold transfer, not a startup or Android latency claim. No change to first-install service-worker pre-cache policy.
