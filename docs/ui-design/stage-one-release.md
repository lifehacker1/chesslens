# Stage one Jade Glass preview

Status: initial opt-in implementation. Baseline: 713e07c. Current appearance remains
the default; do not change it before physical Android validation.

## Delivered

- A validated browser-local appearance preference offers Current and Jade Glass.
- Settings and New game expose the same controlled selector. Changing it directly
  during play does not navigate, remount play/review or alter engine options.
- Jade styles only New game and its shell using semantic UI variables. Board
  palettes and piece artwork retain their existing independent preferences.
- Solid surfaces disables blur. Unsupported backdrop filtering uses opaque surfaces;
  supported browsers use blur only on the compact appearance panel and navigation.
- Existing status, error/recovery, actions and confirmation controls retain their
  handlers and accessible names. Reset settings restores Current.

No chess rules, scoring, engine execution or game databases were changed. The new
appearance preference is deliberately device-local and excluded from JSON backups
in this stage. Legacy backups retain their existing behavior. Backup inclusion is
separate future work with explicit whitelist validation.

## Verification scope

The new app-theme suite exercises corrupt preference fallback, keyboard operation,
reload, independent board preferences, in-flight engine switching with Worker count
and component identity assertions, review navigation identity, save-conflict export,
three viewport sizes and semantic-token contrast. Screenshots are real app captures,
not golden screenshot assertions. They document observed appearance and still need
human review when designs change.

Contrast checks cover text, muted text, accent, danger, focus and control-border
semantic pairs. They do not prove every board theme, operating-system forced-color
mode or every composed/translucent background combination accessible.

## Remaining stages

Ivory and Sky, other screens, JSON-backup inclusion, automated visual-diff baselines
and physical Android performance/readability validation remain open. The prototype
remains inspiration; this increment reuses existing production components.

## Validation on 4 December 2026

- Unit suite: 122 passed.
- Full production browser suite: 162 passed, 2 existing mobile-only checks skipped
  in the desktop project. Covers the initial Jade implementation plus all existing
  workflows. Command: `npm run test:e2e -- --workers=2 --max-failures=3`.
- Final border/native-control/player-row styling is verified by a separate focused
  app-theme rerun, including the added contrast checks; the entire suite is not
  rerun for these scoped visual refinements.
- Browser setup builds the production TypeScript/Vite bundle. Local browser:
  Chromium Headless Shell 134 using CHESSLENS_TEST_EXECUTABLE_PATH.
- Baseline current-theme setup was captured before styling at 390x844. Jade
  captures use actual app state and the same mobile viewport. Engine thinking
  uses a held worker-script request; save failure uses an intentional revision
  conflict; finished is a user-ended game. No generated images are baselines.
- Physical Android testing, composed-background accessibility review and hosted
  deployment verification remain pending. Keep the existing default.
- Final focused app-theme run: 10 passed after the final CSS refinements, including
  semantic contrast checks. Setup and save-error screenshots were inspected.
