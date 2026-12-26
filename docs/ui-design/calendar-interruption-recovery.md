# GA07: cancellation, account and timezone isolation

A synthetic two-account production-browser regression now exercises
a three-source year for account A, with the second request held until
after account B has finished loading. The first source has completed its
durable transaction before the second request begins. Cancellation retains
that completed month, leaves the remainder available for retry, and does
not create a spurious error. Changing to B shows only B's distinct year
and counts. Releasing A's cancelled response does not leak records or
change B's year. Returning to A offline restores its partial history
without network requests, and resuming online requests only the two
missing sources. The completed month and B's source are not fetched again.
Assertions include the exact source request sequence, exact index requests,
known visible counts, no stale year, and 360×640, 390×844, 407×904 and
844×390 CSS pixel overflow checks.

This is a regression test of behavior already implemented, not a new
calendar runtime feature. No product code or guard required a change.
It does not establish account-switch behavior of every view, physical
Android behavior, or scroll/filter/page/focus recovery in every
combination; GA07 remains Partial.

## Local evidence

On the verified GA06 revision `12de8c2050964b7d07ba307486e7d2cc0b281ed1`,
the new test passed on mobile (22.0 seconds) and desktop (25.8 seconds).
The normal pinned build matched the previously tested and published
artifact manifest SHA-256
`6b856a11c1646afae065b62b2b6785ed0f885e2bbc594a4b84b7a24686520874`.

The parallel coordinate-training changes arrived on main before push.
On freshly fetched revision `0951d3e13179940d889b1831c1b79d43b22f3ba8`
the same exact test was applied without runtime edits. Normal pinned
build reused the exact reviewed 8,700-file V6 catalogue. The new test
passed mobile-first (25.3 seconds) then desktop (14.0 seconds) without
changing assertions or timeouts. The full production artifact manifest
before and after the tests matched SHA-256
`46ccf4ddb505b1d94e9817565131aa453e348726ebc0ac297169f56495b461ce`.
The base revision's hosted status and any new hosted run are separately
recorded. The test is intentionally synthetic and uploads no personal data.

## Reconciliation and timezone reload · 26 December 2026

After the parallel coordinate release was repaired and its evidence landed,
the test was reapplied on `691f9c5e3de6aca48e6fd9e6ac18e8cec1cfaf60`
without changing the cancellation assertions. The fresh pinned production
build matched the deployed coordinate-repair artifact (manifest SHA-256
`b8ae96d75336f05871453dbe7fc516b359c6ed5730cf6b0bea4937d05759f767`).
Cancellation/account isolation passed mobile-first (8.2 seconds) then
desktop (9.6 seconds).

A second synthetic regression generates two UTC archive months containing
three unique games, including a duplicated late-January boundary game. The
same browser storage is reopened offline in UTC, Asia/Kolkata, then UTC.
Month totals change from January 2 / February 1 to January 1 / February 2
and back, with the year always showing three unique games. January 31 and
February 1 daily counts change with the actual zone, and a genuinely empty
day remains zero. No extra index or source requests are made. The test
asserts the browser is actually offline and checks its numeric timezone
offset after each reload. CDP network and timezone emulation are scoped to
the test page and cleared afterwards. This tests reload coercion of stored
raw finish epochs, not an OS-level live timezone switch on Android.

The new timezone test passed mobile-first (13.4 seconds) and desktop
(15.3 seconds). The full production artifact manifest was identical before
and after all four local checks. No runtime code changed; no defect was
reproduced. Hosted verification is separate. Remaining GA07 coverage is
focus, scroll, filters, page combinations and physical-device behavior.

## Hosted and public verification

The test-only revision `308d7f43865681c14b5293403a59dfb270b8f720`
passed [Pages run 51891424935](https://github.com/lifehacker1/chesslens/actions/runs/51891424935)
on 26 December: 288 unit tests, 194 mobile-first checks and 191 desktop
checks (three mobile-only skips). Both new tests passed in both projects;
the verified 8,700-file corpus pin was reused and the tested artifact
was unchanged before deployment. Public HTML referenced the exact local
JavaScript (`index-5MK8M-Pn.js`, SHA-256
`a6f7ab00a13a2f66a339bd1e4be2c4f08c779c252e6d0842872d911ee6610d10`)
and stylesheet (`index-i-5tortl.css`, SHA-256
`e75286f7f1a843e6d8421d540fd532965d269317e27c80968d1deda77a4f2355`).
All seven catalogue pointers and their referenced manifest lengths and
SHA-256 digests matched the previously verified editions. No runtime or
private data change was published by this test-only increment.
