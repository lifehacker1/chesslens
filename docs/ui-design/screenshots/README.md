# Production screenshot plan

No production light-theme screenshots are claimed in this handoff. The concept image is in ../references. Do not populate golden baselines from generated imagery.

Use folders <theme>/<viewport>/<state>.png. Themes: current, jade, ivory, sky. Viewports: mobile-360x640, mobile-390x844, landscape-844x390, desktop-1440x900.

For New game capture setup, human-turn, engine-thinking, save-error and finished. For Review capture moves, alternatives and partial-analysis. For other destinations capture one representative screen plus relevant dialogs/errors.

Use deterministic PGNs, stable engine fixtures where appropriate, fixed preferences, disabled decorative animations and settled fonts. Keep a separate real-engine smoke test. Review baseline diffs; never regenerate all images merely to silence a failing test. Store accepted baselines only; transient traces belong in ignored test-results/.

Each capture batch must record source commit, browser/version, viewport, theme, fixture and capture command. Include physical Android observations separately from emulated screenshots.
