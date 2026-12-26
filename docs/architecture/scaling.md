# Scaling ChessLens without losing game history

Decision state — planning only. [Capacity measurements and PERF requirements](../personal-library-capacity.md) own benchmark definitions. [Master tasks](../MASTER-TODO.md) own implementation status. [Workflow](../development/workflow.md) governs assignments. No storage migration, engine change or new capacity guarantee is authorized by this design.

## Findings and target flow

The [recorded mobile emulation](../personal-library-capacity.md#measured-baseline--26-december-2026) at 3503ea2 took 33.63 s to open Saved for 1,000 raw games and 35.46 s for 1,000 synthetically analysed games. The analysed sample ended at 361.97 MB JS heap. This was one sample per case, with service workers blocked. Do not infer Android limits or retained memory from it.

[Storage](../../src/reviewStorage.ts) validates whole sessions. [Library refresh](../../src/useLibrary.ts) can repeat that work even though Games displays 30 rows. [Archive imports](../../src/archiveLibrary.ts) also build full maps. The duplicated PGN identity, bounded shape cache and analysis payloads increase pressure. [App startup](../../src/main.tsx) imports substantial inactive features. Preserve intentional recovery in [Learn](../../src/LearningHub.tsx), existing [Games fetch rules](../games-tab-performance.md), [calendar state](../ui-design/calendar-persistence.md) and [position practice](../learn-position-practice.md).

```mermaid
flowchart TD
  Shell[Shell and active session] --> Route[Visible route]
  Route --> Query[Scoped metadata query]
  Query --> Page[Up to 30 rows]
  Page --> Selected[Selected game or lesson]
  Selected --> Body[PGN or verified score]
  Selected --> Analysis[Analysis keyed by engine and options]
  Archive[Checkpointed download] --> Index[Personal metadata index]
  Index --> Query
  Packs[Versioned public packs] --> Query
  Body --> Board[Existing board and recovery state]
  Analysis --> Board
```

Keep personal records private. Never publish them to Git or public packs. Retain board state and lightweight preferences during lazy activation. Heavy code loads on demand with a version-compatible worker and offline recovery. Split only after measuring startup and route costs. Preserve the selected ply, scroll anchor, focus and filters outside disposable tab data.

## Data policy

| Layer | Scope and ownership | Recovery and invalidation |
| --- | --- | --- |
| Memory | Active review plus measured previous/current/next pages. Trial budget 8 MiB decoded pages across lists. | Weighted eviction excludes active user state. Key by source, account, schema or edition, query, sort, filters and cursor. Discard stale async results. |
| IndexedDB | Private game metadata, source memberships, scores, analysis, calendars and progress. | Batch updates atomically. Keep canonical identity until equivalent deduplication is proven. Incrementally update affected summaries. Never delete saves to meet cache budgets. |
| Cache Storage | Release assets, installed engines and verified public [master partitions](../../src/masterPartitionStorage.ts). | Version code and workers together. Verify checksums and support explicit pin/unpin. Maintain old pins and distinguish missing, invalid and offline. |
| Remote | Explicit refresh, permitted public packs and user-selected backup providers. | Retry with backoff and checkpoints. Preserve local access on failure. A calendar entry does not imply an installed PGN. |

Prefer active play over review and background analysis. Reuse compatible engine work by game or position, engine build, search settings and relevant history. Share a measured worker budget, yield or pause hidden batch jobs, support cancel and resume, reject writes from superseded account/job generations and measure battery and thermal effects on device. Keep automatic analysis policy intact unless changed by a separate decision.

## Migration and recovery contract

1. Establish an oracle for legacy ordering, search, filters, counts, matching URLs and PGNs, saved positions, analysis hashes and progress. Include rename, delete, duplicate memberships, adjacent dates, pages 30/31 and rows 9999/10000.
2. Add a versioned metadata sidecar behind a reversible switch. Keep the current store authoritative. Backfill in bounded idempotent transactions with a checkpoint and generation. Protect concurrent tabs against stale updates and deleted-record resurrection. Simulate interruption, quota failure, schema mismatch and rollback.
3. Compare the index against the oracle before enabling reads. On mismatch disable indexed reads and rebuild only derived records. Keep legacy data and compatible writes until independently verified restores pass. Require separate review for destructive cleanup.
4. Load analysis and PGNs only on selection or explicit jobs. Before large imports preflight per-account estimates and reserve, show partial progress, stop safely at quota and resume. Replace the [50 MiB single-file constraint](../../src/backup.ts) with a versioned manifest, ordered bounded chunks, hashes, schema and counts. Validate before applying, stage recovery, checkpoint merges, test duplicates, corrupt or missing parts, interruption, old JSON and cross-version restore. No silent upload, overwrite or eviction.

## Work packages and collision boundaries

| Phase | Parent and requirement | Owner scope and exit evidence |
| --- | --- | --- |
| 0 | OPS01 | Workflow owner. Isolated Git, attribution, templates, validation and issue handoff. |
| 1 | GA11, IF05, PERF-08 | Performance reviewer. Repeat the baseline and build synthetic equivalence fixtures. No runtime edits. |
| 2 | GA11, PERF-06 then PERF-02 | Storage owner controls schema and backfill. Library owner consumes the agreed query contract after parity and fallback pass. Verify bounded reads, stable 30-row pages, no full-record scan. |
| 3 | IF12, PERF-01 | Shell owner controls main.tsx, route activation and service worker. Verify cold/warm requests and session recovery. |
| 4 | LE13, PERF-03/04 | Learn owner controls LearningHub and adapters after shell contract. Verify 1,000 lessons, repeated visits, pins and exact Review return. Coordinate CT09 changes separately. |
| 5 | EN05, MP03, PERF-05 | Engine and Patterns owners agree on job cancellation and metadata contracts. Test UI latency while jobs run. |
| 6 | GA11, ST02, PERF-07 | Recovery owner controls backup schema and restore. Design safety in phase 2 and require recovery before destructive changes or lifting import limits. |
| 7 | IF03, PERF-08 | Independent release reviewer verifies scaling, data integrity and physical Android results. |
| 8 | Future proposals | Evaluate larger libraries, idle prefetch and other optimizations only against measured bottlenecks. |

Parallelize fixtures, shell profiling and public pack research. Serialize schema, shared UI, worker lifecycle, service worker and release metadata edits. Assign real names in issues only after claim. Example independently owned branches are `perf/library-one/gpt-6/PERF-02-index-page`, `perf/learn-one/gpt-6/LE13-lazy-catalogue` and `feature/masters-one/unknown/GM06-profile-sources`. Examples reserve no branches or agents.

## Budgets to validate

Stress targets are 10k–25k personal games, 1k–10k analysed games, 100k+ public games, 1k+ GM profiles, 10k+ each of opening variations, practice positions and exercises, and multi-year history. Validate independently.

Proposed thresholds are cold readiness under 2 s, first Saved page under 1 s, warm tab under 200 ms, cached page under 150 ms, indexed search and cached review under 300 ms each, and board input under 100 ms. Require zero unrequested engine jobs and no progressive retained heap growth over 20 round trips. Expose first 30 rows or fewer. Distinguish rendering fewer rows from reading fewer records.

Run the [opt-in benchmark](../../benchmarks/README.md) on isolated builds at 100, 500, 1k, 5k, 10k and 25k as safe. Stop at instability or the agreed limit. Repeat cold/warm at least three times. Report median, range and sample count, using p95 only with sufficient interaction samples. Include payload size, browser storage delta, long tasks, worker count, heap after idle, job contention, export and restore, browser/build identity and network state. Prioritize 360/390/407 portrait widths and physical Edge 50. Retain existing desktop regressions. Keep deterministic invariants in CI and wall-time results in device reports.

**Next slice** — GA11 baseline and parity fixtures for PERF-06. Confirm the same saved game, order and selected ply under the old reader before choosing any new identity or schema. No new database or route work is included in OPS01.
