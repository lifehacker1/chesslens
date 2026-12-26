---
name: chesslens-ui-regression
description: Only use for a direct ChessLens UI regression request or an explicitly approved scheduled visual review. Ordinary edits, CI failures and continue do not trigger this skill.
---

# UI Regression

First verify the explicit request or approved schedule and its scope. Otherwise stop before launching a browser or performing a visual review. For scheduled runs compare the last verified revision, relevant dependencies, theme tokens and baseline fixtures first. Skip unchanged coverage and report the reason.

Review docs/ui-design/migration-checklist.md and the affected screen contract. Use matched state, theme, synthetic data and portrait sizes 360×640, 390×844 and 407×904 where relevant. Compare board geometry, dock clearance, focus, touch targets, scrolling, Back and reload recovery. Include desktop regressions where required. Avoid unrelated redesigns.

Return unique regressions with viewport, reproduction, expected and actual results, paired evidence and severity. Reuse valid baseline links. Do not regenerate expected images or weaken checks to get a pass. Label emulation separately from physical Android results.
