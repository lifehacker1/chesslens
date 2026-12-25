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
