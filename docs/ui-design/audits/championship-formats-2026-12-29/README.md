# Championship format selector — phone-first comparison

Actual unchanged prior public #110 artifact (a7e2b23785433e80a3de95d4269c1a048986e315) and candidate base 84fad0899ff6e6dc779827766f329ff6b5f4102f; #114 has no championship board or layout changes. Chromium, DPR1, Obsidian Jade app theme, Classic Green board and sculpted ChessLens pieces, synthetic fresh profile. Same Capablanca opening checkpoint, no personal records.

| Viewport | Board (both versions) | Shared controls | Primary Play y / height | Dock height | Overflow |
|---|---:|---:|---:|---:|---:|
| 360×640 | 218×218 | 44 | 470.17 / 44 | 73.69 | 0 |
| 390×844 | 344×344 | 44 | 642.59 / 44 | 64 | 0 |
| 407×904 | 361×361 | 44 | 659.59 / 44 | 64 | 0 |
| 844×390 | 440×440 | 44 | 813.19 / 44 | 46 | 0 |

[Before](before-390.png) · [After, default rapid](after-390.png) · [After, Blitz selected](after-blitz-390.png). Board, dock and primary action stay in their exact positions; the additional shared segmented control follows the existing actions. At 390 and 407 its row clears the dock; on the shortest phones scroll it into view (don't shrink the board further). Existing short-landscape lesson is scrollable; no change to its board. The compact labels distinguish all three presets and a short guidance line changes with the selected format. No new CSS, theme, dock or board renderer.

Acceptance: existing 15+10 flow, new 3+2 and 30+0 end-to-end Play, same source board after reveal, no new solve, prompt choices scroll to hit target at all four widths, restore clocks/source and Review line. See [format sparring](../../../championship-format-sparring.md). Physical Android remains separate. Matched candidate capture precedes the device-local format preference fix (no visual/geometry change); final browser tests exercise reselection, Back and reload.
