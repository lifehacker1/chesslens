# Shared numbering for Games and Learn

Portrait implementation · [screens and checks](audits/games-calendar/README.md)

## What the player sees

Use a small leading number to help players find their place when scanning a long list or returning from a board. Use the same alignment across screens. Keep the number visible after the player solves a puzzle or analyses a game.

| Position | Main line | Secondary line | Existing status or action |
| --- | --- | --- | --- |
| 01 | Opponent name | Rapid · 10 min · 12 May | Saved bookmark |
| 02 | Italian Game | C50 · 1.e4 e5 2.Nf3 Nc6 3.Bc4 | Continue |
| 03 | White to move | Saved puzzle | Completed check |
| 31 | White vs Black | Event · Round 6 | Open game |

These are separate row examples. Avoid repeating a generated position in the title. For example, show **03 · White to move** when the only title would be “Puzzle 3”. Preserve meaningful lesson names and avoid solution spoilers.

## Rules for implementation

- Reuse the leading badge from `src/LessonList.tsx` and the tabular digits and theme tokens in `src/learning.css`. The current lesson code substitutes a check for the number on completion. Move that check beside the title or into the existing status area so both remain visible. Use an accent for the current row and keep its accessible current state.
- Extract a shared presentation component for the ordinal only. Let each list keep its own buttons, links, selection, context and storage. The number is part of the row tap target. It has no independent action or keyboard stop.
- Use `01` through `09`, then `10`, `99`, `100`, `1000` and beyond without truncation. Reserve a consistent column for the widest ordinal in the result set. Allow longer values to widen the badge. Keep usable titles and 44px action targets at 360px.
- Number after filtering and sorting, before slicing pages. Use the absolute result offset plus the visible item index plus one. On a 30-row page, the second page starts at 31. Use the server offset for partitioned master lists. Never add it twice.
- Group headings, adverts for actions, loading placeholders and empty states consume no numbers. Continue through date groups. Restart at 01 for a different collection or newly filtered result set. Keep the existing result total or page range in one place.
- Keep stable game, lesson and player IDs for selection, bookmarks, focus, saved progress and Review return. If rows reorder while away, relocate by ID and show the new ordinal. Never save the ordinal as identity.
- Keep the existing accessible names. Prefer ordered-list semantics with the correct starting offset where compatible. Hide redundant decorative digits from assistive technology. Announce completion, current game and saved status independently. Keep status understandable without colour.
- Keep navigation tiles, toolbar menus, filters, date grids and settings free of serial badges. Retain the real numbering of moves, ranks, variations and tournament rounds. Calendar-filtered game results still use ordinary list numbering.

## Rollout checklist

- [x] **Foundation** — The shared badge and formatter exist. The [initial capture set](audits/games-calendar/README.md) includes Endgames, Recent and the calendar.
- [x] **GA08 Grand Masters evidence** — [Matched Current Masters capture and checks](audits/master-ordinals-2026-12-31/README.md) verify a stable result-wide ordinal column and filtered page identity at three portrait widths.
- [x] **GA08 direct page access** — [UI-05 numeric jump](audits/master-page-jump-2026-12-31/README.md) reaches the actual five-digit transition without requesting intermediate pages. Preserve the filter scope, page count and accessible row identity; no new data reads for page controls.
- [x] **Games** — Cover ChessLens games, Chess.com Recent, month/day results, saved games, downloaded game lists and imported PGN results. Preserve multi-select, current-game highlighting, analysis, bookmark, rename, delete, export and paging. Coordinate with [GL-03](games-calendar.md).
- [x] **Learn** — Apply the shared pattern to Practice and saved puzzles, Openings, Starter skills, Advanced tactics, Middlegames, Endgames and Championship training. Check the existing shared lesson rows first to avoid duplicate work.
- [x] **Master library** — Check player directories, games by player, all games, model games, offline collections and resumable games in New Game. New Game opens the Games library for saved play. Its action menu keeps icons.
- [ ] Audit remaining selectable content lists against the same rule and record intentional exceptions.
- [ ] **Acceptance** — Test 01, 09→10, 30→31, 99→100 and 9999→10000. Check search, sort, date grouping, paging, solving, saving, deleting, Back and Review return. Verify no clipped text, duplicate announcements, hidden actions or horizontal scroll at 360×640, 390×844 and 407×904 portrait. Capture matched screenshots and verify theme switching.
