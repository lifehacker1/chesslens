# GA07: return after completing a filtered Pending review

**Issue #144 · dot-calendar-return · model label unavailable**

## Reproduction

Actual deployed base `d10612836ba22b9122008940a6e2185056dac3c0`, Pages
run 53010352368, verified artifact 18350043252. In a synthetic Chess.com
October archive, select a day, query “Pending Match”, Blitz, Win and Pending.
The filtered view has 38 records. Open page 2 and review match 05. Complete
the real bundled Stockfish Lite battery-speed analysis; wait for all three
evaluations in the durable IndexedDB game record. Returning to Games correctly
excludes the analysed record (37 remain), but the old list showed **1–30 of
37** instead of **31–37 of 37**. The user loses their place and must find page 2
again. The browser regression failed on that exact assertion in the deployed
artifact, not on engine readiness. No game data was lost.

[Matched mobile screenshots](audits/calendar-pending-return-2026-12-31/comparison.jpg):
before reviewing ordinal 34, original return to page 1, repaired return with the
next Pending game (match 04) at ordinal 34 in the same viewport slot.
390×844 CSS-pixel Chromium touch emulation, DPR 1, default Obsidian Jade;
all accounts and opponents are synthetic.

## Repair and limits

Keep the clicked game's exact ID and URL, view scope and viewport top from the
existing [calendar Review return](calendar-review-return.md). Retain at most two
additional in-memory identities (following and preceding filtered rows).
If the original row is still visible, the existing exact-row behavior wins.
Only a same-scope Pending return where the saved review is actually complete
can use the next surviving identity, then the previous if needed. Locate its
actual page and align it with the clicked slot. If no candidate matches or
scope/current game changed, discard the anchor and use the normal locator.
No fake current-row marker, filter change, new request, schema, engine, dock,
CSS or persistent game data changes. Revert this isolated change if navigation
regresses.

## Acceptance

Two real analysis cases in [recent-games.spec.ts](../../e2e/recent-games.spec.ts):
38→37 retains page 2 and exact surviving row slot within six CSS pixels;
31→30 removes the last page and returns with the prior neighbour visible.
Both keep day/search/speed/result/status, updated count, exact durable analysis,
ordinals and two original archive requests. Clearing Pending exposes the
analysed game, whose existing current marker remains correct. Check 360×640,
390×844, 407×904 and 844×390, then desktop; retain the original exact-row and
other calendar/library tests. Actual Android browser, touch and dock behavior
remain separate.

## Local verification

Actual base failed at the missing page-2 restoration (12.2s). The corrected
production bundle passed all 18 related mobile checks first, then all 18
desktop checks (including both new cases and the unchanged exact-row case),
464 unit tests across 92 files, 101 register IDs/489 links, eight skills and
three worktree helper tests. No skip/retry/assertion relaxation. Reused the
reviewed 8,700-file master pack. Production fingerprint across 8,743 files
`af8932e0e682bd87e9456a7e29d0ce24f67aee0f8467d3b367c1b0e0ea27511e`;
only five hashed JS assets and index/service-worker references changed;
all data, CSS, static assets and engine are unchanged. Initial JS remains
502,587 bytes. Hosted protected checks and public deployment follow separately.
