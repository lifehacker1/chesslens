# UI release checklist

All items are pending for the proposed theme migration.

- [ ] Confirm the diff contains only the intended UI changes; document any behavior changes separately.
- [ ] Run npm test and npm run build.
- [ ] Run relevant Playwright suites: play, mobile-shell, persistence, settings-persistence, replay-scroll and variation-navigation.
- [ ] Switch themes during engine thinking and review analysis; verify exactly one reply and unchanged review state.
- [ ] Verify undo, promotion, restart/end confirmations, alternatives, partial analysis, return to review and save recovery.
- [ ] Verify reload, denied/corrupt storage, backups and offline engines with old saves and missing theme preferences.
- [ ] Capture and review the screenshot matrix in screenshots/README.md; approve visual baseline changes explicitly.
- [ ] Measure normal-text contrast >=4.5:1 and essential focus/control contrast >=3:1 against composed glass backgrounds.
- [ ] Check keyboard, screen reader names, enlarged text, reduced motion and solid-surface fallback.
- [ ] Test mobile first: 360x640, 390x844, 407x904, then 844x390 and short landscape, then desktop: no overflow, clipped menus, hidden primary action or navigation overlap.
- [ ] Compare Android scrolling, touch response and background/foreground recovery with blur on/off. Reduce blur if it visibly degrades performance.
- [ ] Record revision, environment, commands, results, screenshots and remaining limitations before pushing.

Recommended additions during implementation: axe-core accessibility checks and deterministic Playwright screenshot comparisons. Neither is installed/configured by this documentation commit. Automated accessibility checks supplement manual review.

Prior New game release baseline: 122 unit tests and 38 targeted browser checks passed, with two mobile-only checks skipped on desktop. Those historical results do not certify the proposed themes.

## Enforced regression gate

- [ ] Run `npm run test:ui -- --project=mobile --workers=2` first, then the desktop project. Inspect failures, including hidden/covered controls and saved-record invariants. Record mobile emulation and physical Android results separately.
- [ ] Follow [migration gates](migration-gates.md); add genuine theme-switching tests before accepting the migration.
- [ ] Record required-check/branch-protection status separately from workflow availability.
