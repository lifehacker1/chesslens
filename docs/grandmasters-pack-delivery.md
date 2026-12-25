# Grandmaster game-pack delivery (P1 first increment)

This increment changes **delivery**, not the chosen public games, rating/difficulty
or Review layout. The current 20-GM/100-game starter is still the source of truth.
The 1,150-game pilot is staged separately and must not silently replace it.

## Build and repository contract

- `npm run dev` and `npm run build` run `scripts/prepare-master-packs.mjs`.
  The existing independent legal replay verifier runs first; each score shard
  is checked for exact indexed membership. The starter source remains in
  `public/data/masters/` (including license notice), and old URLs remain usable.
- Generated files under `public/data/master-packs/` are ignored by Git and
  copied by Vite to Pages. A clean build is deterministic. No raw archives,
  private games, engine logs or repeated checked-in corpus copies.
- `latest.json` contains schema version 1, a content-addressed version and
  the SHA-256/decoded byte length of its manifest. Each immutable
  `versions/<version>/manifest.json` lists compatible catalogue schema,
  license, player and game counts, full index, group index, notice and game
  shard descriptors (including game counts). Version is SHA-256 of the
  deterministic manifest metadata before adding the version field.
- Each version is immutable; conflicting files fail rather than being
  overwritten. Publish the pointer last using an atomic rename. Every game
  shard is at most 150 KiB uncompressed. The starter index is capped at
  200 KiB compressed and 4 MiB decoded. The manifest/pointer also have
  independent browser bounds.
- `groups.json` provides canonical ID associations by player, year, month
  and event, newest civil date then ID. It does not duplicate game bodies.
  The first slice retains the starter's small combined index; the group
  index is generated, not yet fetched/rendered as separate pages. Before
  the 10k scale, partition actual index pages, not just the associations.
  Current data has precise dates; partial and unknown dates remain a separate
  schema/ingestion task.

To produce an experimental release without writing **any** public files:

```sh
node scripts/prepare-master-packs.mjs \
  --source=/path/to/verified/staged-corpus \
  --output=/path/to/staged-pack-output
```

Both arguments are required. Staged output inside public is rejected.
Do not copy the pilot into the public starter. Retain the original notice,
source and source checksum/ingestion report.

## App loading and recovery

The existing Learn → Grand Masters → Current players entry opens the small
latest pointer, manifest and starter index. It downloads only the selected
game's event shard; no model or bulk PGN is bundled. The app validates schema,
bounded decoded bytes, exact SHA-256, counts, player references, civil dates
and exact shard membership before use/caching. Legal score replay is also
verified during the production build. The checksum protects consistency
with the trusted same-origin publication; it is not a digital signature.

The service worker expressly bypasses the new pack route. The loader's
dedicated Cache Storage namespace is the only persistent copy of verified
downloaded public files; it is independent of private progress/backups
and app-shell cache upgrades. The verified manifest and index must be
stored before the saved catalogue pointer is updated. Network, malformed
pointer or bad index failures fall back to the previously verified cached
catalogue, shown as saved/latest unavailable. A corrupt selected score
never opens a board or replaces valid bytes; Retry requests it again.
The viewed score can be replayed offline after reload if its verified bytes
and catalogue are retained. Cancellation prevents stale content from
switching the selected board on navigation.

At the first increment this was **not full pack pinning**: there was no explicit Download/Update/Remove
UI yet, quota/eviction handling is best-effort, and a new valid catalogue
may reference a score not yet downloaded. Previous immutable copies are
not removed locally, but there is not yet a version selector/retention
policy for multiple releases. A fresh offline visit to a never-loaded game
may require connectivity. Explicit selected-player/month/event downloads,
complete-pack activation and version retention, offline-first recovery UI,
shared dependency removal, and the actual 100→1,150 public expansion remain
subsequent steps.

## Evidence (25 December 2026 IST)

| Release | Games / GMs / shards | Pointer / manifest | Decoded index / gzip estimate | Group index | Largest score shard |
| --- | --- | --- | --- | --- | --- |
| Starter | 100 / 20 / 11 | 222 / 3,047 bytes | 48,288 / 6,267 bytes | 5,376 bytes | 48,813 bytes |
| November pilot (staged only) | 1,150 / 67 / 48 | 222 / 11,588 bytes | 584,965 / 55,883 bytes | 59,989 bytes | 126,094 bytes |

Starter version `53f619c6f3055aee10c9a13ebc6c32923e2a7107476b3f8b72876d9fcd390ea3`.
Pilot version `cd8a0f9798e9f8bd57f38b0f64c8bf5d8417b13478fc3b6809039e3c86c82645`.
The verified pilot was independently replayed and repackaged from the
checksum-pinned staged corpus. All manifest/member SHA-256 and byte
lengths, globally distinct score IDs, player/year/month/event membership,
and descending date order were independently rechecked (67 player groups,
1 year, 2 months, 43 event groups). It remains outside the published app.
No claims of 50 curated games or a named bot follow from these counts.

Mobile-browser checks ran first: the existing current player search,
on-demand single shard, WC dates, distinct labels and exact Review handoff,
plus a same-size corrupt score response (blocked before cache), successful
retry, corrupt latest pointer (saved catalogue retained), and offline reload
and exact-ply Review passed. A separate touch-emulated check at 360×640,
407×904 and 844×390 confirmed positive board dimensions and exact ply 2
handoff; board widths 270, 361 and 440 CSS px respectively. Phone 390×844
was the primary Playwright run. Physical Android acceptance remains separate.

Local final verification: 196 unit tests (42 files), production build, five focused mobile Playwright cases followed by five focused desktop cases passed. The separate generator test also covers deterministic rebuild, immutable conflicts and pointer preservation. [Release 51673345806](https://github.com/lifehacker1/chesslens/actions/runs/51673345806) passed 196 unit tests, 160 mobile first, 157 desktop and 3 existing skips; live JS/CSS and actual 100-game manifest/index, notice and selected shard bytes were independently fetched and verified.

## Explicit player downloads (second increment)

A selected player now offers a shared secondary **Download for offline**
action next to the number of games and rounded decoded score-file size.
The size covers the unique event shards required by the player, including
scores shared with other players; already verified files need not be
transferred again. It is not a transfer/billing estimate.

- Determine required shards from the current verified index; no bulk
  catalogue or all-player score fetch. Download sequentially, validate
  exact bytes, SHA-256 and membership, and recheck that all dependencies
  are present before saving a small versioned player-pin record to the
  same public Cache Storage namespace. No duplicate game bodies in a
  metadata store; proof of completion is the saved record and verified
  manifest/index/shards. Repair a missing catalogue pointer only after
  verifying those dependencies. A different valid saved version must
  not be overwritten by a player download.
- Cancel interrupts active/waiting downloads and preserves already
  verified partial files for retry. Corrupt responses or refused quota
  writes never mark an incomplete pin ready. On reopening, reverify the
  saved record and required files; storage eviction or corruption shows
  Download incomplete and Retry/Remove. Browser storage remains evictable.
- Web Locks serialize explicit player download, status verification and
  removal across tabs. Browsers without Cache Storage or Web Locks can
  still browse when online, but the explicit offline action reports
  unavailable rather than falsely promising persistence.
- Remove deletes the selected player's pin, then only its unreferenced
  score shards. Other same-version player pins retain shared shards.
  Unexpected pin metadata prevents deleting score files (fail closed).
  Catalogue/manifest and unrelated viewed files are unaffected; private
  games, preferences and backups use different stores.
- No new top-level navigation, board, dock behavior or theme. The
  download action lives with the existing profile's FIDE/rating metadata;
  one compact action group, with status text only when useful. Browser
  Back or tab navigation aborts an unfinished download. The selected
  game/review path is unchanged.

At the second increment, scope was **player-level pins for the active catalogue version**.
A month/event selector, selecting or updating an older saved catalogue
version, storage management for unpinned partial files, and exposing the
separate 1,150-game opt-in release were follow-on work. A newer
valid catalogue could keep older pin files intact but the second increment did not yet offer
a way to reopen those versions in the app. Do not present this as fully
implemented multi-version pack management or 1,150 live games.

### Mobile-first verification

Baseline from `6b31218` captured at 360×640 / 390×844 / 407×904
before placing the new control. The existing FIDE link and game rows are
unchanged; only the compact secondary download action and status were
added. Touch-emulated screenshot inspection and tap checks at 360×640,
390×844, 407×904 and landscape 844×390 measured the download action at
183×44 CSS px, confirmed positive/in-viewport hit geometry, completed a
Carlsen pack, and opened the same game at ply 2 in Review. Dock behavior
was unchanged. Screenshots use the public GM starter score, no user data.

Local production build and 197 unit tests (42 files) passed. Six
focused mobile Playwright cases passed first, including the new
Caruana/Carlsen overlap scenario: cancel waiting second shard, reject
same-size altered score, reject a pin quota-write failure, reconstruct
missing saved pointer after verification, retry, deduplicate a common
finals shard, simulate exclusive shard eviction, repair, remove only
exclusive semifinals, retain Carlsen's shared finals, offline reload
and exact-ply Review. Physical Android remains a separate gate.

The same six focused desktop Playwright cases passed after the mobile checks. [Release 51676350871](https://github.com/lifehacker1/chesslens/actions/runs/51676350871) then passed 197 unit, 161 mobile first, 158 desktop and 3 existing skips. Deployed JS/CSS and the starter pointer/index were verified by HTTP. Direct live Chromium networking returned ERR_EMPTY_RESPONSE, so live phone-browser smoke was not established; the local production browser checks did pass.

## Separate expanded catalogue and saved-version recovery (third increment)

The reviewed November pilot is now prepared as a separate, opt-in delivery.
The 100-score Starter remains the default, unchanged. Expanded has 1,150
distinct scores and 67 GMs within its collection; it overlaps the Starter
and the counts must not be added. These are collected, not curated highlights.

- Git stores the reviewed normalized subset as a compact, 429,952-byte
  compressed JSON envelope under [data/masters-pilot](../data/masters-pilot/README.md),
  including the exact attribution notice and 48 score shards. No raw
  broadcast archive, full ratings dump, personal games or analysis weights.
  SHA-256 `02e592fa1c73d1649ec3fff74369851c3923a1d6affb52386a591a036dd3179f`.
- The expanded build verifies the pinned compressed bytes, caps
  decompressed size, allows only expected regular-file paths, and uses a
  temporary directory, the existing legal replay verifier and immutable
  pack builder. It confirms the independently verified pilot version
  `cd8a0f9798e9f8bd57f38b0f64c8bf5d8417b13478fc3b6809039e3c86c82645`
  and writes a separate `pilot.json` pointer **last**. Starter's
  `latest.json` and previously versioned assets are not overwritten.
  Generated content is delivered statically from GitHub Pages, not
  embedded into the JS bundle or fetched from third-party APIs at runtime.
- Under Learn → Grand Masters → Current players, the compact shared
  catalogue tabs are Starter, Expanded and Downloads. Expanded is
  downloaded only when selected. The 1,150-game index is still only
  55,883 bytes gzipped; score bodies fetch selected shards on demand.
  Actual partitioned index pages and year/month/event filters remain
  scaling work, rather than fetching the entire corpus as PGNs.
- Downloads enumerates independent versioned pin records, verifies each
  immutable manifest/index reference from the local public cache, and
  reopens the saved player at precisely that version, even when both
  current pointers are unavailable. One player can have a Starter and
  Expanded download; the records and score caches are version-specific.
  The existing player action verifies complete score files on entry,
  displays incomplete/evicted status and allows retry/remove. Unreadable
  saved catalogue records are reported rather than silently treated as
  zero downloads. This does not imply a canonical cross-version dedup
  of stored bytes, or retention of obsolete server versions forever.
- Keep existing per-player download flow, game-review handoff, dock,
  theme and private storage unchanged. Per-month/event downloads,
  explicit update/migration of an old version, true index partitioning,
  additional licensed months, 100+ curated GM profiles and named-bot
  validation remain follow-ons.

### Expanded pilot verification

The production build independently replayed all 1,150 games/48 shards
and reproduced the previously verified version hash; Starter remained
at its original hash. The generated static directory for both versions
is approximately 2.6 MiB on the development filesystem. 198 unit tests
across 43 files passed, including the compressed source checksum and
exact catalogue counts. The new browser test verifies that no pilot
pointer is fetched until explicitly selected, 67 players/1,150 games,
43 Carlsen scores, only a selected score shard fetched initially,
Starter/Expanded Carlsen packs both saved, both current pointers
evicted, offline reload via Downloads, and each exact pinned version
and source game recovered through ply 2 in Review.

Seven focused mobile-browser tests passed first. Captured the unchanged
Starter list before UI edits at 360×640, 390×844 and 407×904, inspected
the matching shared catalogue switch and Expanded state, and
touch-emulated 360×640, 390×844, 407×904 and 844×390 verified all new
catalogue targets ≥44 CSS px, positive board geometry (270/344/361/440px)
and exact Review ply 2 without changing the dock. The three catalogue
choices use the existing shared TabStrip; no extra board implementation.
Physical Android remains a separate acceptance gate.

Seven focused desktop cases passed after the mobile/touch checks. Full deployment CI is pending.


### Civil date browsing

The visible game lists group the verified index by PGN year and month using its
civil date text (no browser-local timezone conversion). A single All dates
selector offers collected years/months, including the player's available
months on their profile, and composes with All games search and result filters.
Sort newest first, then canonical ID for equal dates. Pagination stays at 30
games with a repeated month heading when a page starts mid-month. Preview/Back
keeps the date filter, page and selection context; score loading, downloads and
exact-ply Review use the same immutable IDs. Changing date scope never fetches a
score shard by itself. No new dock, board or theme behavior.

Expanded catalogue includes 1,093 November and 57 October 2026 scores; Starter
includes 100 November scores. These are collection counts, not complete
calendar coverage. Schema v1 rejects unsupported and invalid dates before
publication. UI grouping has explicit partial/undated buckets for future
contracts, but does not relax the importer or invent missing dates. Event
filtering, independently fetched date partitions, and scoped offline pins are
follow-ons. GL-01 personal-game finish-time grouping is a different date contract.

Local validation against `1f8274f`: original catalogue captured before changes,
then final list/profile at 360×640, 390×844, 407×904, 844×390 and desktop.
199 unit tests (44 files); production bundle, 11 master-archive mobile browser
checks followed by all 11 desktop checks. Regression covers actual October
filter (57 scores; pages of 30 and 27), white wins (21), Jerusalem search (6),
Pia Cramling's November/October groups (4/7), saved versions, and the exact
Review position. Browser touch/viewport emulation is not physical Android
acceptance. CI and deployment are verified separately.


### Date-scoped player downloads

Selecting a civil year or month before downloading from Starter or Expanded
changes the explicit pack scope and game count. Byte estimates remain the
whole required verified score files (a multi-month event shard can contain
scores from other dates); selecting a filter alone makes no score request.
The date selector precedes the existing shared download action rather than
adding another toolbar. The action is bound to the selected scope and aborted
when the scope/player changes. Full-player pins keep their original v1 key
`pins/<version>/player-<id>.json` and absent dateScope. Scoped v1 pins use
`player-<id>-date-<YYYY[-MM]>.json` and strict matching dateScope metadata.
The immutable index validates the scope, number of games and all shard IDs
before activation. Unknown or mismatched pin metadata cannot authorize
deleting score bytes.

Downloads list each exact version/player/date scope. A scoped entry opens
only its recorded games and cannot broaden into unsaved dates; a full-player
entry can browse date filters but management still applies to the full opened
pin. Removing a full pack keeps any score file needed by scoped or other player
pins and vice versa, across the same immutable version. Existing pins and
engine/private data are not migrated or uploaded. Version updates and event
scope remain follow-ons.

Local evidence on `c579de4`: baseline Pia Cramling October filter offered
the entire 11-game pack; the adapted screen offers 7 October games and the
same 30 KiB event dependency. Before/after captures at 360×640, 390×844,
407×904, 844×390 and desktop had no horizontal overflow and 44 px download
targets. Unit suite: 202 tests across 45 files; production bundle; all 12
master archive browser cases mobile first and then 12 desktop. The real Ding
Liren 13-game full-player / 8-game October regression removed each overlapping
pack in turn, verified the remaining pinned score files and reclaimed the
full-only dependency, then reopened the scoped entry offline after deleting
latest pointers and handed the exact ply 2 to Review. Existing cancellation,
quota, corruption, eviction and old full-player/version tests still pass.
Physical Android acceptance and full successor release CI remain separate.

Date-scoped offline packs released in [Pages CI 51687827985](https://github.com/lifehacker1/chesslens/actions/runs/51687827985): 202 unit tests, 164 mobile browser checks first, 161 desktop checks and 3 existing skips. Existing 1,150-game and Starter versioned packages retained; the larger collection is a separate immutable edition.
