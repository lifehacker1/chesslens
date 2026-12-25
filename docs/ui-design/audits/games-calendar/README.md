# Games calendar and list numbers · portrait implementation

This is the initial GL-03 implementation record. The [persistent calendar release](../../calendar-persistence.md) supersedes its session-only storage behaviour.

The local app was captured in Edge touch emulation at 390 × 844 with the same default theme. A deterministic demo account supplies 40 games in February 2025. All Chess.com responses in these captures were fixtures. The sample review runs independently.

| Route | Before | After |
| --- | --- | --- |
| Games → Chess.com | [Duplicate history navigation](before-recent.png) | [Recent with calendar and row numbers](after-recent.png) |
| History | [Month picker](before-month.png) | [Year grid](after-year.png) → [day counts and games](after-month.png) |
| Learn → Endgames | [Original numbering](before-lessons.png) | [Shared badge](after-lessons.png) |

## Behavior

- On portrait phones, a new page session opens Chess.com on Recent. Saved and calendar are mutually exclusive. Return from Review retains the active view. Desktop keeps its existing picker and saved preference.
- The archive index lists available months. The app initially computes summaries from fresh, complete local data. Unknown months have outlined cells. Selecting a month requests the relevant UTC archives for its local dates. Load year explicitly fills missing summaries, one request at a time, with progress and cancel. The year grid shows all dated games. The day grid reflects the active list filters. Undated games remain in the selected month list.
- Summaries live in the current page session for one username. The existing bounded game cache can seed them again. No new permanent download is created. The session keeps the selected month's records and compact summaries. During year loading only adjacent source months are held in the request map.
- Games, lesson and master rows use a shared visual ordinal. Existing stable IDs still identify games and progress. A solved lesson retains its number and adds a named checkmark. Navigation tiles and chess move notation are unchanged.
- The original Windows dev server failed to import the current master profile component because its name collided with a data module. Renaming the panel restored startup before the baseline captures. The separate Git attributes fix preserves existing LF bytes for pinned editorial and calibration inputs.

## Checks

- TypeScript and 271 unit tests passed. Windows link fixtures needed a process outside the restricted sandbox.
- All 20 Games browser checks passed across mobile and desktop, including row 31, explicit year loading, leap February, adjacent UTC months, partial retries, fresh-session Recent, Review return, filtered export and avoiding requests on repeat tab visits. Date assertions derive October labels from the browser locale.
- All 38 focused mobile and desktop UI checks passed against the development server. These overlap with the 20 Games checks above. They cover the master library, openings, tactics and 360, 390 and 407px portrait layouts. The original saved-view assertion was updated to verify both the new Recent default and the saved game highlight after opening Saved.
- Production build passed, including verification of all 10,142 scores. Vite warned about chunks over 500 kB. The main script was 1,849.47 kB minified (380.12 kB gzip) and the patterns worker was 1,126.42 kB minified. These figures are a baseline for profiling.
- Still pending physical Android, extended offline/cancel scenarios, very large ordinal visual checks and full hosted release verification. See the [calendar](../../games-calendar.md) and [numbering](../../numbered-lists.md) checklists.
