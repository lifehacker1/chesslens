# Cross-tab improvement plan

[Audit and issue IDs](README.md) · [Component guide](../../component-guide.md) · [Behaviour contract](../../behavior-contract.md)

## Games first · design proposal

| Current empty Chess.com view | Proposed populated list | List menu |
| --- | --- | --- |
| ![Current controls](screens/390-Online.jpg) | ![List proposal](screens/games-concept.png) | ![Actions for the current list](screens/list-actions.png) |

Open [games.html](games.html) locally in a browser. Different fixtures above illustrate layout, not a matched before/after. The prototype uses fictional data, bundled fonts if installed and a static dock. Source, view, search, status filter and menus work locally. Game commands show previews only. No fetch, analysis, storage or destructive operation runs. Checked the prototype at 320, 360 and 390 CSS px including Escape, filtered counts and no page overflow.

**Goal** — show games immediately. Six rows fit above the dock in the 390×844 concept. Target at least three complete typical rows at 360×640 with no banner. Allow long names and enlarged text to wrap.

| Surface | Always visible | On demand |
| --- | --- | --- |
| Header | Games, Search, Filters, list overflow | Expand search in place. Show filter count and removable criteria only when active. |
| Source | One row for ChessLens, Chess.com, PGN imports | Chess.com alone gets a compact Recent / Saved & downloads picker beside the count. Restore the last choice. No second tab bar. |
| Account | First use shows editable username and Load games. With results, show the account once in the view context if needed. | Load games opens the editable recent-name field and handles manual refresh. Changing source or returning from Review must not fetch. |
| Game row | Opponent or both names when side is unknown, result, time and opening, Analysed if complete, overflow | Tap row to Review. For unfinished games show explicit Resume and a separate Review action once moves exist. Keep current review highlighted and accessible. Row menu offers applicable save, export, details, rename and delete, with existing confirmation and undo. |
| List menu | One named ellipsis, separate from row menus | Source actions, import, downloads, selection and bulk operations only where supported. Use exact scope and counts before a job starts. Keep cancel, failed saves, retry and undo outside hidden menus. |
| Results | One matching count, date groups, pagination after the list | Keep 30 per page and distinguish all matching from selected or current page. Use analysis progress once for populated collections. Keep game order stable when returning. |

Implement inside GamesWorkspace using the existing section, savedOnline, filters, selected IDs and handlers. No combined database or new download path. On view change clear invalid selection and restore that view's page/search/scroll. Close menus on Escape or Back and return focus to the trigger. On deletion move focus to a surviving row. Never nest a menu button inside a clickable row button.

## Delivery order

1. **Correctness first** — NG1, NG2 and IN1. Write failing checks for offscreen play after a real tap and pending evaluation gaps. Repair separately. Preserve scores, engine lifecycles and saved sessions.
2. **Games pilot** — GA1 and GA2. Reuse the shared header, list and action patterns below. Test empty, cached, offline, filtered, in-progress, failed, long-name and 100-game fixtures. Compare against the same populated fixture at both phone sizes.
3. **Board layouts** — LE1, CO1, LE3, NG3 and RV1. Use Study as the phone reference. In short landscape allocate board and task panes side by side. Reclaim header space before reducing squares. Account for actual header, dock, safe area and keyboard. Recheck both sides, rotation, Hint/Undo, timers, exact Review handoff, drills and hidden answers.
4. **Navigation and settings** — LE2, LE4, LE5, MO1, ST1 and RV2. Adopt the catalogue rows, slim child headers and accessible settings groups. Group appearance, board/pieces, analysis, sync, storage and backup. Keep browser Back, scroll and active tasks intact.
5. **Acceptance** — recapture identical states, record results by issue, and run the release gates. Retire superseded CSS only after computed styles and state checks pass.

## Keep one design system

Use the existing React primitives in src/uiPrimitives.tsx and tokens in src/app-appearance.css. The HTML preview is isolated design evidence. Production should use GameIcon, existing fonts and semantic variables. Avoid copying prototype markup or styling into feature files.

| Pattern | Contract for the next implementation |
| --- | --- |
| Screen header | Reuse LearnHeading for child views. One Back to the origin, one title, at most one menu. Home has no Back. Restore invoking focus. |
| Text and spacing | Reuse Space Grotesk headings and DM Sans body on glass themes. Proposed mobile scale 24/30 title, 18/24 section, 16/24 body, 14/20 label, 13/18 metadata. Use 4, 8, 12, 16, 24, 32px steps. Use existing gap tokens first. |
| Shapes and emphasis | SurfacePanel 18px, standard controls 12px, minimum 44×44 targets except chess squares. Reserve pills for mode selection and familiar transport. Give the explicit ActionButton primary variant the accent. Avoid selectors that promote every child button. Selected navigation remains a distinct state. |
| Lists | One flexible text column with optional leading icon and trailing independent control. Use Learn Home and Openings as references. Opaque rows and separators, no per-row blur. Keep essential state in text as well as colour. |
| Menus and messages | Use DialogShell for modal lists and existing board menus for contextual tools. StatusBanner for one status or recovery message. Explain unavailable actions. Provide visible focus, keyboard order, accessible names and immediate error recovery. |
| Boards | Keep StudyBoard, LearnBoardPanel and LearnBoardControls. Place prompt, board and transport together. Preserve Review vertical moves and Learn replay strip. Use the existing dock clearance token for scrolling and measure the visible area separately. No forced scroll on every render. |
| Themes | Semantic --ui-* roles for surfaces, text, focus, actions, danger and shadow. Keep --board-* and piece design independent. No new theme default. Solid and reduced motion modes must work. |

## Maintenance and definition of done

- Before starting each issue, record a reproducible state and screenshot. Mark a shared pattern as implemented only after a second screen reuses it. Update the component guide, behaviour contract and relevant browser tests in the same change.
- Extend e2e/ui-migration.spec.ts beyond initial destinations. Check actual visible hit targets before scrolling, covered corners, overlay focus, sticky headers and document width. Add sparse evaluations, long names, offline recovery, empty and populated lists. Keep the main checks for all five viewport sizes including both landscape breakpoints.
- Review Current, Jade and Obsidian Jade in the full matrix. Smoke test all seven themes, 200% text, keyboard, screen reader names, solid and reduced motion. Measure composed text contrast ≥4.5:1 and essential control/focus contrast ≥3:1. Verify no game remount, lost ply, clock reset, duplicate engine or repeated fetch.
- Run npm test, npm run build, npm run test:ui -- --workers=2 and npm run test:e2e before release. Review screenshot changes individually. Verify physical Android rotation, touch, keyboard, dock safe area and background recovery. Record local, CI and Pages results separately.
