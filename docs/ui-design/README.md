# ChessLens UI design handoff

Status: all three light themes cover the app as opt-in choices. Current stays the default pending physical Android acceptance. See the [migration to-do](migration-todo.md) for the current scope and [stage one release](stage-one-release.md) for the original New game preview.

## Read in order

1. [Design system](design-system.md)
2. [Dark glass design system](dark-design-system.md)
3. [Component & token guide](component-guide.md)
4. [Behavior contract](behavior-contract.md)
5. [Delivery plan](delivery-plan.md)
6. [Release checklist](release-checklist.md)

## References

- [Original three-theme concept sheet](references/light-theme-concepts.png)
- [Dark glass three-theme concept sheet](references/dark-theme-concepts.jpg)
- [Dark glass design system](dark-design-system.md)
- [Dark theme token proposals](tokens/dark-themes.json)
- [Reference limitations](references/README.md)
- [Theme token proposals](tokens/themes.json)
- [Screenshot coverage and naming](screenshots/README.md)
- [Existing New game implementation](../new-game-workspace.md)

The repository documents define implementation requirements. MagicPath is a design exploration tool; its generated component code is not replacement chess logic. Keep real behavior in the existing application.

## Executable migration gates

See [migration gates and stop conditions](migration-gates.md). Run `npm run test:ui`
for the focused production-browser regression set. Theme-switching-specific checks
cover persistence, live engine play and navigation across all three themes.

## Android feedback

See the [migration to-do and acceptance checks](migration-todo.md).

## Migration audits and reusable lessons

Before changing a migrated screen, use the [UI migration checklist](migration-checklist.md).
The [6 December New Game audit](audits/new-game-2026-12-06/README.md) records issues,
root causes, baseline attribution, screenshots and verification. Reuse its
rendered-style, board-colour and state-preservation checks for later pages.
