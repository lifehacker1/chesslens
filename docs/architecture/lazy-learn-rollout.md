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

| Local asset measure | Previous | Candidate |
| --- | ---: | ---: |
| Initial Review JS (raw) | 568,175 B | 509,055 B |
| Initial Review JS (Node gzip default) | 187,232 B | 169,063 B |
| Additional JS on first Games entry | 0 B | 58,620 + 919 B |
| Total release route JS, excluding workers (raw) | 1,894,624 B | 1,895,084 B |

Initial Review transfers 59,120 fewer raw JS bytes (10.4%), or 18,169 fewer gzip bytes (9.7%). These are bundle/network measurements, **not** a measured startup time improvement. Installed-shell precache still downloads all route modules; total route JS is 460 B larger. Stylesheet SHA-256 remains exactly `e75286f7f1a843e6d8421d540fd532965d269317e27c80968d1deda77a4f2355`; 8,736 common files are identical, including all 8,700 public master-pack files, engine/worker assets and CSS. Only common index.html and generated sw.js change; two prior JS chunks replaced by four. Sample 390×844 Review screenshots were pixel-identical; empty Games screenshots differed in 78/329,160 pixels, at most five RGB levels, no horizontal overflow. This is one emulated comparison, not physical Android acceptance.

**Acceptance:** production test covers cold Review no Games module, pending module request with immediate Review navigation and preserved ply, first entry and revisit one request, persisted PGN imports source, 360/390/407 portrait and short landscape overflow, failed route recovery via Review, installed shell first Games offline and no master data or Patterns worker precache. Existing Games source/calendar/Review return, persistence, unified Play identity and clock and UI layout regression suites remain required. The app still reads the legacy Saved + Play library on Games mount; this change does not promise 10k-game library latency or enable the synthetic v2 index. Next complete joined count/selection/export and real reader migration/fallback, while keeping data safety and device benchmarks explicit.

Final local candidate: 300 unit tests (71 files); 40 mobile checks (7.1 min), then 40 desktop checks (6.3 min), including three new lazy Games cases per project, lazy Learn, saved/recent source, archive/calendar and account/timezone recovery, exact Review return and game clock/identity, persistence, portrait and UI theme/landscape layout. TypeScript/build, register (91 task IDs, 427 links), skill/format/diff checks passed. All 8,742 tested artifact files match their pre-test hashes. Self-review only; protected full-suite CI and public release verification remain required.
