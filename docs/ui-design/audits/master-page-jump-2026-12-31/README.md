# Direct page access in Current Masters

**GA08 / UI-05 · issue #142 · Dec 31, 2026** · owner dot-pagejump (model label unavailable).

## Baseline and decision

Verified deployed base `c89cc7e03fac19a7df51b161ce22353efdaa4939`, Pages run 52996928789,
artifact 18345280807 (ZIP SHA256
`04307f9d7c1a1ba2dac05216a30140d01409472ae3f0a90c0b556e63434f128a`). The Expanded game catalogue had 10,729 results across 358
30-game pages. Reaching row 10,000 required advancing to page 334, or 333 Next
actions; the page indicator was not interactive. The new [browser regression](../../../../e2e/master-archive.spec.ts)
failed on the actual deployed artifact at the missing Jump to page button,
after confirming the first 30 real rows. See the earlier
[ordinal audit](../master-ordinals-2026-12-31/README.md) for the number columns.

Reuse the existing pagination bar for the player directory, a selected player's
games, and all-games results. Replace the text-only count with a labelled
disclosure: tap the count, enter a page number using the numeric keyboard, then
Go. Previous/Next remain separate chevrons (same icon and touch-target pattern as
Games). No separate persistent jump panel or hundreds of dropdown options.
Blank, fractional, zero and above-bound inputs do not change the page. Escape
closes the field and restores focus. A new search/date scope discards the draft
and restarts numbering at 01. Keep the verified count and controls during
same-scope page loading, but never show stale rows or a different scope's count.

A page jump delegates to the existing directory-offset reader: no intervening
page scans and no scores loaded until a game is opened. This is not a personal
library storage migration. No board, dock, engine, pack, or schema change.

## Verification

[Matched before/after and expanded control](comparison.jpg).

- Actual Expanded page 334 spans rows 9991–10020, including 9999→10000.
  Its three intersecting metadata partitions are July p001, July p002 and
  June p001; the browser regression checks only these requested paths before
  opening a score. Page 358 ends at 10,729, with Next disabled.
- Return from a game at ordinal 10,000 must retain that row's accessible
  identity and page. Date filtering must reset the page and bound the jump to
  the filtered total. The same control supports the 399-player directory and
  Anand's 90-game player scope.
- The new mobile check covers 360×640, 390×844, 407×904, then 844×390;
  200% root text and actual centre hit targets; focus, input bounds and Escape.
  The matched captures use synthetic browser Chromium, Obsidian Jade, 390×844
  CSS pixels at DPR 1. Only public catalogue game names appear.

Physical Android/IME, other Games lists, theme switching and independent
screen-reader use remain separate. Revert the scoped PR if a pager regression
appears; stored data and the selected source score format are unchanged.

Local candidate: verified corpus reused (8,700 pack files); TypeScript and
production build passed; 464 unit tests across 92 files, five targeted mobile
checks followed by the same five on desktop, 101 register entries/488 file
references, eight skills and three worktree helper checks passed. The new
regression also passed the direct page request-count assertion. The production
bundle contains 8,743 files, fingerprint
`89ee569a85fb99fbae5a11c26165d0e4acedd7aa6d20d8dd489dd7739543a3bc`;
only the six hashed JS/CSS assets and index/service-worker references differ
from the verified base. Initial JS size remains 502,587 bytes. Hosted tests and
actual Pages publication are separate release gates.
