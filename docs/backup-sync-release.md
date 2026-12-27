# Backup and latest-game sync release

Delivered 2026-11-01. This completes the first two workflows in Phase 2 of the delivery roadmap.

## User-facing behavior

Settings now provides a full JSON backup and a validated restore preview. Backups include saved games, saved analysis, the current review, download collection records, practice puzzles, completed lessons and supported app preferences. Restore merges games by canonical PGN and does not replace the active board. The backed-up current review is recovered into the library. Restoring preferences is optional and takes effect after reload.

Before merging, the user must download a recovery backup of this device. Repeating the same restore does not duplicate games or puzzles. Existing puzzle progress wins on duplicate IDs; lesson completions are combined. Practice records are read and merged inside the write transaction so restore does not overwrite progress saved while game restoration was running.

Latest game sync has a persistent enable/disable setting, enabled by default. Check again works with automatic sync disabled. Stop latest sync cancels an active request/analysis while retaining saved progress. A remembered Chess.com username is required. Automatic checks run once per page load and account/analysis configuration, waiting for active review/download work; enabling sync starts another check. The temporary review-latest banner remains exclusive to Games.

## Compatibility and limits

- Backup schema version 1; maximum JSON size 50 MiB. Unsupported versions, malformed analysis and unsafe engine URLs are rejected before restore writes begin.
- Legacy collection JSON exports are accepted. Imported download jobs are paused rather than automatically resumed.
- Duplicate games preserve local names and engine configuration. Compatible analysis is merged; imported analysis for other configurations uses the existing bounded recent-analysis cache.
- Custom engine registrations are included, but engine binaries and fetched-game caches are excluded. Absolute custom worker URLs must match the receiving site's origin and the worker files must still exist there.
- Backup covers explicitly supported preference keys, including the automatic-sync toggle. It is not a copy of arbitrary browser storage.
- Writes across separate databases and localStorage are not one atomic transaction. A quota/storage failure can leave a partial merge; the UI reports this and the recovery copy remains available. A repeated merge is supported.
- Web Locks serialize participating background jobs across tabs where supported. Export is not a transaction spanning every database. Other learning operations still have the previously documented concurrency limits.
- This is manual backup/restore, not cloud synchronization. Closed tabs do not fetch or analyse games.

## Acceptance and validation

- Production TypeScript/Vite build passed.
- All 93 unit tests passed. Unit coverage includes version rejection, corrupt evaluations, unsafe engines, legacy exports, sync preference round-trip and preservation of local practice progress.
- Desktop/mobile browser coverage passed for backup export into a fresh browser context, saved analysis and lesson recovery, optional preference restore, repeated merge, future-version rejection and same-origin custom engine registrations.
- Desktop/mobile sync tests passed for disabled automatic requests, manual checks, reload persistence, stopping an in-flight request, re-enabling sync and saved game results.
- Learning regression tests passed alongside the backup and sync tests (12 browser tests total). An earlier targeted run also passed latest-game banner and settings persistence coverage (10 tests total).

Next: storage usage/quota visibility and explicit retention controls, followed by opening and learning improvements.


## PERF-20 / PERF-07 — enforce the v1 byte boundary

[Issue #46](https://github.com/lifehacker1/chesslens/issues/46), dot-backup-byte (model label unavailable), base `bc8ea31`. PR #45 deployed with 799 checks; actual Pages ZIP 17989611081 and preceding ZIP compared across all 8,742 files, and 21 public URLs verified. No personal-index activation.

The existing 50 MiB limit is a file byte limit. The restore picker and Drive already check bytes, but the parser previously counted UTF-16 code units, and local full/collection JSON exports could download a multibyte file that the same app would reject. No failed user backup is known. Count UTF-8 precisely without allocating a full encoded copy (including surrogate pairs/replacement semantics), and check the actual final Blob after normalization or pretty printing. Reuse this guard for full local/collection JSON and Drive; keep PGN exports unrestricted by this JSON cap. A failed recovery attempt clears prior prepared status and leaves merge disabled until a valid recovery download; no writes, automatic deletions, increased cap or new format. Existing v1 and legacy collection formats remain supported.

**Portability boundary:** v1 includes saved games, collection records and practice/analysis progress, but not the separate calendar archive index and account-scoped source observations in IndexedDB. A new offline device restored from v1 cannot infer complete coverage or verified zero-game dates from saved games alone. Same-device calendar persistence is unchanged. A later chunked format must explicitly decide coverage portability and validate source observations (account, URL, end time, observation time and completeness), recompute local-day totals for the receiving timezone, preserve unknown vs verified empty dates and avoid account mixing. Do not copy browser cache or personal records into Git. Quota faults, incremental backup/restore, rollback and physical Android capacity tests remain before activation.

**Targeted evidence:** reduced-cap test uses the real app source with a fixture-only 12 KiB limit (production remains 50 MiB). The first fixture incorrectly started with the default demo review, which itself exceeded 12 KiB; use a distinct short persisted Review and a valid, small Telugu-named Saved game instead. The next test expected the picker wording for the parser's valid oversize rejection and exact alert text despite the Games Retry button being present; assert the actual parser error and Games alert content. Verified exact byte boundary acceptance, one-byte overrun rejection with valid JSON, small full download and legacy collection export/restoration, rejected multibyte full/collection JSONs whose JS lengths were under the cap, no download or stale recovery authorization, no collection-success notice, unchanged saved names. Mobile boundary passed 23.2s; existing full backup merged twice successfully in 1.3min on isolated recheck after one unrelated 5s background-job wait timeout; original assertion unchanged. Actual mock Drive flow passed and is not a real Google account certification. Desktop boundary 25.8s. Synthetic fixture, not a physical device/storage limit guarantee.

Production TypeScript/Vite build passed. Digest-verified actual prior Pages ZIP and new build each have 8,742 files; 8,736 common hashes exact including all 8,700 public corpus objects, CSS/engine/worker assets. Initial JS 509,271 bytes (+215), deferred Games JS 63,571 (+22); four renamed JS chunks and index/service worker change. No UI layout, board/clock/dock, engine assets, personal library schema or public packs changed.

**Remaining local/hosted gate:** all 302 unit tests passed in a single isolated run (72 files); 3 distinct mobile scenarios passed, desktop boundary and mocked Drive passed (25.8s and 58.9s). The unchanged full desktop round-trip twice reached the 120s total case deadline on this slow cloud browser, and one repeat reached the existing first-restore 5s readiness deadline while waiting for background jobs. No invalid backup or data mismatch observed. Diagnostic run with local case budget 240s and writable font cache completed all original assertions in 1.4min; no repository timeout, retry or assertion changed. Another default-budget repeat still hit that 5s wait. Require protected default-budget full hosted CI before merging; do not treat the local diagnostic as a default-gate pass. Full production artifact pre/post hashes identical, scoped format, register 91/427 and skills/tests passed.

**Next (PERF-21):** [portable chunked v2 backup contract](architecture/chunked-backup.md), planning only. The exact v1 limit remains until independent recovery and device acceptance.
