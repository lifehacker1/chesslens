# Current Masters result-wide ordinal alignment (GA08)

**Owner:** dot-ordinal / implementation / model unknown (runtime label undisclosed). Base `cba804ebb756ae338616432f3bb5efb9b3df0e52`; [issue #140](https://github.com/lifehacker1/chesslens/issues/140). See the [shared numbered-list contract](../../numbered-lists.md). Scope is the existing Current players catalogue only; no new data or navigation, CSS, theme, dock, engine, cache, schema or game identity changes.

## Reproduction and decision

The verified main Pages artifact (run 52981661331, 8,743 files, SHA-256 ZIP `7d1c2635c0438a3795cfe7e677fdd9d6e98007d6a7600ff83b4ddfdf30b7ccfe`) passed 1,080 release checks. In Learn → Grand Masters → Current players → Expanded, the first 30 of 399 players each used 2ch instead of the expected 3ch. The first 30 of 10,729 games likewise used 2ch instead of 5ch, so later rows would shift the text column as digit counts increase. The new regression fails on the unmodified actual release (2ch vs 3ch). No clipping was reproduced on that first page.

Each CurrentMasters row now passes its actual filtered total to the existing ListNumber component. Date headings continue to consume no ordinal. Numbering restarts after filtering; the size is based on the filtered result, not the entire catalogue when a filter is applied. The display remains aria-hidden and no identity, handlers or action placement change. A narrower page-only reservation was rejected because it shifts at 99→100 and 9999→10000; the trade-off is 27px less available text width for the full 10k result set.

[Matched 390×844 comparison](comparison.jpg) (mobile Chromium, DPR 1, existing Obsidian Jade, no private data). Measurements are first full-catalogue page, representative rows; public player names/event scores are unchanged.

| Viewport / column | Before | After |
| --- | ---: | ---: |
| 360×640 row / number / copy | 314 / 30 / 232 px | 314 / 57 / 205 px |
| 390×844 row / number / copy | 344 / 30 / 262 px | 344 / 57 / 235 px |
| 407×904 row / number / copy | 361 / 30 / 279 px | 361 / 57 / 252 px |

All three widths preserve the existing row bounds; longer titles wrap downward. The automated check verifies the number, copy and chevron bounds at each width and 200% root text-size setting. It verifies 01→30→31, the same selected game when returning to page 2, the 399-player and 90-game Anand cases, and narrower date-filtered result counts. Shared component markup independently checks 09→10, 99→100 and 9999→10000 with a uniform 5ch reservation. This is not an actual navigation to the 10,000th result or physical Android acceptance.

## Verification and rollback

Local production build uses immutable reviewed corpus; targeted mobile regression, including previous metadata caching and exact page identity, passed after narrowing an ambiguous board locator to its existing exact accessible name (no runtime change or weakened assertion). All 464 unit tests in 92 files passed (1 new shared ordinal rendering check). Both targeted desktop checks passed, after the two mobile checks (one previous metadata-navigation test, one new regression). Register: 101 task IDs and 487 references; 8 skills and all 3 worktree checks passed. Candidate production fingerprint `52a382f2a4295acdbe0a87b79c0afe333e5ad515c3cbef630f46a42a1b96ee9b` across 8,743 files; only 12 JS/index/worker paths changed, all data/static/CSS and engine assets remained byte-identical; initial JS 502,587 bytes unchanged. Roll back only the scoped CurrentMasters presentation change if a real-device problem is found. GA08 remains partial for other lists, actual five-digit browser pagination, downloadable collection scale, theme switches and physical Android.
