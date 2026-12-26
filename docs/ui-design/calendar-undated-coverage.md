# GA06: archive retrieval and date placement

The calendar now distinguishes whether the required listed archive sources
were fetched and valid from whether each game has a usable local finish
date. A complete archive containing an undated game is not a missing
download. In the year summary and month tile, dated and unplaced games
are distinguished. Load year is offered only while source coverage is
missing or invalid; a genuine Refresh latest can repair a later timestamp.
A source failure still allows the appropriate retry. No daily count is
invented for an unplaced game; known dated counts are lower bounds and
unknown days remain marked with a question mark. The month status
“Complete archive fetch” describes retrieval, not complete day placement.
Offline saved activity retains the unplaced-record disclosure. Existing
account partitioning, persisted compact records, raw scores, filters,
day selection and the dock are unchanged.

## Local acceptance, 25 December 2026

Base `8fcba956cf6404059a5a923de52b811b047c4cd2`. The exact staged
source-and-test tree `1b36160546ce455183b827dd1cba31ae82a68516` passed
all 283 distinct unit tests (281 initial passes; the two unchanged
30-second and 5-second existing corpus tests timed out during concurrent
work and then passed isolated in 28.12 and 2.92 seconds).
No assertions or timeouts changed. The reconstructed checkout after the
cloud environment resumed matched both the exact source tree and
normal pinned production artifact SHA-256 manifest
`6b856a11c1646afae065b62b2b6785ed0f885e2bbc594a4b84b7a24686520874`.
The exact 8,700-file immutable V6 catalogue was verified and reused
from the previous successful Pages artifact.

All 22 mobile-first and 22 desktop browser checks passed on that
production artifact: recent games, game-source session, persistence,
and portrait-layout suites. The new mixed-date fixture ran at 360×640,
390×844, 407×904 and 844×390 CSS pixels; it exercises mixed and all-undated
months, accurate year counts, unknown days, full export, day filtering,
offline reload without repeat requests, and a genuine refreshed timestamp.
Existing partial adjacent-source retries, timezone boundary, saved archive
reuse and rollover coverage also passed. The focused new browser test
passed in 36.9 seconds mobile and 16.2 seconds desktop (both within the
unchanged timeout). The before/after tested production manifest matched
byte for byte. Hosted deployment/public verification passed below;
physical Android remains a separate gate.

## Hosted and public verification

[Pages run 51820887308](https://github.com/lifehacker1/chesslens/actions/runs/51820887308)
for `12de8c2050964b7d07ba307486e7d2cc0b281ed1` succeeded on 25 December
2026. All 283 units in 68 files passed, followed by 187 mobile-first
and 184 desktop browser checks (three mobile-only skips), exact tested
artifact comparison and deployment. The verified 8,700-file V6 catalogue
was reused. Independently fetched public JavaScript SHA-256
`051bb558456f00aa3e52714f045c82b6ed61c70c162e913861424a3dae45a032`
and CSS SHA-256
`ecfcd5f3704bcedd53d971d4905c0c8cd63f2d2d035c1e26b3bec9827e48d5c1`
matched the tested artifact. All seven catalogue pointers and sampled
immutable score and profile references across editions were verified,
including V6 Anand, Carlsen and Gukesh. The V6 sample was retried after
a transient network timeout and passed separately.
