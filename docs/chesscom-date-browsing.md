# Chess.com history by date (GL-01) and activity calendar (GL-02)

## Mobile-first design before implementation

Keep the existing Games → Chess.com account/search/filter/list/action layout and
shared button styling. The user's Game Review reference and bottom dock,
including tool menu, auto-hide and selection behavior, must not change.

* Default **Recent** stays a capped latest 100, visibly labelled; grouped by
  existing date headings on mobile. This is not entire game history.
* Add a compact shared **Recent / By month** switch, below the account field
  and above list filtering. In By month use accessible year/month selection
  and a single explicit Load month action. No eager history download.
* Month names include year, newest first, and date headings in the same games
  list. Recent can optionally group by month; neither mode invents a date.
  One set of existing filter/search/speed/result/review controls and list-row
  actions, paging and export, applied to the active source scope. No duplicated
  card design. Dates are local finish dates from the API end_time, not PGN
  civil dates; unknown dates visibly separated, never coerced to 1970.
* On selecting By month, request only the account's archive index from the
  documented read-only [Chess.com PubAPI](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it).
  Month load is explicit, serial, bounded to source month and listed adjacent
  months needed for local calendar boundaries (max three). Validate index
  URLs as exact HTTPS API origin/account/year/month, dedup. Include only
  games whose actual local finish date is in the selected month; unknown date
  games from its source month listed separately. Show unloaded/loading/partial/
  complete/error states; failed archive isn't zero games. Do not auto-save,
  auto-analyse, download to personal library, upload or request all months.
  Account changes, mode switches and stop/abort must not put stale games into
  the active list. Explicit Retry; existing private data untouched.
* Local month selection and UI are an app scope, not a change to saved or
  imported game dates or Grand Master civil PGN dates. Explicit user save and
  export remain supported, applying to the same filtered active set.

## Activity calendar follow-on

After date indexing is verified, add an optional calendar within By month,
using shared neutral surfaces and GitHub-style count intensities/accessible
day labels, independently of the chessboard theme. It counts distinct games
by local end date from the same filtered active-date index, not analysis
records. A day tap composes with existing filters and export, and a clear day
control returns to whole-month scope. Complete archive month counts only after
all required source months succeeded; missing, failed or unloaded months
cannot appear as known zero. No global year activity inference from Recent.
A year overview can progressively fetch only user-selected months, labelled
coverage; do not silently fetch the entire history. GL-02 remains separate.

## Acceptance

Fictional Chess.com fixtures (no personal data), >100 games in a historic
month, local timezone boundary east/west, duplicate URLs, unknown dates,
failed neighbor, canceled previous account request, empty known archive,
filters/search/day/month grouping, pagination, exact export set, Review and
explicit save behavior. Mobile 360×640, 390×844, 407×904 portrait first,
landscape, then desktop. User's preferred dock, current list controls and
existing downloads untouched. Physical Android separate.

## GL-01 local implementation evidence (25 December 2026)

The shared Recent / By month switch is implemented with optional Recent month
grouping in the existing Filters dialog. One selected archive month is
retained in page-lifetime memory for the active account so opening Review and
returning restores its filtered scope without refetch. Account change or
cancellation invalidates in-flight results. New month results distinguish
complete listed archives, partial failures/invalid records and not loaded.
Only explicit download/save/analyse controls write local Library records.

Local verification used synthetic account dateuser, 127 distinct local
October records versus the capped 100 Recent; duplicated source URLs,
Asia/Kolkata UTC-September boundary and America/Los_Angeles UTC-November boundary, out-of-month and undated records included.
A failed adjacent source showed partial coverage until explicit retry, not
a false zero. Search/filter/export and exact Review return retained the same
scope. Portrait 360×640, 390×844, 407×904 and landscape 844×390 verified no
horizontal overflow and 44px month controls. Existing recent filter/export/
auto-save, source separation, tab reuse/no refetch, failed auto-load retry
and Games row/heading consistency tests remained green.

257 unit tests across 58 files; eight focused mobile checks first and eight desktop checks. Future local months are excluded from the selector even if a listed UTC month could cross into them. One resource-constrained local parallel suite timed out six existing tests; final full suite passed with two workers, without changing assertions or test limits. Normal production build verified all 4,172 existing
public corpus files; 4,211-file production artifact checksum manifest
unchanged after browser tests. Physical Android and hosted release remain
separate gates. GL-02 activity calendar remains a follow-on, not implemented.

## GL-02 calendar design and verification (25 December 2026)

The baseline is GL-01 `dcd9b3b`, captured in a 390×844 touch-enabled Chromium
viewport with a fictional account and the existing Obsidian Jade theme.
The archive month controls and game list use the existing spacing and are
unchanged. This is an optional new activity view, not a cosmetic migration.

| Design risk | Acceptance |
|---|---|
| Recent 100 appears to represent all history | Only show the calendar after explicitly loading the selected archive month. |
| Missing archive or undated record appears as zero | Known counts are lower bounds; unknown days use ?, with the reason and undated count visible. |
| Day filter disagrees with search/export/save | Compute the calendar from the pre-day filtered list, then use one day-filtered list for every existing action. |
| Calendar overwhelms small phone | Default collapsed, single disclosure, 7-column fixed intensity bins (0/1/2–4/5–9/10+), day number and count, minimum 44px targets, no change to dock. |
| Opening Review loses context | Preserve calendar disclosure and day in the existing in-memory month scope, no refetch. Clear on new month/account/scope; clear day control even when collapsed. |

Actual games only, local finish dates, no new data persistence or network
requests. The calendar counts games matching existing filters, excluding
the day filter itself so the month can still be navigated. When other filters
exclude the selected day the day remains selected until explicitly cleared.
Undated matching records are not assigned to a day and prevent exact daily
counts. A whole-year overview is a separate potential enhancement; dates
outside selected loaded month do not appear as known zero.

GL-01 hosted [Pages run 51729932437](https://github.com/lifehacker1/chesslens/actions/runs/51729932437)
passed 257 unit tests, 175 mobile-first and 172 desktop browser tests (3
expected desktop skips), restored and verified all 4,172 pinned corpus
files, compared the full tested production artifact before deployment.
GL-02 local baseline and visual checks used the same existing dark theme:
360×640, 390×844, 407×904 and 844×390 with 19 fictional October games across
four distinct days including all count intensities. The day tiles measured
45.7×44px at 360, 50×44px at 390, 52.4×44px at 407 and 68.3×44px in
landscape. No clipped cell text; observed normal-text contrast 7.70:1
minimum across all five default-theme intensity bins. Dock behavior is
unchanged; physical Android remains unverified.

Final local checks: 259 tests / 59 unit files, normal pinned production build,
9 targeted mobile tests first then 9 desktop tests. Distinct-game counts,
leap month, duplicate and unknown dates, partial retry, day selection plus
search, exact PGN export, day/expanded state after Review, no extra archive
requests, and previous Games behavior passed. All 4,211 production files
had identical checksums before and after browser tests; all 4,172 public
corpus files match GL-01. GL-01's actual deployed JS/CSS, all five immutable
edition pointers, profile samples and both Carlsen source scores independently
verified. GL-02 hosted gates pending.

GL-02 [Pages run 51732770171](https://github.com/lifehacker1/chesslens/actions/runs/51732770171)
passed 259 unit tests, 176 mobile-first and 173 desktop browser checks
(3 expected skips), verified exact corpus cache hit and all 4,172 public
files, compared the full tested production artifact, and deployed it.
