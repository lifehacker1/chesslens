# Personal Chess.com library capacity and scaling

[Architecture, migration gates and delivery phases](architecture/scaling.md) · [Agent workflow](development/workflow.md) · [Master task GA11](MASTER-TODO.md#games)

## Current constraints

The saved library is different from the public, versioned grandmaster corpus.
Personal PGNs, reviews and activity stay in local browser storage unless the
player explicitly exports or backs them up. Do not commit personal data to Git.

- [`reviewStorage.ts`](../src/reviewStorage.ts) stores the canonical PGN as the
  record identity as well as the session's PGN. `listSavedGames()` uses
  `getAll()` and validates each complete session, including move history and
  analysis lines. The metadata cache is bounded by 2,000 entries and one million
  PGN characters, so a large library can churn the cache on repeat reads.
- [`useLibrary.ts`](../src/useLibrary.ts) rereads the entire saved library on
  initial mount, focus and change notifications. The Games screen renders 30
  rows at a time, but filters and sorting operate on the full in-memory list.
- [`archiveLibrary.ts`](../src/archiveLibrary.ts) downloads source months
  serially and checkpoints progress, reuses saved IDs and URLs and stores
  compact calendar metadata, but also builds maps of all saved games.
- [`StorageSettings.tsx`](../src/StorageSettings.tsx) already exposes estimated
  origin usage/quota and a persistence request. The storage count itself uses
  the whole-library read. The origin also includes engines and other caches;
  a storage quota is not a promise of fast browser processing or a guarantee
  against user deletion. [`backup.ts`](../src/backup.ts) validates JSON backups
  against a 50 MiB input-text limit; a large monolithic backup is not safe to
  assume restorable.

## Measurement protocol

The previous short-game stress result (1,000 × 10 plies, about 3.3 s library
open in mobile emulation) is recorded in
[roadmap-completion-release.md](roadmap-completion-release.md#development-machine-stress-results).
It does not establish a limit for typical longer or analysed games.

Run the opt-in [synthetic capacity harness](../benchmarks/library-capacity.mjs)
against an isolated local **production** preview, not a real account. It
creates unique legal 80-ply PGNs from 16 deterministic templates with synthetic
clock comments; analysed mode inserts plausible-sized **synthetic** evaluation
records, not real engine scores. No personal data or external requests are
used. A fresh mobile Chromium context (390×844, touch/coarse pointer) is used
for each sample; service workers are blocked to isolate game storage. The
harness records serialized bytes, approximate browser-origin storage delta,
validated cold/warm library reads, first-page readiness, search/page latency,
JS heap and long tasks. Synthetic repetition can compress more than real
records, and cloud CPU variation affects timings. Do not equate these numbers
with a physical Android device or exact on-disk game size.

```sh
npm run build
npm run preview -- --port 4211 --strictPort
# In a second terminal on the same computer:
CHESSLENS_CAPACITY_COUNTS=100,500,1000,5000 \
CHESSLENS_CAPACITY_MODE=both node benchmarks/library-capacity.mjs
```

The benchmark stops expanding a scenario after a failed sample or the chosen
latency budget. It is intentionally opt-in, not a wall-time CI pass/fail gate.
For a capacity recommendation, repeat cold and warm runs with at least three
samples, include 1k/5k/10k/25k raw histories as feasible, and independently
measure on the target physical Android phone under low storage and realistic
background conditions. Separately measure actual PGN-only and analysis payload
size distributions, exports and recovery. If a stage exceeds the budget or
memory becomes unstable, stop rather than stress a personal browser.

## Migration proposal and acceptance gates

| Stage | Scope | Evidence required before advancing |
|---|---|---|
| Baseline | Measure existing implementation and size distribution; no runtime change | Compare isolated read, UI loading, search, pagination and long tasks between raw/analysed cases. Report limitations. |
| Indexed list | Add a compact metadata/index sidecar keyed by existing canonical identity or a migration-safe stable ID; account/collection/date/review-status indices and resumable backfill | Golden equivalence for existing records, filters, ordering, page/Review return, deletion and imports. Count by index; fetch only requested page, not all PGNs/evaluations. Existing storage remains intact until verified. |
| Separate analysis | Keep PGN, metadata and engine evaluations distinct; preserve current sessions, source URL dedupe, existing backups, variation history and analysis options | Reopen every legacy record in a migration fixture, verify counts/hashes and cross-tab merge/rollback. Load analysis on demand; don't duplicate across account collections. |
| Capacity controls | Per-account byte/count estimate and download preflight; bounded transaction batches, progress/pause/resume, quota failure without data loss | Low-quota simulation, interrupted download/reopen, no silent eviction/deletion; existing Storage management and persistence controls reused. |
| Incremental backup | Export/import versioned chunks with manifest/checksums and preserve legacy JSON; never expose personal data through public repository | Completeness, deduplication, interrupted restore, corrupt chunk rejection and support for archives beyond current 50 MiB limit. |
| Release gate | 10,000 raw games per user as target; test 25,000 and design toward 100,000, with separate analysis retention | On physical phone, initially aim first page ≤3 s cold / ≤1 s warm, search ≤300 ms p95, next page ≤300 ms excluding explicit scroll, no excessive retained memory or prolonged UI stalls; revise budgets from repeat measurements. Never promise a count solely from storage quota. |

Keep the complete compact activity calendar independent of downloading all
PGNs. Analyse selected games on demand; allow an explicit background batch job
with pause and retention guidance. No automatic deletion of saved games. A
metadata migration must not change shared board/dock, layout or existing Review
behavior. Prioritize a reversible sidecar and validated fallback over a big-bang
rewrite.

## User-requested plan: lazy tabs and frequently used Learn caches

The 26 December request is **plan first**, not a runtime migration. The proposed
work is staged to avoid another broad UI migration. Current `main.tsx` eagerly
imports `LearningHub` and several large features even when that view is not
mounted. Some Learn subview state is deliberately retained while hidden to
preserve an opening session; do not replace this behavior with uncontrolled
remounts. `LearningHub` parses the current review and loads learning state;
My Patterns reads the full saved library before worker preparation. By contrast,
`CurrentMasters` already gates catalogue, page, and score fetches by visibility,
loads partitioned 30-row pages, and verifies versioned persistent packs using
`masterCatalogue`, `masterPartitionReader` and `masterPartitionStorage`. Extend
that successful pattern rather than create a second incompatible system.

| Layer | Proposed policy |
| --- | --- |
| Initial app shell | Keep navigation, preferences, active board, session recovery and lightweight summary counters ready. Split Games, Learn subviews, Patterns, Settings and other heavy features into lazy code bundles. First visit loads the chunk; HTTP/SW cache serves subsequent visits. Code chunks are release-versioned; never serve a mismatched app/worker version. |
| Active tab data | Read the minimal metadata index (counts/available dates/progress), then the first 30-row page. Query by account/player/phase/date/filter at the database or immutable pack layer. Load full PGN, analysis and lesson position only when selected. No hidden tab should trigger library/corpus reads or engine work simply because the app starts. |
| Hot RAM cache | Bounded, weighted LRU of active/previous/next pages and recently opened scores; start with 3 pages per active list, 8 MiB aggregate decoded metadata/score budget as a proposal to measure, and one active review state that is not evicted. Cache keys include data source, account, edition/schema, query, filters, page or stable cursor. Recompute only changed summaries. Release inactive decoded arrays on memory pressure or after a measured idle interval; tab navigation state survives separately. |
| Durable cache | Use IndexedDB for personal metadata/PGNs, analysis and progress; existing verified Cache Storage/partition downloads for public GM data. Keep downloaded or explicitly pinned Learn/player/year/month packs offline. Use checksums/schema/version for immutable public content; invalidate affected account/month/index slices only on relevant refresh, save, delete or analysis result. Never auto-delete private saved games or pinned study data. |
| Usage-aware prefetch | Keep a local, bounded last-used/frequency record for sections and pages, without analytics upload. Render cached content immediately; optionally prefetch **one next page or small hot metadata shard** after idle and visible conditions, only within bytes/network/storage budgets. Do not download all 1,000 games just because a tab was visited. A user who wants offline access explicitly pins a scoped pack. On constrained network, storage or active engine work, defer/cancel speculative prefetch. |
| Background jobs | Use the existing job manager/workers for parsing, index backfill, statistics, and explicitly requested batch analysis. Chunk transactions and work, persist progress, abort stale account/tab requests, and schedule background updates without blocking taps. Browser closing pauses work; no implied closed-tab execution. |
| Navigation state | Save selected tab, current lesson/PGN identity, original move/FEN/orientation, filter, page/cursor and scroll/focus as compact state. Restore on return independent of decoded cache. Active board, timer, training progress and unfinished session must not be lost when cache entries expire. Existing Review dock and shared controls remain untouched. |

### Rollout sequence

1. **Baseline / measure**: record current production bundle, initial and repeated
   validated reads, actual first page, search, pagination, memory/long tasks for
   representative history sizes; retain independent physical Android acceptance.
2. **Lazy code and visibility gates**: split one heavy Learn route at a time;
   compare initial transfer and JS evaluation, ensure opening/coach/Practice
   restoration remains identical. Add tests asserting no Learn pack/API/engine
   request when inactive. Do not split shared state or change UI styling.
3. **Indexed list sidecar**: additive versioned metadata store populated/updated
   transactionally, resumable migration with old records and legacy backups
   retained. Switch one saved-view query behind testable fallback; prove exact
   data counts, search, sort, pagination, dedupe, deleted records and review
   status transition before removing full-list reads. No big-bang migration.
4. **Bounded hot-cache / offline packs**: start from existing partitioned
   Grandmaster loader; share a cache policy across Learn tabs, with account and
   edition isolation, cancellation, byte budgets, offline pinning and no stale
   results. Cache data/code, not all mounted tab trees. Test cold/warm first
   entry, repeat visit and offline pinned/unpinned behavior.
5. **Analysis/storage and backup separation**: retain per-game analysis by engine
   configuration, separate score and analysis retrieval, incrementally export
   and validate versioned chunks beyond current 50 MiB single JSON limit,
   preflight quota and report per-account estimates. Protect user records.
6. **Release gates**: synthetic 1k/5k/10k/25k libraries and a Learn tab with
   1,000 entries; verify exact content, max 30 visible metadata rows, no full
   body fetch until selection, no extra network on warm/pinned revisits, bounded
   heap and no progressive leaks over repeated tab visits. Real Android before
   promising 10,000 smooth games. Study collections of 100k are a design target,
   not a supported count yet.

A single user's 10,000-game archive should therefore behave like one small page
of an indexed collection during ordinary browsing, not like a 10,000-record
initialization job. The same strategy applies to a heavily used Learn tab. The
proposed byte limits and speed goals are starting budgets, not measurements or
user-facing guarantees. Perform each phase in a separate tested increment,
with the repository backlog as scope control; no app runtime migration was
started in this plan.

## Measured baseline — 26 December 2026

Production revision `3503ea2dc8dcbc9811db2ff3fed2d0000dd5686d`, exact Pages
artifact from [run 51897752830](https://github.com/lifehacker1/chesslens/actions/runs/51897752830).
The downloaded artifact ZIP SHA-256 was
`86aad667160d485b4d9b49c4c4f767472be0d4ba42263531704fb4fb6ff21338`;
all 8,739 regular files reconstructed the original manifest SHA-256
`97378f88359c9e6e53e1010b1104979ee3d82269d479a7ca98bff32798d6d2f3`.
Only synthetic fixtures were inserted into fresh, isolated browser contexts.
Chromium 158, 390×844, coarse pointer/touch, no CPU throttling, service workers
blocked. Same revision source was bundled separately for direct validated
cold/warm reads; the actual production UI was then loaded in a new document.
No app changes were made.

| Games | Analysis | Record JSON MB | Cold read s | Repeated read s | Actual app → Saved first page s | Search ms | Next page ms | JS heap MB* |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | no | 0.46 | 2.87 | 0.06 | 8.44 | 169 | 920 | 21.84 |
| 500 | no | 2.29 | 9.96 | 0.39 | 15.02 | 589 | 784 | 18.58 |
| 1,000 | no | 4.58 | 15.14 | 15.51 | 33.63 | 146 | 1,023 | 25.53 |
| 100 | synthetic full | 4.66 | 1.42 | 0.12 | 5.30 | 87 | 1,068 | 21.85 |
| 500 | synthetic full | 23.29 | 10.13 | 1.96 | 13.38 | 97 | 576 | 71.02 |
| 1,000 | synthetic full | 46.57 | 44.11 | 15.61 | 35.46 | 238 | 1,831 | 361.97 |

*Heap is Chromium `Runtime.getHeapUsage().usedSize` at the end of the UI
sample, not peak, retained-only, device RAM usage, or an OS memory limit.
Page timing includes the actual UI click/scroll transition. MB in this table
is decimal serialized UTF-8 size; it is not physical database size. Actual
origin usage deltas for 1,000 records were approximately 8.86 MB raw and
10.39 MB analysed because the synthetic evaluation strings compress highly;
real engine payloads may consume substantially more storage. The raw PGNs
alone were 1.96 MB; current IDs and session records intentionally duplicate
these texts. Distinct games were verified by the actual read and UI counts.
All six samples retained the phone viewport without horizontal overflow.

At 1,000 raw games, total PGN text exceeded the one-million-character shape
cache budget. The repeated read became almost as expensive as the cold read.
At 1,000 fully analysed synthetic records the measured JS heap was about
362 MB and the longest observed UI long task was 12.1 seconds (8.8 seconds in
the raw case). This is evidence for splitting metadata and analysis and avoiding
whole-library loading, **not** a safe-device capacity certification. One initial
100-game run yielded cold UI times of 16.1 s raw and 17.8 s analysed (a
15-second exploratory stop budget), while a corrected smoke had observed
4.9 s raw before an incorrect saved-search locator stopped the harness. These
illustrate host variability, not a product defect in search. The final run
raised the exploratory stop to 60 seconds to capture all six bounded samples;
this is not an acceptable product latency. Repeat measurements and the actual
Edge 50 are required for durable performance acceptance. 5,000, 10,000 and
25,000 were not exercised yet; do not extrapolate latency or claim a safe count.

Evidence: [six complete samples](../benchmarks/data/library-capacity/2026-12-26-mobile-baseline.jsonl)
and [initial exploratory samples](../benchmarks/data/library-capacity/2026-12-26-mobile-initial.jsonl).
The original planning estimate shared with the user was 3–8 KB per raw saved
record, approximately 50–200 KB with typical analysis (variable), implying
1k raw 3–8 MB, 5k 15–40 MB, 10k 30–80 MB, or respectively 50–200 MB,
250 MB–1 GB and 500 MB–2 GB with analysis. The synthetic payload measured
4.58 KB raw and 46.57 KB with synthetic lines per record, and is not a real
analysis size distribution. At 1,000 analysed games the synthetic record JSON
alone is already close to the monolithic backup's nominal 50 MiB text ceiling.
Storage capacity is therefore not equivalent to application responsiveness or
backup safety. The initial conservative 500–1,000-game planning range is not
certified as a smooth-device limit; the observed delays justify the redesign.

## Functional and non-functional requirements register (GA11)

| ID | Priority and requirement | Verifiable acceptance |
| --- | --- | --- |
| PERF-01 | P1: startup isolation, active-tab code and data only | Production network trace shows no hidden Learn pack or full personal library fetch/parse on Review startup; compare exact existing first-launch/reopened board session and initial JS transfer before/after. |
| PERF-02 | P1: indexed saved library, true 30-row pagination | 10k synthetic records: first page requires bounded metadata reads, no full PGN/analysis `getAll()` from Games; matching source/day/date/search/filter/order/export results agree with legacy reference, including boundary 30→31 and row 9999→10000. |
| PERF-03 | P1: lazy Learn sections and frequently used pages | Route chunk fetched on first use, cached on revisits; opening a 1,000-entry Learn section only fetches index plus first page; selecting a lesson loads that lesson's score. Verify Learn → Review → Learn restores exact ply, focus, scroll, filters and progress; no change in shared board/dock. |
| PERF-04 | P2: bounded memory and durable hot/pinned cache | Weighted, bounded LRU with cache hit/miss/bytes counters locally; repeat 20 tab/page/review transitions without progressive heap growth. Pinned offline packs load without network; missing/unverified data is clearly identified; version/account change invalidates only affected cache. No user data in telemetry. |
| PERF-05 | P1: search/stats/engine jobs off interaction path | Worker or chunked indexed search uses metadata; long batch jobs yield to UI, support pause, cancel/restart, resume checkpoints, and avoid stale writes after tab/account change. Measure p95 interaction and long tasks, including with analysis active. |
| PERF-06 | P1: migration safety and data integrity | Old DB with 1k/10k fixtures, incomplete migration, simultaneous tab writes, duplicate games across accounts, delete/rename, different analysis options, interrupted app close and rollback. Compare counts, PGN hashes, evaluation hashes and progress. Keep legacy data until verified and use reversible fallback. |
| PERF-07 | P1: quota-aware downloads and backup portability | Use existing Storage management controls and add per-account estimates, preflight/reserve, graceful quota failure and resumable partial downloads. Explicit user control over offline pins/cleanup. [Versioned chunked backup contract](architecture/chunked-backup.md) defines bounded files, verification, preflight and tested restore beyond the old limit; no silent deletion or upload to public Git. |
| PERF-08 | P2: performance acceptance, real device | Repeat tests across 360/390/407 portrait and landscape, then real Android; 1k→5k→10k→25k raw plus appropriate analysed subset. Record actual app shell, first page, warm visit, search, paging, heap/long-task, backup/restore times and storage; enforce functional CI invariant while treating timings as measured device-specific budgets. Do not promise a count before passing gate. |
| PERF-09 | P1: bounded point repair of the personal index | In the explicit synthetic v2 layout only, a bounded atomic mutation journal repairs edits/deletes without full reads, preserving legacy ordering, exact selected PGN/analysis, and cursor fencing. Initial PERF-09 insert fallback is extended by PERF-14; clear/old-writer/missing journal/corruption still fall back to rebuild. Verify rollback, quota abort, cross-tab mutation and compact markers before real activation. |
| PERF-10 | P1: exact counts, selection and on-demand PGN export | Source totals use native indexed count; filtered totals and Select All Matching exhaust bounded metadata batches under one generation. Explicit selection retains legacy source order across filter/sort changes and deduplicates stable keys. Export reads only requested originals, returns exact PGN bytes, and never publishes partial output on cancel, stale revision, invalid selection or budget exhaustion. Prove 30-row boundary, sparse/empty filters and 10k synthetic library before joined Play and guarded activation. |
| PERF-11 | P1: join Saved and New Game metadata pages | Exact Play PGN review match and ChessLensId suppression across sources; retain orphan and distinct legacy Play identities. Match titles, collection, analysis status, result, clock checkpoint, filters and stable sort against legacy libraryRows. Bounded 30-row Saved batches, no original Saved reads; count and refuse over-limit Play before cloning; bind cursor to both observed source snapshots and reject stale results. Joined totals/export and real activation remain gated. |
| PERF-12 | P1: defer Games route activation | Cold Review only loads initial code; Games first entry loads its separate module; existing source, filters, clock, Review return state, CSS and installed offline first use remain unchanged. Measure actual entry bytes including shared chunks, not a claimed speedup; guard load failure and preserved Review ply. |

| PERF-13 | P1: joined counts, selection, export and selected-game identity | Joined source total, fully analysed count, time-control choices, filtered count and ordered Select All agree with legacy after suppressing duplicate Saved/Play rows. Selected order survives filter changes; exact settled Play PGN and Saved original exports, linked review identity, 30-row batch limit, Play cap and before/after snapshot checks; no partial on abort, mutation or cap. Prove fixture parity and 10k synthetic metadata traversal before any runtime reader activation. |

| PERF-14 | P1: bounded point insertion repair | Under the explicit fixture v2 layout retain new identity journal keys, native count cross-check, group sorted inserts between surviving primary-key neighbors using key-only bounded cursors and integer gaps. Existing ranks stay unchanged; insert/update/delete/locator/checkpoint journal commit atomically or fall back to derived rebuild on exhaustion, invalid/corrupt neighbor, missing history or stale mutation. v1 first and subsequent writes retain the compact token without journal reads. Verify mixed and 30-key boundary, exact joined results and 10k synthetic fixture before guarded activation. |

| PERF-15 | P1: guarded actual Games reader, PGN imports first | Inject an explicitly prepared synthetic reader only in the test App, no production flag or upgrade. Actual Games screen uses compact identity/order cache (25k cap), counts and at most 30 metadata points per page; exact selected/filtered Blob, current-review identity and on-demand open. Cancel old queries/actions; one verified point repair or legacy fallback, all mutations revalidate complete legacy source first. Verify actual Review/dock return, mobile geometry, missing/building/stale/closed fallback and 10k synthetic Saved UI. Extend to ChessLens and Chess.com Saved before independently reviewed activation. |

| PERF-16 | P1: first verified page before counts | In the test-only PGN reader, read the dense cold first page and current-review identity under a verified snapshot. Publish cards immediately, then compute exact source counts, controls and compact ordered selection under that same snapshot. No invented totals, no pagination/selection/export before counts; exact individual Review/Details remain available. A saved current review on a later page waits for its exact location; sparse filters retain the existing full summary. Cancellation or a stale provisional snapshot discards the partial list; never upgrade or rebuild in this reader. Measure first-visible vs counts-ready on 10k synthetic mobile and retain all fallback/desktop gates. |
| PERF-17 | P1: joined ChessLens staged-reader parity | Extend the dependency-injected Games reader from PGN imports to ChessLens history only. Retain exact Play and saved-review identities, including duplicated untagged Play histories, orphan ChessLens reviews, current markers and current-page location, counts/facets/filters, bounded metadata reads, exact export, Details, Resume and played-moves Review. A stale Saved/Play snapshot or ineligible clock falls back to complete legacy data before an unsafe action. Mutations continue through revalidated legacy records. Test mobile first, then desktop; production reader remains disabled; Chess.com Saved is a separate slice. |

**Original baseline scope:** requirements, documentation and the opt-in synthetic
benchmark preceded implementation. Current completed slices and outstanding gates
are tracked in the [master TODO](MASTER-TODO.md), [same-database prototype](architecture/library-index-prototype.md)
and [lazy Learn rollout](architecture/lazy-learn-rollout.md). The production personal
library index remains disabled. Continue one separately tested change at a time.
