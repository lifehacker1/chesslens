# Portable personal backups beyond 50 MiB (PERF-21)

**Design contract, not activated.** [PERF-07 / GA11](../personal-library-capacity.md#functional-and-non-functional-requirements-register-ga11) · [issue #48](https://github.com/lifehacker1/chesslens/issues/48) · owner dot-backup-plan, model unknown (runtime label unavailable). Base `cfe53d2`. PR #47 deployed: 302 unit, 252 mobile, 249 desktop checks, 3 existing desktop skips. Pages run 52151410482 tested the actual merged artifact; ZIP 17994396504 and prior ZIP 17989611081 were digest-verified (8,742 files each, 8,736 common identical, all 8,700 corpus files preserved), and 21 public assets matched. V1 has an exact 50 MiB UTF-8 guard; no new personal-library index is active.

## 1. Problem, decision and capacity target

Current [createBackup/restoreBackup](../../src/backup.ts) collects full Saved, recent Review configurations, Play and progress arrays, serializes and reparses one JSON string, then builds a full existing-game map on restore. Merely increasing the limit magnifies copies, validation time, quota pressure and interrupted-restore risk. Indexed pagination alone does not fix backup memory. The nominal goal is 10k personal games, stress up to 25k, not a safe-device guarantee. The first v2 scope is explicit local export/merge of a complete generation; Drive and incremental chains are later.

Use a versioned manifest and bounded, independently verifiable numbered volumes. Keep v1 and legacy collection JSON import/export under their existing limit. Information stays on the user's device or in a file destination they choose; never commit personal games, analysis, archive observations, names or recovery files to Git. No automatic upload, automatic deletion, schema-authority switch or destructive rollback.

| Option | Decision |
| --- | --- |
| Raise v1 cap / one huge Blob | Reject: full-library object/string copies and single read/parse still scale with history. |
| Browser-only stream to a single file | Useful optional sink after feature detection and physical Android testing; cannot assume every mobile browser provides a writable file stream. |
| Versioned manifest + bounded volumes (uncompressed initially) | Choose as portable baseline; integrity validation and restart use the same framing regardless of eventual single-file container. |
| ZIP compression or cloud-only backup | Defer. Compression needs bounded decompression and ratio limits; a remote account must never be required for offline recovery. |

Size planning based on measured **synthetic** 80-ply raw 4.58 KB/game and analysed 46.57 KB/game (decimal KB; excludes other sections/framing): 32 MiB volumes, theoretical minimum ceiling(count × bytes/game / 33,554,432) before envelope overhead.

| Games | Raw record payload / minimum volumes | Synthetic analysed payload / minimum volumes |
| ---: | ---: | ---: |
| 1,000 | 4.58 MB / 1 | 46.57 MB / 2 |
| 5,000 | 22.90 MB / 1 | 232.85 MB / 7 |
| 10,000 | 45.80 MB / 2 | 465.70 MB / 14 |
| 25,000 | 114.50 MB / 4 | 1,164.25 MB / 35 |

Real analysis varies widely; 10k games at 50–200 KB/game can mean 500 MB–2 GB before overhead. These are sizing estimates, not disk quotas, speed guarantees or promises of 35 browser downloads. Measure actual serialized bytes and heap. Use an explicit single-volume save or optional streaming sink; no automatic multi-download storm. Support multi-select restore on mobile in bounded batches.

## 2. Proposed version-2 wire contract (fixture first)

All names, limits and framing below are proposed for deterministic tests. Do not reuse the v1 filename or silently reinterpret old JSON. Require `format: "chesslens-backup-parts"`, `version: 2`; a random export UUID and UTC creation time. Manifest contains only compact descriptors: ordered volume names, byte lengths, ordered frames, counts per section, total bytes, source consistency record, explicit included/excluded sections. Manifest is UTF-8 JSON; write it **last**, only after all frames saved and source fences rechecked. Its digest in a private local job record binds resume; it is not an authenticity signature for untrusted imported files.

- Volume names derived from UUID and strictly consecutive ordinal, e.g. `chesslens-<id>-000001.clbpart`. Manifest references names only, never URLs, directories or user names. Reject traversal, duplicate ordinal/name, missing/extra part, mixed export IDs, unknown sections/versions and unsafe numeric arithmetic; never fetch a referenced string.
- Volume is a concatenation of UTF-8 JSON frames with exact contiguous byte ranges. Descriptor has `offset`, `bytes`, `sha256` (lowercase 64 hex of actual frame bytes), global frame ordinal, section and record count. No gaps, overlaps, uncovered trailing bytes or reordered frame. Each frame envelope repeats export ID, ordinal and section and contains ordered whole logical records; record count must match descriptor. No compression, base64 or arbitrary executable data. Use Blob.slice for exact range and strict UTF-8 decoder; reject malformed UTF-8, invalid JSON, incorrect digest, invalid record, count or identity, not a best-effort subset.
- Initial proof budgets: manifest ≤2 MiB; volume ≤32 MiB; frame ≤4 MiB and at most 30 logical records (whichever comes first); ≤512 volumes, ≤8,192 frames and ≤2 GiB aggregate raw volume bytes. Safe-integer checks before any range read or allocation. Section-specific count caps and strict field validators; trial ≤25k Saved and ≤25k Play records; separate bounds for progress, collections, preferences and observations. These are **prototype admission limits**, not new user storage or product limits. A 25k heavily analysed library can exceed 2 GiB and is then explicitly unsupported in this prototype, never partially exported as complete.
- No whole-volume digest allocation: every byte belongs to exactly one hashed frame; SHA-256 per bounded frame. No arbitrary network, decompression or unbounded text split. Envelope overhead counts in byte limits. If a single existing logical record cannot fit a frame, reject the **whole** export with a clear size reason and keep v1 where it fits. Do not truncate PGNs, evaluation lines or progress. A follow-up segmented record protocol must preserve full logical identity and reconstruct under separately measured per-record budget before claiming coverage of unusually large valid v1 records.
Proposed descriptor shape (the fixture must compute real lengths and hashes, not invent a digest):

```ts
type Section =
  | "saved" | "play" | "current" | "analyses" | "collections"
  | "practice" | "scorecards" | "coach" | "coordinates" | "preferences"
  | "calendar-index" | "calendar-source";
type FrameDescriptor = {
  ordinal: number; section: Section; offset: number; bytes: number;
  records: number; sha256: string;
};
type VolumeDescriptor = {
  ordinal: number; name: string; bytes: number; frames: FrameDescriptor[];
};
type Manifest = {
  format: "chesslens-backup-parts"; version: 2; id: string; createdAt: string;
  volumes: VolumeDescriptor[]; totalBytes: number;
  counts: Partial<Record<Section, number>>;
  included: Section[]; excluded: Section[];
  consistency: { captureStartedAt: string; captureEndedAt: string;
    sources: Array<{ section: Section; observedRevision: string }> };
};
type FrameEnvelope = {
  id: string; ordinal: number; section: Section; records: unknown[];
};
```

Ordinals are one-based and consecutive globally for frames, per export for volumes; offset is zero-based per volume. Non-empty frames/volumes only; zero-record sections are listed explicitly and have no frame. Counts sum exactly from descriptors and records; omitted sections are not equivalent to empty. The envelope uses the same section-local canonical order across frames; codec validates per-section key monotonicity and bounded record shape in the next slice. Consistency evidence must be compact opaque revision/digest, never personal content. The fixture initially represents only the sections it can actually certify.

Keep memory bounded by one active frame, one current volume sink and a 30-row source batch, plus deliberately measured metadata, rather than all exported records. Even 30 full analysis-heavy records can exceed the frame budget: release each raw payload promptly, use single-record reads when necessary, and measure peak decoded heap separately from raw bytes. Target ≤16 MiB incremental decoded working set for typical fixtures, not a guarantee; browsers can copy Blobs and JSON parse trees. If a portable sink needs a 32 MiB Blob, measure that separately and release it before preparing the next volume. Never build a 2 GiB Blob on mobile.

## 3. Source consistency and scope

Use existing validated data and merge contracts, not derived labels or the staged list index. [readLegacyGameBatch](../../src/reviewStorage.ts) supports ≤30 legacy primary-key records; [readLibraryRevision](../../src/reviewStorage.ts) is an opaque Saved mutation fence, not a complete cross-database snapshot. [listPlaySessions](../../src/playStorage.ts) and recent configurations currently read whole stores; add bounded key cursors and compatible versioned source fences in separate slices. V1 [withBackgroundJob](../../src/backgroundJobs.ts) locks participating jobs across tabs, but does not serialize all user edits/older clients. A new exporter must document real coverage and recheck each source revision or canonical content fingerprint before manifest completion. If a missing fence, unsupported schema, old writer, mutation or invalid original prevents certification, cancel/restart, do not mark an incoherent or partial export complete. Do not promise cross-store atomicity. Source generations are independent, with a recorded capture interval and per-store evidence; any source that cannot meet the gate is explicitly unsupported until implemented.

| Section | Source / identity and recovery rule |
| --- | --- |
| Saved games | Canonical PGN identity (derive and cross-check, never trust imported id); preserve names, membership, source URL/date/speed, download flag, engine settings, exact ply/branch/evaluations. Hash compact identity only for ordering/lookup, not as the sole authority. |
| Play | Validated session ID, moves, initial position, clock checkpoint, state/result, source and revision; preserve local existing ID like v1; do not invent timing or merge a distinct game by position alone. |
| Current Review and recent configurations | Exact existing validated Review/session, engine+options, compatible analysis; restore current into saved library per v1, not replace receiving active board. Keep recent configurations under explicit existing retention. |
| Progress and groups | Validated collection identity, archive URLs, completed months, paused jobs; practice, scorecards, coach attempts, coordinates and lessons merge idempotently by stable IDs; optional supported preferences only. |
| Calendar observations | Include only in a separately validated portable extension, with explicit account scope, index/source URL, original observedAt, record URL/end_time and invalid count. Recompute receiving timezone; retain newer observations and don't replace known complete with partial. |
| Excluded | Engines, service worker caches, downloaded public packs, raw fetched PGN caches, auth tokens, arbitrary localStorage and derived metadata/index/journal. Rebuild derived data. |

The existing v1 calendar boundary is explicit in [backup release notes](../backup-sync-release.md#perf-20--perf-07--enforce-the-v1-byte-boundary). [Calendar storage](../../src/calendarActivityStore.ts) validates account/archive paths and has newest/complete-over-partial behavior. An import must preserve observedAt (existing storeCalendarIndex creates a new timestamp, so add a deliberately validated import helper); a verified empty day must remain empty, an unobserved/invalid day remains unknown, account/timezone changes cannot mix evidence. Do not derive complete history from partial Saved data or serialize precomputed timezone counts.

## 4. Export, preflight, recovery, resume and merge

1. **Plan:** show scope, estimated bytes, number of volumes, available storage estimate if supported and actual destination limitations. Estimates may be unknown. Do not attempt to reserve a universal quota; budget temporary bytes separately, stop safely if estimate/quota changes. Ask the user for explicit export/sink and calendar account selection. No automatic cloud or directory access.
2. **Export:** bounded read/validate/hash/write, check generation at batch boundaries, checkpoint only certified frames and output byte counters. Files alone without last manifest are incomplete. A canceled job can resume only after reselecting previous saved parts, verifying every prior frame, same source generation and no changed/missing files; otherwise create a new export ID. Never silently label old outputs complete or delete user files.
3. **Restore preflight:** select manifest and all required parts; validate manifest admission limits before reads. Two-pass bounded scan: verify every frame hash, encoding and schema/identity, exact counts, duplicate keys and cross-section relationships, no writes to user stores. Maintain compact keys or a quota-bounded temporary ID store; no full decoded records retained. Show differences (add/keep/conflict), required temporary storage and preferences/calendar selection. Any missing/corrupt/oversize frame or unknown version yields no merge. If selected Files cannot persist across reload, ask to reselect, not re-download from the network.
4. **Recovery before writes:** require a complete validated recovery copy of destination (v1 if fits, v2 otherwise). Do not authorize merge on prepared/partial manifest, failed/canceled export or a stale destination revision. Verify destination generation immediately before apply. A low-quota device unable to make recovery is blocked from merge; never waive it or delete data to make room.
5. **Apply:** re-read and re-hash each frame immediately before writing (external file could change). Merge with per-key current local values inside atomic transactions where possible: preserve local names/options/Play IDs and newer concurrent progress, union collection memberships without duplicating; match v1 analysis compatibility. Never overwrite a newly renamed/deleted record via stale whole-library map; coordinate incompatible writers and abort/re-preview on observed conflict. Per-batch checkpoints record validated manifest digest, frame ordinal and operation IDs only after successful commit. Where cross-store atomicity is unavailable, make each operation replay-safe and verify outcomes before marking complete, including quota failure after one store commits.
6. **Cancel/restart/rollback:** preflight cancellation has zero user-store writes. After apply starts, cancellation can leave explicitly disclosed partial merge; keep recovery copy unchanged, checkpoint and show exact status. Resume from same manifest with source/target revalidation, idempotent operations and no duplicate plays, games, attempts or coverage; rerun missing frame after interrupted transaction. Rollback is compatibility/return to original reader first, not automatically deleting newly restored or newly played games. Test explicit recovery on a fresh isolated device and reviewed selective repair; do not claim a cross-database atomic undo.
7. **Next generation/delta:** ship verified full generation first; later deltas reference exact base manifest hash, ordered generation and per-record identity/change/tombstone. To reconstruct a source snapshot, require base and all deltas; tombstones only affect reconstructed source, **not** automatic deletion from the receiving personal library. Compaction and pruning are explicit user controls, never memory-cache eviction of Saved games.

## 5. Acceptance and delivery order (no activation)

| Slice | Deliverable / acceptance |
| --- | --- |
| A — fixture codec | Strict manifest and exact UTF-8 frame encoder/validator with deterministic small caps, malformed/missing/duplicate/foreign part and >limit attack fixtures; bounded slices, no all-volume parse; no production import. |
| B — export source adapters | Bounded Saved/Play/Review/progress/calendar cursors and compatible revision fences. 1k/5k/10k/25k raw and analysed separate, source count, identity, selected ply, membership, analysis digest and exact parts match legacy oracle. Concurrent rename/delete/insert and interrupted frame invalidates or resumes only known generation. |
| C — complete preflight + sinks | Local file selection on mobile, multi-part/manual volume and optional verified streaming sink; verify all before any user-data write; show exact conflicts, missing pieces, quota estimates, cancellation, offline and resume. |
| D — restore parity and fault injection | Fresh destination roundtrip, existing conflicts, repeated import, per-store failures/quota before and during commit, cancel before writes and partial apply/restart/recovery. Current Review/Play/board/dock/lessons/account calendar state exact; unknown/verified empty proof. Old v1/legacy acceptance, invalid/corrupt/future rejected. |
| E — incremental and release gate | Explicit delta reconstruction, portable recovery, independent storage reviewer and physical Android tests. Only then consider guarded limited indexed read activation; separate rollback/backup review and user-visible capacity claims. |

Mobile primary: 360×640, 390×844, 407×904 portrait; 740×360 landscape, then desktop. Real Android (touch/PWA/file picker/rotation/storage pressure, background or resumed restore) separate. For each synthetic size/type sample record actual bytes/export and preflight/restore times, peak JS heap and retained memory, IndexedDB/temp delta, per-frame and per-transaction max records, cancellation latency and quota failure. Run cold/warm at least 3 repetitions; publish median/range and fixture details, not a universal device quota. Do not use user's actual records; test only synthetic named data. Keep UI Review design/dock and clocks unchanged. Existing protected checks remain unchanged.

**Handoff:** PERF-21 is requirements only. Next A (fixture codec) on freshly fetched base, no production adapter/format writes. Require independent storage review and real Android before any production rollout. This contract narrows PERF-07 without marking it complete; do not raise v1 cap.

### PERF-22 — fixture codec (slice A)

[Issue #50](https://github.com/lifehacker1/chesslens/issues/50), dot-backup-codec / unknown, base `aca0af6`. The test-only [codec](../../src/backupPartsPrototype.ts) and [tests](../../src/backupPartsPrototype.test.ts) implement exact UTF-8 frame and manifest encoding, strict parsed field sets, complete descriptor/part admission before frame reads, bounded Blob slices, SHA-256, per-section monotonic fixture keys, count checks and abort checks between reads/digest operations. Only synthetic `saved` and `play` objects with `{key,payload}` are admitted; all other sections must be explicitly excluded. This is **not** a real game, analysis, or Play session validator. UUIDv4, canonical UTC timestamps, ASCII compact keys/revisions, no BOM and no compression. The decoder uses native JSON.parse (not a canonical JSON or duplicate-property scanner); hashes prove exact bytes, not authenticity.

35 targeted tests passed, including malformed UTF-8/JSON with recomputed hashes, tampering, reordered/gapped/overlapping frames, missing/foreign/duplicate/swapped parts, safe size/count limits, cross-frame duplicate key, and cancellation before a second read. A synthetic 10,000-record workload (6,144 ASCII payload bytes each; not real chess analysis) spans two volumes above the former 50 MiB limit, 334 frames, each decoded read under 200 KiB, zero whole-volume reads. This is a Node test with retained input Blobs, not an export sink, peak heap, device quota or Android performance measurement. The encoder accepts one caller-supplied batch; an actual bounded source/volume writer, real source revision fences, complete schema validators, recovery/restore, quota fault injection and independent Android acceptance remain next. There is no production import, user-store write, authority switch, or v1 cap change.

Candidate TypeScript/build passed; all 8,742 built files match the digest-verified deployed PR #49 ZIP 17997830316 (all 8,700 corpus files unchanged). Local register, skill and worktree checks passed. Full mobile-first/desktop hosted gates remain mandatory before merge; no local UI result is asserted for this test-only slice. Self-review only.

### PERF-23 — Saved source fence and loss check (first B slice)

[Issue #52](https://github.com/lifehacker1/chesslens/issues/52), dot-backup-saved-source / unknown, base `18abb285`. PR #51 verified deployed: 838 checks, all 8,742 release files and 21 public URLs matched prior release. This [prototype](../../src/backupSavedSourcePrototype.ts) accepts an already-open isolated compatible review DB, reads the existing revision marker and at most one **raw** Saved value per readonly transaction, and checks the marker again before each subsequent value (including after the final consumer call). The existing index cursor normalizes session fields and silently skips invalid records, which is useful for display but insufficient to certify a complete archive. This adapter rejects a missing/changed marker, noncanonical key, corrupt record, lossy normalization, byte/count limits, cancellation and consumer failures. It returns proof only after all provisional consumers have returned and the final fence holds. No file writer, recovery authorization, user-store write, schema change or production import.

The [unit coverage](../../src/backupSavedSourcePrototype.test.ts) checks full populated game/analysis/branch/selection metadata against the existing v1 parser one record at a time. The only explicitly accepted normalization is pause running and absent legacy defaults (collections, downloadOnly, filters, cpuMode); JSON-optional undefined fields use existing JSON semantics. Unknown or changed top-level fields and lossy V1 repairs are rejected. Non-JSON/cyclic/deep/oversize input is unsupported. This is v1 parity, not a complete new independent chess/analysis validator. Raw record and normalized record are each capped at 4 MiB before eventual frame envelope overhead; source limits 25k records/2 GiB are admission only. The DB must materialize a single logical record before its size is known; no bounded-heap guarantee for a huge original.

[Isolated browser fixture](../../e2e/backup-saved-source.spec.ts): 65 real-schema synthetic Saved records from the existing writer, exact canonical identity/fields/order against legacy normalized oracle, 66 cursor opens (including EOF), zero cursor continuations, zero whole-library reads/writes in the proof. Mutating via real save/rename, insertion during final consume, and deletion changes the fence and rejects completion; malformed original ply, missing revision, consumer failure, cancel and tiny byte cap also reject. Local phone-sized Chromium mobile then desktop passed. This is not the user's database or a physical Android test. Existing marker cannot detect an old writer bypassing it; it only proves participating current-writer generations and cannot guarantee post-return immutability. Require controlled writer compatibility, final source fence across all participating sources, real wire-record schemas/sink, restore/quota and independent device testing before any activation. Next slice: real Saved wire framing and bounded source-to-frame writer, then Play/progress/calendar fences.
