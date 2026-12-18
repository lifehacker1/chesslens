# Reusable UI migration checklist

Use this alongside [migration gates](migration-gates.md), the
[design system](design-system.md), and the [behavior contract](behavior-contract.md).
The [New Game audit](audits/new-game-2026-12-06/README.md) supplies concrete examples
and reviewed before/after evidence. Apply it to subsequent passes on the same
page as well as new destinations. Theme choice remains opt-in.

## 1. Establish a trustworthy baseline

- [ ] Check the working tree, fetch the actual current branch, record its SHA.
      Do not audit an older local page when the reported migration is newer.
- [ ] Read existing release notes and captures. Identify which previous versions
      were actually run versus compared only through source/screenshots.
- [ ] List states: entry/empty library, setup, user turn, engine thinking,
      finished game, confirmation, save failure, offline/reload and focused view.
- [ ] Capture the unchanged implementation first. Record viewport, browser,
      theme, board palette, piece set, motion/transparency preference and fixture.
- [ ] Write the issue table before application edits: ID, severity, reproduction,
      expected/actual result, screenshot, underlying cause, migration/pre-existing
      attribution, intended fix and a regression check. Do not treat guesses as bugs.

## 2. Check the actual rendered page

- [ ] 360×640, 390×844, 844×390, 1440×900; also 200% text, keyboard-only, reduced
      motion and solid surfaces. Real Android acceptance remains separate.
- [ ] Task controls precede optional preferences. The active turn and save errors
      are visible before the user must scroll past the board on a small screen.
- [ ] Exactly one obvious primary action in setup. Inspect computed normal,
      hover, focus and disabled styles; valid palette tokens alone cannot prove
      that the CSS cascade applied them to a button.
- [ ] 44px control targets, no horizontal overflow, clipped text or navigation
      overlap. Scroll controls into view then test center hit-targets, not just
      DOM visibility. Long labels/wrapped controls must still work.
- [ ] Measure text contrast on the composed surface (normal text ≥4.5:1), and
      essential control/focus contrast ≥3:1. Board/piece colours are separate.
- [ ] Check ranks/files, orientation, legal/last-move markers and piece bounds.
      a1 is dark; a8 and h1 are light, in either orientation. Compare all 64
      squares across Review, Play and Learn rather than copying renderer math.
- [ ] Keyboard focus is visible and follows a meaningful DOM order. A live
      status has one announcer. Visual coordinates are aria-hidden and do not
      change square accessible names. Error controls stay reachable in focus mode.

## 3. Implement using shared contracts

- [ ] Use `--ui-*` tokens for app surfaces/actions; keep `--board-*` and piece
      preferences independent. Preserve Current as fallback. Avoid hard-coded
      light-theme colours in new component rules.
- [ ] Use `isDarkSquare` from `src/boardGeometry.ts` for every board renderer.
      Reuse `StudyBoard` and `ChessPiece`, not a new rules or engine implementation.
- [ ] Keep selector specificity low: an exclusion inside `:not()` can outweigh a
      primary-action rule; `:not(:where(...))` avoids that hidden specificity.
- [ ] Prefer one named grid layout for heading/context/board/turn/details/feedback
      over layered overrides and auto-placement. Mobile may move feedback ahead
      of the board; verify source order still works with keyboard navigation.
- [ ] Group error explanation and recovery actions. Keep confirmation and export
      handlers; no styling fix may silently discard moves or change storage schemas.
- [ ] Theme switches/reflow must preserve DOM/game identity, FEN, selected side,
      saved revision, move history, engine count and in-flight search results.

## 4. Verify and carry the learning forward

- [ ] Add a regression that fails for the reported issue. Examples are in
      `e2e/new-game-audit.spec.ts`: actual accent/contrast, all-square parity,
      rotated coordinates, appearance placement and mobile save recovery.
- [ ] Keep the real-engine smoke tests and existing state/recovery tests; do not
      replace them with screenshots or lower assertions to accept a regression.
- [ ] Run `npm test`, `npm run build`, `npm run test:ui -- --workers=2`, and the
      full browser release gate. Record passed/skipped/failed counts separately.
- [ ] Capture the same fixtures after fixes. Review the changed regions; preserve
      before images. These are audit evidence, not automatically approved goldens.
- [ ] Update the issue table, shared rules and future migration checklist. Link
      the release record from `docs/ui-design/README.md`. Note remaining manual
      checks and distinguish local validation, push, CI and published-site checks.

## Reproducible capture commands

Run a production preview on port 4190 after `npm run build`. Then:

```sh
# Omit this variable when using Playwright's installed Chromium.
export CHESSLENS_TEST_EXECUTABLE_PATH=/usr/bin/chromium
node scripts/capture-new-game-audit.cjs test-results/new-game-audit
node scripts/capture-new-game-states.cjs test-results/new-game-audit
```

`CHESSLENS_AUDIT_URL` overrides the preview base URL. The first script captures
four themes/four sizes plus Black orientation, active/focused play and 200% text;
the second captures Review, thinking, conflict recovery and ended states on
mobile and desktop. Output defaults to ignored `test-results/new-game-audit`.
Never point an after capture at an existing before directory. Screenshot captures
are supplementary to the assertions in the browser suites.

### Board control parity baseline (18 December 2026)
At `1c7e19f` on a 407×904 mobile Chromium viewport, Review and Learn opening
steps used the same theme pill and 44px targets, but New Game used separate
step icons and a framed toolbar. Its overflow entries used 999px corners
versus Review's 12px. Keep the Review styling shared without changing board
state, timing, recovery or navigation capabilities.
