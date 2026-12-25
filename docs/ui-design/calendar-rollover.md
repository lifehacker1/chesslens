# Activity calendar: month rollover

The persisted archive list is an observation of the Chess.com archive index,
not a guarantee it is still the latest list. Prior Refresh latest reused
the stored index and could not discover a January archive if the account
had previously generated its December history. This was source-verified,
not a report of lost user games.

Refresh latest now explicitly checks the publisher's current archive index,
validates same-account month addresses, preserves prior locally known
sources, updates the saved index, and fetches only missing/new source months
and those intersecting the latest local calendar month. The serial request
plan deduplicates each archive URL. Older unrelated completed months are
not re-fetched; a December source may be re-fetched if it intersects local
January. The calendar view and selected older months are not reset.
Index or archive-fetch failure retains saved activity, shows a refresh
incomplete/stale warning and allows retry. A successful refresh means data
currently published by Chess.com, not a guarantee of instant website
updates. No private data leaves the browser beyond normal authorized
Chess.com API requests.

Synthetic UTC+05:30 regression: December 31 at 20:00 UTC contributes one
game to January 1 local time; after the new published January archive
appears, one Refresh latest discovers the source and adds its January 1
game. A previous unrelated November source is never re-fetched. Simulated
index failure preserves the existing year count, simulated month failure
retains the refreshed count, and reload/offline January 1 retains exactly
two games without duplicate. Fixed-time test uses public synthetic fixture
only. No new UI layout, dock or board changes.

Local unit run: 280 tests passed initially; one unchanged cache-pin test
timed out at its existing five-second threshold and passed in isolation
without any timeout/assertion change. All 281 distinct unit tests thereby
passed. Normal pinned production build verified the exact 8,700-file
published corpus; the new portrait regression passed 24.6 seconds.
All 21 distinct mobile-first and all 21 distinct desktop regression checks passed clean, including the 8.4-second desktop rollover test. Exact before/after production artifact manifests match. Hosted/public verification remains pending. Physical Android remains a separate acceptance gate.
## Hosted and public verification

[Pages run 51804354144](https://github.com/lifehacker1/chesslens/actions/runs/51804354144)
for `34b626b076cec7a81d1a433b403198d51e91ac78` succeeded on 25 December 2026.
All 281 unit tests in 67 files, 185 mobile-first browser checks and 182
desktop checks (three mobile-only skips) passed. The exact reviewed 8,700-file
V6 corpus was verified and reused; the tested production artifact remained
unchanged and deployment succeeded. The publicly served JS SHA-256
`2559584a94c54372dfab0ca02ba38ffe2496c85fb987fd59913a08f2ec0c611e`
and CSS SHA-256
`1b10e0ced430fc13596451002b1f77007651219fd7032117880242799fe2b6a4`
match the tested artifact. All seven public catalogue pointers and sampled
immutable scores and profile data, including V6's Gukesh October 2023 game,
were independently verified. Real Android remains separate; GA06's undated
record versus fetched-month distinction remains an independently tracked issue.
