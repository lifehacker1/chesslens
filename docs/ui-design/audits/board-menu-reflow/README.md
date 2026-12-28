# Board tools after rotation (UI-04)

[Issue #87](https://github.com/lifehacker1/chesslens/issues/87) · LE12 / IF04 · baseline deployment `2629df9` (927 checks, verified public artifact).

Open Italian Game Study line in fresh touch Chromium at 390 × 844, reduced motion, default appearance. Open Board tools, rotate to 740 × 360, scroll the trigger into view. The menu retained its portrait 535px height limit and placement, leaving its first rows outside the viewport even with the trigger in view.

| Matched landscape | Before | After |
| --- | --- | --- |
| Capture | [Baseline](740x360-before.jpg) | [Candidate](740x360-after.jpg) |
| Trigger y | 115–159 | 115–159 |
| Menu y | −163–105 | 169–285 |
| Max height | 535px | 116px |
| Internal scrolling | No | Yes |
| Position | Start | Start |

Recalculate the existing placement and height when the viewport resizes or an ancestor scrolls, once per animation frame, only when open. Ignore scrolling inside the menu; users can scroll its options without repositioning it. Normal portrait initial geometry is unchanged. Menu and focused move remain open through resize; actions, focus restoration, Escape/outside dismissal, dock, haptics, CSS, engine, data and preferences are untouched. New Game's separate menu is unchanged. Revert the scoped shared handler to roll back.

The new regression opens Learn at 1.e4, rotates to short landscape, scrolls to the trigger, verifies both panel edges are inside the viewport, operates Flip (including the internal menu scroll), retains move/orientation/focus, rotates back, transfers exact ply one to Review, then rotates Review with its menu open and flips there. Physical Android rotation and touch acceptance remain pending.

Local verification: final production build and all 370 unit tests (77 files) passed; 17 targeted mobile checks (2.6min) followed by 17 desktop (3.2min), including opening, shared board tools, portrait, replay scrolling and Compare. The earlier dedicated mobile check is counted once. Register 91/428, eight skills and five workflow/skills tests passed. All 8,700 immutable corpus files and CSS are byte-identical to the previous Pages bundle; only ten app asset paths differ. Protected CI and deployed artifact verification remain required.
