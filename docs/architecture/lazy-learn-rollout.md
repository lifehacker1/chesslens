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
