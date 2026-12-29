# GM07 · Grand Masters mobile filters

Baseline: production release `8d71a46b296f3503a30e5eed5988935e91a16d36`,
Pages artifact 18127398542, exact 8,742-file fingerprint
`aff93c1671c092a2a4a3ae0811d4d198bcef004939570f3cd7d8a7130df8cc63`.
Chromium 158 touch emulation, DPR 1, default Obsidian Jade, fresh browser
contexts, public game catalogue only, no user data.

[Before, Expanded catalogue 390×844](before-390.png) ·
[Starter geometry](starter-before.json) · [Expanded geometry](expanded-before.json).

| Finding | Reproduction and attribution | Proposed change |
| --- | --- | --- |
| GM07-1, usability | Learn → Grand Masters → Current players → Expanded → All games. 23 year/month/date choices share one select; frequent result choices require another select. Pre-existing design, not a new clipping regression. | Direct labelled result buttons (All, 1-0, 0-1, Draw); use calendar action with current scope and a year-then-month picker for the longer date list. |
| GM07-2, preserve geometry | At 360/390/407 portrait Starter date/result selects measured 44px high and centre hit was reachable, no page overflow; 844×390 and 1440×900 also fit. Expanded 360/390 same. | Keep a compact filter area, allow wrapping with larger text, minimum 44px targets, no dock change. The date action shares the search row where it fits, result choices use existing action tokens. |
| GM07-3, preserve data/state | Existing master-archive tests cover date groups, search, pagination, offline downloads, Review handoff, version changes and zero eager score requests. | Drill into a year without committing scope, apply exactly one year/month/all/undated selection, cancel without changing filter, preserve exact page/Review/download behavior and restore focus; adapt existing assertions to the new visible controls. |

Use the existing `ActionButton`, `ActionGroup`, `GameIcon` and secondary
`DialogShell`; no change to board, colour/piece preferences, clocks, storage,
catalogue files or dock. Direct result choices follow Learn interaction rules;
the many date choices use a separate bounded picker rather than more permanent
tabs. Preserve the existing native browser back handling through the shared
dialog. No new dependency. Mobile browser validation first; physical Android
acceptance remains open.

## Mobile-first verification

- New direct-controls/date picker test: passed (33.8 s). It checks 360×640,
  390×844, 407×904, 844×390, centre hit targets, modal geometry, 200% date-picker
  text, no metadata/score fetch or committed date while drilling into a year,
  keyboard focus, Escape and browser Back, and exact date/result selection.
- Eight related mobile tests passed on the first run, including civil month
  grouping, query/result composition, exact Review return, date-scoped offline
  downloads, no eager score fetch, 10,000-game partitioned catalogue,
  achievements and profile-insights retention. The ninth (Gukesh profile) timed
  out before date interaction in an existing five-second wait for the download
  region: route was still loading games, all observed metadata responses were
  HTTP 200, earlier navigation actions consumed over a minute. The unchanged
  isolated retry passed (37.3 s). This is observed local timing instability,
  not a proven app bug or a reason to loosen the assertion. No changes to test
  budgets or skips. Ten distinct mobile checks passed.
- Ten corresponding desktop checks passed after mobile (6.8 minutes). Both
  filtered browse modes, offline pins, player selection, achievements,
  10,000-game partition fixture, exact replay and Review remain covered.
  No assertions about counts, ordering, downloads, source requests or
  handoff were removed; native-select operations were replaced by equivalent
  visible actions and explicit scope/pressed-state checks.

## Final visual inspection

[After, Expanded 390×844](after-390.png) · [Year/month picker](picker-390.png) ·
[Final expanded geometry at 360 and 390](expanded-after.json).
Both final captures were created on the actual rebuilt production artifact.
The first after-pass revealed the older search hint clipping by one letter
at 360px; shorten it to “Search / ECO” without changing its accessible name
or query logic. Rebuilt and re-ran the complete new focused check on mobile
then desktop, including a measured search-placeholder fit at each viewport.
Both passed. At 360, each of the four result buttons is 74×44 CSS pixels,
the calendar action 119×44; at 390 the result buttons are 81.5×44. Both
capture widths have zero horizontal overflow and reachable centre targets.
The earlier final-layout pass also measured 407×904, 844×390, and 1440×900,
with no overflow and all date/result buttons at least 44px. The last string
change does not change layout rules; the final browser tests repeat all
geometry and actual selection checks. Physical Android testing remains open.

## Build and release evidence

Final TypeScript/Vite production build passed with 8,742 files, fingerprint
`4991c871cb5631a50b779fc85c39682390393f3a20fc5765b18ff4e4b5f80149`.
Compared every path to the prior Pages artifact: all 8,700 reviewed catalogue
files and every engine/static non-app file are byte-identical. Only the
app JS/CSS hashed paths, index.html and service worker differ.
27 affected unit tests passed across date grouping, app history, partition
index/reader/storage and metadata cache. The complete npm unit and browser
suites still run in the protected PR and Pages gates. Ten distinct mobile and
ten desktop related checks passed, plus the final focused retest on both
projects after shortening the hint. No test timeouts or skips were changed.
Release verification is separate; do not claim deployment until the exact
production Pages artifact is published and publicly checked.
