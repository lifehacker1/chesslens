# Migration gates and stop conditions

## Before changing a screen

Record the baseline commit, the screen and states being changed, semantic token
mapping and the relevant behavior tests. Keep the current appearance selectable.
Do not key or conditionally replace play/review roots by theme. Theme changes are
presentation updates, not navigation events.

Separate appearance work from engine, scoring, chess rules, storage migrations,
dependency upgrades and feature additions. If behavior must change, describe that
change explicitly and expand its regression coverage before proceeding.

## Automated gates

- `npm test`: scoring, rules, storage validation and other existing unit tests.
- Mobile first: `npm run test:ui -- --project=mobile --workers=2`, followed by
  `npm run test:ui -- --project=desktop --workers=2`. Both projects are required.
- Full release suite: `npm run test:e2e -- --project=mobile`, followed by
  `npm run test:e2e -- --project=desktop`. The deployment workflow must finish
  both successfully before publishing; mobile failure blocks desktop and deployment.
- Mobile uses Chromium in mobile rendering mode (`isMobile: true`,
  `hasTouch: true`) with a default 390 × 844 CSS viewport. This is touch-capable
  browser emulation on a computer, not the Android OS/browser shell. The
  portrait regression covers 360 × 640, 390 × 844 and 407 × 904; landscape
  rotation and dock clearance are tested separately. Record screenshots and
  measurements in CSS pixels. Emulation is not physical Android acceptance.
- `.github/workflows/ui-regression.yml`: focused gate on pull requests to main,
  with diagnostics on failure. Direct main pushes use the existing full deployment
  gate. This workflow does not configure GitHub branch protection or prevent a
  direct push; repository administrators must configure required checks if wanted.

`ui-migration.spec.ts` adds current-app checks for pointer interception by overlays,
primary controls/nav reachability, reduced-motion reflow, unchanged setup side,
no session created during setup and preservation of the complete saved play record
(including revision) during resizing/navigation. It includes a real engine reply.

Do not weaken assertions, add skips, increase retries or regenerate screenshots
merely to make a migration pass. A failing existing test must be diagnosed. CI
rejects focused `.only` tests and starts its own production preview instead of
silently reusing another server.

## Required tests when theme controls are implemented

These are deliberately pending: adding a root theme attribute to today's app
would not exercise a real theme-switching implementation.

- Theme switch while an engine response is pending: same session ID, expected move
  history and exactly one accepted reply; no extra Worker created by the switch.
- Theme switch during review: unchanged selected ply, FEN, branch/alternative cursor,
  evaluation coverage and analysis options. No game root unmount.
- Corrupt/missing theme preference, reload and legacy backup restore: preserve games
  and board/piece choices; safe fallback without mutating unrelated preferences.
- Actual theme selector is operable by keyboard and remains selected after reload.
- Solid/blur variants and all three palettes: measured contrast and reviewed visual
  baselines at the documented sizes. Freeze fixtures, not real engine timings.

No migration stage is accepted until these tests exist for its implemented controls.

## Stop and rollback

Stop rollout on lost/duplicate moves, altered saves, unexplained engine restarts,
blocked recovery controls, new uncaught errors or inaccessible primary controls.
Keep the current theme as fallback. Revert the responsible appearance commit if
necessary; do not clear user storage to repair a visual regression.

A release record must name the exact commit, commands, pass/fail/skip counts,
browser/version, screenshot changes and remaining manual checks. Local headless
browser checks are not physical Android certification. No test suite guarantees
zero bugs; focus coverage on observable user behavior and recovery paths.

## Validation record: 4 December 2026

- `npm test`: 122 passed.
- Production TypeScript/Vite build: passed through Playwright's web-server setup.
- Initial `npm run test:ui -- --workers=2`: 38 existing browser checks and two new
  setup checks passed; two new active-play checks exposed an immediate hit-test
  assertion made before stable geometry was established. Two desktop copies of
  mobile-only tests were skipped as intended.
- Corrected the helper to center scrollable controls, use Playwright trial-click
  actionability (no activation), then assert the pointer target. Reran
  `playwright test e2e/ui-migration.spec.ts --workers=2`: all four checks passed.
- Together these runs cover 42 distinct passing desktop/mobile browser checks.
  The final helper was verified in the focused rerun, not a second full-suite run.
- Local browser: Chromium Headless Shell 134 via CHESSLENS_TEST_EXECUTABLE_PATH.
  YAML parsing, local document links, package JSON and git diff whitespace passed.
- No production application source or appearance was changed. Hosted workflow
  execution, actual theme switching and physical Android acceptance remain pending.

## Lessons from the New Game audit

Use [the migration checklist](migration-checklist.md) to record issues before
editing and compare reproducible before/after states. `new-game-audit.spec.ts` is
part of `test:ui` and the full gate: it tests real primary-action colours/contrast,
all-square orientation, edge labels, secondary-preference placement and recovery
placement. A token-only contrast test would not have detected the overridden
primary button found in this audit.
