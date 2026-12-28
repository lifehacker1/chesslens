# Board tools keyboard focus (UI-02)

[Issue #83](https://github.com/lifehacker1/chesslens/issues/83) · LE12 / IF04 · baseline `9469ec9`.

## Reproduction

In a fresh touch-enabled Chromium browser at 360 × 640, 390 × 844 or 407 × 904 (DPR 1, default appearance, reduced motion), open Learn → Openings → Italian Game → Study line; advance to `1. e4`. Focus Board tools and press Enter, focus Flip board and press Enter.

The board flips correctly without changing the position, but focus falls to the document body after the selected button is hidden. Reopening Board tools with the keyboard requires navigating back to it. Scroll position and selected move stay unchanged. The defect is about keyboard focus, not a board move or a dock/touch defect.

| Matched 360 × 640 after action | Before | After |
| --- | --- | --- |
| Screenshot | [Baseline](360x640-baseline.jpg) | [Candidate](360x640-after.jpg) |
| Active element | BODY (no focus ring) | Board tools summary (visible ring) |
| Menu | Closed | Closed |
| Move | 1. e4 | 1. e4 |
| Scroll Y | 0 | 0 |

## Decision and guardrails

Close the shared Learn/Review BoardTools menu and restore focus to its summary with preventScroll only when focus was inside it, **before** invoking the action. This avoids an asynchronous focus override: Max board and navigation can focus their own destinations. Outside pointer dismissal and Escape retain their existing behavior. This is one shared handler change; New Game uses its separate menu and receives regression checks but no runtime change. No styling, dock, haptics, engine, chess rules, settings or storage changes. Revert the handler if needed.

The added browser regression exercises keyboard Flip at all three portrait sizes, preserves the selected position and flipped square order, checks focus after Last position, verifies an outside pointer dismissal leaves the tapped Next move focused, checks Max board's exit focus and return, transfers the exact ninth ply to Review and verifies Review's Flip focus. The baseline active element was BODY; the candidate active element is SUMMARY (Board tools), confirmed by matched rendered captures. Physical Android accessibility/assistive technologies remain unverified; LE12 and IF04 stay partial.

Local candidate verification: production build, 370 unit tests (77 files), 24 focused mobile checks followed by 24 focused desktop checks passed (including the new regression, shared Learn layout, opening practice, Championship, replay scroll, variation navigation and portrait dock clearance). The earlier dedicated mobile regression passed and is counted once in the focused suite. Corpus verification reused all 8,700 immutable files; byte comparison against prior deployment confirms unchanged corpus and CSS. Full protected CI and exact deployed artifact checks remain required.

## UI-03: deployment test synchronization (2026-12-28)

[Pages run 52391708033](https://github.com/lifehacker1/chesslens/actions/runs/52391708033) stopped with 279 mobile checks passing and one failing. Its [diagnostic trace](https://github.com/lifehacker1/chesslens/actions/runs/52391708033/artifacts/18090948705) shows ply 3 selected at 293972–294333 ms on the trace clock, then ply 4 selected at 294451 ms. The Max board menu is opened at 294895 ms and rotation starts at 295392 ms. The test had captured interim ply 3, not the settled swipe position; the trace does not show a move change caused by resizing. The earlier PR gates passed.

[Issue #85](https://github.com/lifehacker1/chesslens/issues/85) adds a native scrollend signal before the synthetic touch release and waits for the selected chip to match the snapped center. All existing assertions remain, including touch selection advancement, board expansion, focus, orientation, exact move across rotation, and exact Review handoff. This changes the test only (not the app); six repeated mobile runs passed locally. No new retries, skips or fixed sleeps. Browser testing does not replace physical Android acceptance.
