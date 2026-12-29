# LE11: Anand opening path, matched mobile evidence

Baseline: verified Pages PR #106 (Anand path unchanged by integrated PR #108). Candidate off `f0ba7720`. Chromium on cloud, touch and DPR 1, clean synthetic fixture, identical app/board/piece preferences. Compared the profile and first guided decision; different game positions and content are intentional.

| CSS viewport | Profile action | Board before / after | Dock height before / after |
| --- | --- | --- | --- |
| 360 × 640 | 44 px | 270 / 270 px | 73.6875 / 73.6875 px |
| 390 × 844 | 44 px | 344 / 344 px | 64 / 64 px |
| 407 × 904 | 44 px | 361 / 361 px | 64 / 64 px |
| 844 × 390 | 44 px | 440 / 440 px | 46 / 46 px |

No document horizontal overflow on profile or board; primary profile action passes actual click trial and all visible board controls are at least 44 px. Shared board, dock, CSS and piece graphics unchanged. The additional module wraps rather than clipping. [Before profile](before-profile-390.png) · [After profile](after-profile-390.png) · [Before first decision](before-decision-390.png) · [After opening decision](after-decision-390.png). Candidate profile and opening captures inspected. No physical Android acceptance claimed.

Three mobile browser regressions passed: previous passed-pawn lesson; all seven historic guided decisions including retry, Review and Play handoffs; four connected opening decisions including accepted alternative with displayed recorded move, exact Review ply 18, castling, reload and next original defence. Focused unit checks: 6/6 (exact source and full PV replay plus prior progress). Production build passed. Candidate fingerprint `5b189cca46743adb6a3584ac5620041ad6300a3fb12de8f958192f167425470d`; 8742 files, all 8700 corpus files, CSS and other static/engine assets unchanged versus verified PR #106, exactly ten app paths changed. Physical Android haptics, rotation and touch remain separate.

Full local results: 399 unit tests in 82 files; three focused mobile checks, then the same three desktop checks; TypeScript/Vite build; register 91 tasks/437 references, 8 skills and 3 worktree tests passed. Protected CI and exact deployment verification are separate. Self-review only.
