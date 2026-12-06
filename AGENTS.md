# Repository workflow

- Develop directly on `main` by default.
- Create or switch to a feature branch only when the user explicitly requests one.
- Before starting work, inspect the working tree and preserve existing user changes.
- Keep implementation documentation current and run checks appropriate to the change.

## UI consistency guardrails

- Before visual work, read docs/ui-design/README.md and its linked design system, behavior contract and release checklist.
- Use semantic theme tokens; keep app appearance separate from board and piece preferences.
- Preserve chess/engine/storage behavior, accessible names and stable test selectors. Theme switching must not remount games or duplicate searches.
- Prototype code and generated images are design references, not verified gameplay or production screenshots.
- Do not add mockup clocks, ratings or hints as part of styling.
- Run checks appropriate to the change; record limitations honestly. Physical Android acceptance is required before making a new theme the default.
- Read docs/ui-design/migration-gates.md before any theme migration. Run npm run test:ui for affected UI flows and retain the full browser release gate.
- Do not suppress failures with new skips/retries or bulk screenshot updates. Diagnose regressions; keep existing assertions meaningful.
- CI configuration alone is not branch protection. Never claim local checks or a proposed theme test have run unless executed.
- Before revisiting a migrated page, use docs/ui-design/migration-checklist.md and the linked audit records. Capture and document the unchanged page first; verify rendered styles, board-coordinate parity, state preservation and error recovery after fixes.
