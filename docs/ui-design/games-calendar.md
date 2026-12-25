# GL-03 · Games activity, portrait first

[Interactive prototype](games-calendar.html) · [Years](references/calendar-years.png) · [Full year](references/calendar-year.png) · [Selected day](references/calendar-day.png)

Portrait implementation for Games → Chess.com following [GL-01 and GL-02](../chesscom-date-browsing.md). The prototype uses fictional data and isolates the calendar controls. [App evidence](audits/games-calendar/README.md) covers the portrait replacement. The original picker remains available on desktop.

## One entry point

Fresh entry opens Recent. Keep the ChessLens, Chess.com and PGN sources. Remove the Recent / By month strip, month selector, Load month button and Activity disclosure in portrait. Put a Calendar icon immediately before the bookmark in the existing Games toolbar. Retain search, filters and list actions. At narrow widths give the toolbar its own line if the title and five 44px buttons cannot fit. Hide list actions when there is no list.

Use one active view per account. Calendar and Saved games and downloads are mutually exclusive. Tapping an active icon returns to Recent. Use visible pressed styling and accessible names. Opening Calendar shows years immediately. No drawer or second reveal. If the account is missing, focus the username field with an inline cue. Keep the existing load/refresh control.

## Drill down in place

| Screen | Content | Tap |
| --- | --- | --- |
| Activity | Newest year first, one row per year, count and 12 monthly bars on a shared scale | Year opens its full calendar |
| Years › 2025 | All 12 months in a 3 × 4 grid. Each card shows its name, count and Sunday-first daily heatmap with six reserved week rows | The entire card opens a month. Mini dots are decorative |
| Years › 2025 › Feb | Weekday labels and full-size day buttons with date and count. Matching games immediately below | A day filters games in place. Tap again or All days to reset |
| Selected day | Outline selection, date, matching count, existing game rows and Review actions | Return from Review to that exact day, filters, page and scroll |

Use one Back arrow and tappable ancestor labels. Browser Back follows history. Restore focus to the previous year or month. Maintain independent Recent and Saved list positions. Keep calendars in the page scroll above the dock, with no nested scroll. Retain 44px targets, focus rings and visible counts across themes. Use the existing daily bands 0 / 1 / 2–4 / 5–9 / 10+. Count and text communicate status independently of colour.

## Data and performance decisions

- Reuse GamesWorkspace, useChesscomDateBrowse, chesscomDateIndex and monthActivity. Preserve the existing desktop flow during the portrait pass. Never sum recent and archived lists. Deduplicate by game URL using local finish dates and intersecting UTC source months. Keep undated games separate.
- The archive index supplies available months only. On explicit calendar entry reuse the account index or request it once. Build summaries from verified cached data first. Visiting Games, returning from Review and navigating years must never bulk-load archives.
- Show unknown months with an outlined pattern and a Load label, partial counts with ≥ and retry, confirmed empty months with 0, future months muted. Never present unknown activity as zero. Use a lower bound or months covered for incomplete years. Search and filters must disclose partial coverage.
- A month tap loads just its missing source months. Offer one optional Load year action for gaps, with progress, cancellation, serialized cache-aware requests and pause on rate limiting. Skip complete months and avoid saving PGNs to Downloads without consent. Key summaries by account, source revision and time zone. Invalidate affected summaries on refresh. Cancel stale work on account change.
- Keep the existing filtered list as the single source for export, download and analysis. Do not imply year-wide actions from a partial calendar. Maintain active job guards and existing error recovery.

## Delivery checklist

- [x] Prototype with fictional data. Edge touch emulation passed at 360×640, 390×844 and 407×904 for Recent, year rows, 12 months, leap February, day selection, reset, Back, ancestor navigation, Saved and control size/overflow. Screenshots use 390×844.
- [x] Capture unchanged app and integrate the portrait toolbar and navigation state. Preserve existing session reuse, search, filters, selection and jobs.
- [x] Add cached rollups and explicit year fill.
- [ ] Complete coverage of month boundaries, duplicate records, stale requests, offline gaps, unknown dates, leap years, partial retry and no fetch on tab revisit.
- [x] Wire the existing day grid directly into the month page. Extend recent-games and games-actions checks for exact export, Review return, browser Back, no regressions to Saved and no extra network calls.
- [x] Capture matching app screens.
- [ ] Verify dock clearance on physical Android and run the UI and release gates before shipping.
