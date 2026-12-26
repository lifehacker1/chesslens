# PERF-06 · Legacy personal library integrity baseline

Owner: dot-storage-one, model unknown (runtime label unavailable), [issue #9](https://github.com/lifehacker1/chesslens/issues/9), base `6fec6b8`. This slice is evidence and migration design only; the user approved the overall performance implementation, but this PR deliberately makes no storage schema or runtime change.

## Existing behavior to preserve

[Storage](../../src/reviewStorage.ts) opens `chesslens-reviews` at explicit version 1, with a canonical PGN key in `games` and active, previous and analysis-cache records in `sessions`. The current reader performs a full getAll, validates each record and sorts by latest session update. [Games](../../src/GamesWorkspace.tsx) then joins Play rows, filters and sorts in memory; the 30-row page is not a database page. [Archive collections](../../src/archiveLibrary.ts) use another database and can share a game across memberships. The same canonical PGN is one saved record; neither account membership nor a source URL is a replacement for that identity. Preserve separately: actual PGN, analysis options and evaluations, active ply/orientation, saved name, collection memberships, ordering, review status and progress.

The [synthetic browser fixture](../../e2e/legacy-library-parity.spec.ts) seeds the literal legacy schema without the current save helper. It gates canonical PGN and evaluation/options/ply hashes, valid-versus-physically-stored counts, deterministic ordering, open saved game and active review recovery, concurrent tabs with stale and deeper analysis, rename, membership removal, delete, different engine options, reload, and the actual Saved UI 30→31→61 boundaries, search, filtered PGN export and exact selected-ply Review handoff/return. No real account data is used. The default CI fixture is small and deterministic; optional 1k/10k runs exercise only the legacy reader oracle with four-ply synthetic scores and mixed analysis, not real game performance or an indexed reader.

## Migration decision

A sidecar in a separate IndexedDB can preserve the v1 schema, but the two databases cannot share an atomic transaction. A durable pending mutation journal would cover cooperative new writers only; an older app can rename a game with the same record count or insert/delete outside the journal. Do not claim that a count, BroadcastChannel notification, or last-write timestamp is a complete old-writer invalidation mechanism. A large sidecar in the existing sessions store is also unsafe for performance: the analysis retention operation scans that store.

Recommended next experiment: an additive, reversible metadata-only shadow index with deterministic identity, source memberships and revision tokens, populated using bounded batches from v1. Keep all authoritative reads on the legacy path while comparing the shadow index. A versioned generation and resumable checkpoint distinguish complete from partial data; never show a partial index as an empty library. Verify durable dirty-before-write and reconcile after crashes or quota failures. No automatic eviction of user saves. The old v1 app remains the rollback baseline for this shadow-only phase.

Before enabling authoritative indexed reads, decide and prove a writer compatibility protocol. An alternative is an additive metadata store in a future DB version, with transactions spanning authoritative records and metadata; explicit-version-1 clients would then fail to open, so it requires a separately deployed compatibility opener, a safe upgrade boundary, older-client handling, and a tested compatible rollback artifact. Do not increment the database version yet. No yield, stale cache flag, or separate journal alone makes two databases atomic against legacy writers. Until the boundary is solved, fall back to the legacy reader.

## Acceptance before cutover

| Scenario | Required evidence |
| --- | --- |
| 1k and 10k synthetic v1 records incl. mixed analysed/raw | Count, stable identity and ordered PGN/evaluation/options/progress hashes match; no lost or resurrected records. Separate wall-time and heap measurement from integrity. |
| Filter/sort/date/search/export and exact 30-row query | Match legacy reference incl. 30/31 and 9999/10000; inspect bounded index reads not only DOM rows. |
| Cross-tab old and new writer | Rename with unchanged count, membership union, duplicate URL/PGN, remove and delete, stale analysis, insert/update/delete while backfill runs. No partially indexed result accepted. |
| Crash or quota failure, restart/cancel/resume | Durable generation/checkpoint, old records and active review remain readable; index rebuild only derived data. |
| Old backups and rollback | Restore original saved records, evaluations/selected ply, account memberships and training progress; verify older client behavior explicitly. |

Start with the isolated small reference fixture, then opt-in 1k/10k integrity/scale fixtures. The actual migration, concurrent older-writer cutover, restart/quota fault injection, backup parity and physical Android capacity remain open. Do not mark PERF-06 complete on the basis of the small baseline.

## Executed reference evidence · 26 December 2026

Tested using the exact verified Pages artifact from 51927590912 and local source at the merge base. The browser is cloud Chromium with 390×844 touch emulation, not a physical phone. Default suite passed all three mobile checks, then all three desktop checks. The same read-only integrity oracle also passed at 1,000 and 10,000 distinct four-ply synthetic PGNs (with mixed empty/one-evaluation analysis and one intentionally invalid physical row); all ordered identities, PGN/analysis/options/selected-ply hashes, first boundary and final two record lookups, active session and raw store counts matched. Wall times for those whole test cases were 8.5 s and 43.4 s respectively, including fixture generation and seed, not startup benchmarks. No new skips or timeout overrides.

Repeat against a verified production preview using:

```sh
CHESSLENS_TEST_PREBUILT=1 npx playwright test e2e/legacy-library-parity.spec.ts --project=mobile
CHESSLENS_TEST_PREBUILT=1 npx playwright test e2e/legacy-library-parity.spec.ts --project=desktop
CHESSLENS_PARITY_RECORDS=1000 CHESSLENS_TEST_PREBUILT=1 npx playwright test e2e/legacy-library-parity.spec.ts --project=mobile --grep "legacy v1 reader"
CHESSLENS_PARITY_RECORDS=10000 CHESSLENS_TEST_PREBUILT=1 npx playwright test e2e/legacy-library-parity.spec.ts --project=mobile --grep "legacy v1 reader"
```

This is a baseline for the old reader, not migration or indexed-query acceptance. The next shadow index PR must compare the new metadata reader against this fixture and add interruption and concurrent mutation cases. Before an indexed cutover, also verify longer mixed full analyses, search/date/collection parity at scale, compatible rollback and independent review.

The next [bounded shadow experiment](library-shadow-index.md) implements a diagnostic-only metadata projection, checkpoint and page reader. It does not change authoritative storage or claim migration completion.
