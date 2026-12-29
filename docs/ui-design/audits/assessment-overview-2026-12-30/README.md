# LE15 — independent assessment overview

[Issue #122](https://github.com/lifehacker1/chesslens/issues/122) · dot-training-progress / unknown (runtime model label unavailable) · base `ad954596ad69059a9280b4e7f901a0a1d9829730`.

The existing Training scorecard requires opening each of three tracks to see where the learner stands. Add a single optional "Assessment overview" disclosure below the existing actions, shared by Rook endings, Check evasion and Conversion. Keep the existing heading, track strip, start controls, lesson frame, board and auto-hide dock. The collapsed baseline is the unchanged scorecard; compare the same four browser viewports (360×640, 390×844, 407×904, 844×390) with fresh synthetic profiles. No extra tab, styling system, or persisted preference.

## Evidence policy

- Open the disclosure to read one existing bounded attempt ledger and two exact saved Play records. Do not call the ordinary `listScorecardAttempts` path because that path settles expired attempts. The new snapshot uses a readonly point transaction and never resolves records; reopening refreshes it. No initial data read for the collapsed panel.
- Show completion counts only after ordered, legal, fixed-duration before/after records are complete. Pending, missing and incompatible histories do not certify an outcome. Delayed follow-up uses the existing seven-day validity rules; it reports a separate count only when all three decisions are complete. Conversion uses the existing outcome classifier, including opponent flags not being conversions; no aggregate score.
- Prioritize a started check, then an available follow-up or incomplete check, then a second check, then an unstarted track (stable track order for ties). The recommendation opens the existing track, not a timer. Active first-move boards do not contain the overview. A read failure exposes Retry rather than zero results.
- With these tiny samples there is no equivalent human difficulty, causal improvement, overall level, rating or player-style inference. Personal data stays in the existing local store. Revert this scoped change without any data/schema migration; existing scorecard and Play records remain intact.

## Local verification

[Matched 360×640 captures](comparison.jpg): the original primary Start action stays in the same place; the optional disclosure follows it, and the scrolled expanded screenshot shows the same dock auto-hide behavior. The four fresh mobile profiles used the production Obsidian Jade default, blue board and DPR 1 Chromium. Summary targets measured 298/328/345/754 × 44 CSS px; the existing Start targets measured 156/156/156/136 × 44 CSS px. Document scroll widths remained 360/390/407/844. The second compact markup pass uses shared disclosure and button styles with no CSS edits. Physical Android is not covered.

Exact final build fingerprint: `b970273fbc7a84c1e57fd1edd9affbfd56fbd8db258df609544799d5ab5625f9` across 8,743 files. Compared against the verified #120 Pages artifact, all 8,700 corpus files and other static assets, engines and CSS are unchanged; only the five JS bundle filename pairs, index.html and sw.js differ. #121 is already merged; compare its actual artifact before the next integration. Renderer geometry and scorecard behavior are tested on the final candidate; hosted CI and deployment are separate.

**Final local verification:** production TypeScript/Vite build passed; all 429 unit tests / 86 files passed (the negative corpus fixture's four-of-five rejection was expected). All seven affected browser tests passed mobile first (4.0m), then seven desktop (2.6m), including original backup/restore, coaching, conversion, seven-day delay, cross-tab first attempts, read failure/retry, unchanged expired record, four viewport hit targets, next-check navigation and no auto-start. Register 93 task IDs/447 references, eight skill entries and five skill/worktree checks passed. Self-review only; physical Android, hosted CI and deployment remain separate gates.
