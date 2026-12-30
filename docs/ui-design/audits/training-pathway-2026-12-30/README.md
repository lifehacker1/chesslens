# LE20 mobile pathway audit

Baseline: published `2652843a468c464a759f155893e8f2cf5b5fe0d4` (#131, exact Pages artifact 18213340065), synthetic clean profile, same Obsidian Jade appearance, browser Chromium touch emulation at DPR 1. Candidate: LE20 exact local final build. [Comparison](comparison.jpg) shows the previous Learn list / scorecard and new Learn list / pathway; it is evidence, not a golden screenshot. No user account, games or personal data.

| Check | Observed result |
| --- | --- |
| Portrait 360×640, 390×844, 407×904 and 844×390 landscape | Before and final after document widths exactly 360, 390, 407 and 844 CSS pixels. Existing shared dock stays unchanged. |
| Next-step control | Shared primary button; 44px minimum, no overlapping text; exact new flow passed 200% root text and viewport width checks. |
| Master's practice links | Initial capture found touching stacked controls; corrected using shared Learn lesson-frame ActionGroup with flex-wrap and 8px gap. Final targeted mobile and desktop checked actual flex layout and gap, navigated to Championship training. |
| Evidence | Actual check starts only on its own button, next suggestion reflects in-progress check, offline reload retains the same attempt. Failure/retry preserves expired saved record without resolving it. Existing on-demand overview unchanged. |
| Scope | No board renderer, move menu, haptics, theme, CSS, engine, storage schema or corpus changes. Physical Android acceptance is separate. |

Final production artifact fingerprint: `35e9ece4d03c2b9f8debb6c1b7da26469b66415dd756c2059b014b44b7d49878` (8,743 paths). Exactly twelve JS/index/service worker paths differ from the verified baseline; every data, CSS, engine and static path unchanged. Main JS remains 500,496 bytes; lazy Learn JS 1,424,800 → 1,428,721 bytes (gzip 234,728 → 235,837 same compressor). No Android performance timing claimed.

The initial second browser test timed out populating a test-only IndexedDB fixture before the database existed. Corrected fixture upgrade/readiness handling, not product code or test timeout. The final both new checks and existing overview passed mobile then desktop. See [LE20](../../../progressive-training-pathway-v1.md) for requirements and limitations.
