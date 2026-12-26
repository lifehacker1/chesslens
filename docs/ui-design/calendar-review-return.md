# GA07: exact calendar list return from Review

## Reproduction before repair

On published revision `308d7f43865681c14b5293403a59dfb270b8f720`, a synthetic
42-game archive was loaded in the real production mobile browser. Selecting
one day, the search term “Match”, Blitz and Win left 38 rows, with eight on
page 2. The selected row's Review button was fully within the viewport. On
return, the day, query, filters, page and current-review marker survived but
the row jumped **167 CSS pixels** vertically instead of retaining its original
position (a maximum six-pixel measurement tolerance was set before testing).
The old current-game locator always centered the row on return. This was not
a data-loss defect.

## Scoped repair

The same-page calendar Review handoff records the clicked game's identity,
exact source URL, account, month, day, relevant filters and row's viewport
position. After returning to the same scope and locating the correct page,
restore that row position rather than center it. The record is in memory for
one handoff, not added to backups, game data or network requests. If the
filtered game no longer exists or the scope/current Review is different,
retain the original current-game locating behavior. Other Games sources,
Recent and Saved navigation, shared dock, board and calendar data are unchanged.

The new browser regression checks selected day, original search/speed/result,
page 2, exact row identity, position within six CSS pixels, no extra archive
requests, phone sizes 360×640, 390×844, 407×904 and short landscape 844×390,
and Back focus to the previous month and year on portrait. The initial
focused repair passed at 390×844; the complete related suite and hosted
release are tracked separately. Physical Android behavior remains unverified.

## Local production validation

The full related `recent-games` and `games-tab-session` browser suite passed
16 mobile-first checks, then 16 desktop checks. The new regression passed
in 24.7 seconds on mobile (including resized portrait and landscape) and
10.6 seconds on desktop. The normal pinned production build reused the
verified 8,700-file corpus. The sorted artifact manifest before and after
browser tests was identical, SHA-256
`97378f88359c9e6e53e1010b1104979ee3d82269d479a7ca98bff32798d6d2f3`.
No test assertion or timeout in the existing suite was weakened.

All 288 distinct unit tests passed locally: the full run passed 286 and two
unchanged corpus/calibration tests exceeded their time limits under concurrent
load. Their original files were rerun independently without changing timeouts
or assertions; the corpus test passed (19.15 seconds total run) and all three
calibration tests passed (3.58 seconds total run). Artifact checks after unit
tests still matched. Full hosted deployment verification remains pending.
