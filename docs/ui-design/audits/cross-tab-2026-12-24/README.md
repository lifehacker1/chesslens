# ChessLens cross-tab UX audit · 24 December 2026

[Portrait implementation, screenshots and verification](portrait.md) follow this baseline.

**Fix the first view of a live board and the truthfulness of partial analysis first.** The strongest existing patterns are the Learn home rows, the Italian study layout and the Review toolbar. Reuse them. Keep the five destinations, the bottom dock, Review’s vertical move list and its auto-hide behaviour.

[Improvement plan and component rules](plan.md) · [Geometry by screen](measurements.csv) · [Screenshots](screens/)

| After tapping Start at 740 × 360 | Partial analysis at 390 × 844 | A good model for lessons |
| --- | --- | --- |
| [![Only the player row is visible below the header](screens/740-AfterTap.jpg)](screens/740-AfterTap.jpg) | [![The timeline continues at zero beyond the measured moves](screens/390-Insights.jpg)](screens/390-Insights.jpg) | [![Italian Game with the board and navigation together](screens/390-Study.jpg)](screens/390-Study.jpg) |

## Evidence and limits

- Freshly fetched main and local HEAD matched at `25ab8571a8d17bf761304e8b0d02f6d35ec9e2db`. Local Vite dev build, Playwright with Edge 159.0.4402.78, clean profiles, default Obsidian Jade, Classic Green, sculpted ChessLens pieces, reduced motion, sample Opera Game. The supplied screenshots use a different board palette. Keep that preference independent.
- Inspected all nine local Mobile images. The two 08.16.12 files show Practice and Championships. The four 08.16.13 files show Openings, Endgames, Current players and Games in Master Games. The 08.16.14–16 files show the scorecard, a phase exercise and populated Chess.com Recent. Usernames and personal history stay local. Their build, CSS dimensions and browser settings are unknown.
- Measured 17 states at 360×640, 390×844, 740×360, 844×390 and 1440×900. These cover all five destinations, Game Insights, My Patterns, Settings, Chess.com, PGN imports, six Learn entries and active play. Added eight detail states at 360, 390 and 844 widths, then repeated start with touch and centred the board at 360, 740 and 844 widths. **115 observations, zero document-level horizontal overflows.** This does not detect content obscured by fixed elements. CSV values are rounded CSS pixels, from the viewport origin except document height and scroll offset. navTop refers to top navigation at 844 and 1440. Blank means no measured element. Compare records the first board.
- Captures show initial positions after navigation, without scrolling to rescue the layout unless noted. Analysis advances while navigating. This is a usability audit, not a passing release suite. No production-site comparison, live user data, physical Android, full contrast, assistive technology, enlarged text, all-theme or offline assessment. Populated personal lists are screenshot evidence only. Verify populated Patterns, Saved & downloads, filter dialogs and recovery states with fictional fixtures before changing them.
- P1 means a task is obscured or data can be misread. P2 means avoidable work, confusing navigation or inconsistent emphasis. P3 means polish. These are current observations. No attribution to a specific earlier migration without a matched baseline.

## Findings and acceptance checks

### New game

| ID | How to see it and what happens | Expected behaviour and regression check |
| --- | --- | --- |
| NG1 · P1 | In landscape, choose White, Untimed, scroll Start game into the centre and tap. Two seconds later the clock runs with scrollY 399 at [740](screens/740-AfterTap.jpg) and 319 at [844](screens/844-AfterTap.jpg). Board bounds are −151…42 and −73…150. The setup scroll offset survives the shorter play view. Simply centring the board [still clips rank 8](screens/740-Centered.jpg) or [covers controls](screens/844-Centered.jpg). | On successful setup → play, position the board inside the usable viewport once. Put both clocks and turn in a compact side column in short landscape. Check all corner hit targets **before** Playwright auto-scroll, both colours, engine reply, and no subsequent jump on moves or replay. |
| NG2 · P1 | [360 portrait](screens/360-Active.jpg) shows the board ending at 561 and the dock starting at 568. The player's clock is below the board and Hint/Undo start at 663. [390](screens/390-Active.jpg) fits both. | Keep both clocks and the turn in sight. Compact the title, saved status and player padding first. Keep errors prominent and normal control sizes. Test timed and untimed games. |
| NG3 · P2 | [Setup](screens/390-Newgame.jpg) gives Start game and Practice an opening identical full-width mint treatment. The glass selector `.play-setup > button` in app-appearance.css promotes both. [844](screens/844-Newgame.jpg) leaves Daily alone on a second row. | Style the explicit primary variant only. Give the shortcut secondary emphasis. Use a compact time picker when all categories cannot fit. Assert rendered backgrounds differ and all presets remain accessible. |

### Review and Game Insights

| ID | How to see it and what happens | Expected behaviour and regression check |
| --- | --- | --- |
| IN1 · P1 | Open [Game Insights](screens/390-Insights.jpg) during a partial review. At 10/34, the trace continues at equality. EvalGraph.tsx sets missing y values to midY and connects every point. The sample date is also rendered as question marks because main.tsx only handles falsy headers. | Break the line and area fills at missing evaluations. Announce “Pending” there and preserve navigation to any ply. Test a genuine 0.00, absent middle and tail, mate, resumed and completed analysis. Format unknown dates without changing exported PGN. |
| RV1 · P2 | During [360 analysis](screens/360-Review.jpg) the board is 163px wide versus [339px at 390](screens/390-Review.jpg). Technical status uses several lines, including “1 local workers”. At [844](screens/844-Review.jpg) Stop extends to y410 in a 390px viewport. | Preserve Review's normal layout. On constrained heights show engine, progress, ETA and Stop first, with worker/hash details on disclosure. Require Stop fully in bounds and all ranks legible while running. Compare stopped and completed states. |
| RV2 · P3 | [Review tools](screens/390-Tools.jpg) opens above the board correctly. Text, symbol prefixes and disabled entries vary. At [844](screens/844-Tools.jpg) only a few rows are visible at once. | Use one icon slot and label per command, group by task and indicate scrolling. Test reaching the final command, Escape and focus return. Avoid changing the dock or removing capabilities. |
| CO1 · P2 | Step twice and Explain move. [Coach](screens/390-Coach.jpg) puts evidence and actions before the board at y524…852. [Compare](screens/390-Compare.jpg) repeats Your move and inserts a long line between board and transport. | Show SAN, grade and one reason, board, transport, then Compare/Retry and expandable evidence. Keep evaluation perspective explicit. Preserve the selected step on line change. Back already returned to ply 2 at all three tested widths. |

### Games

| ID | How to see it and what happens | Expected behaviour and regression check |
| --- | --- | --- |
| GA1 · P2 | [Empty ChessLens](screens/390-Games.jpg) shows two zero counts, search, filters and an empty message. Import PGN has stronger emphasis than starting a ChessLens game. [PGN imports](screens/390-Imports.jpg) combines an empty list with a sample and two accent actions. | Distinguish an empty source from no matches. Offer New game for ChessLens, Import PGN for imports, Clear filters for no matches. Label the sample separately. Restore search and analysis counts once records exist. |
| GA2 · P2 | [Chess.com](screens/390-Online.jpg) stacks two switchers, username and search before any games. In the supplied 08.16.16 image a banner, two counts of 100, bulk download/export, an isolated chart + 100 and row-level actions compete. | Retain Recent and Saved & downloads. Collapse the loaded account to an editable row. Put one count and **Batch actions** beside filters. Explicitly say “Analyse 100 matching games” before starting. Keep individual Review and export accessible. Test 0, 1 and 100 results, filters, paging, saved status and no fetch on tab return. |

### Learn

| ID | How to see it and what happens | Expected behaviour and regression check |
| --- | --- | --- |
| LE1 · P1 | [Endgames](screens/390-Endgames.jpg) starts at y508, ends at 836 and places tools at 844. Dock begins at 772. At 360 only 29px of board precede the dock. At [desktop](screens/1440-Endgames.jpg) the board still ends below the viewport. At 740 and 844 it is 440px square, taller than the viewport. | Keep lesson, turn, short task and timer together. Move teaching text below the board. Use side-by-side play and guidance in landscape. Test first view with long lesson names and completion status. Scrolling for commentary is fine. |
| LE2 · P2 | [Master Games](screens/390-MasterGames.jpg) wraps three tabs plus Current players in one large pill. The supplied selected state fills the entire second row. learning.css enables wrapping. Rows resemble actions and search text touches the border. | Use Games, Players, Championships with a visible Historical / Current choice inside Players, or a balanced 2×2 if direct entry is essential. Preserve search, return position and source links. Adopt [Openings](screens/390-Openings.jpg) rows and padded search. |
| LE3 · P2 | [Middlegames](screens/390-Middlegames.jpg) includes Opening and Endgame. The supplied image has Endgame selected under Middlegames. Tools run behind the dock. [Learn home](screens/390-Learn.jpg) uses the same icon as Master Games. | Rename this activity “Championship training”, distinguish its icon and show phase and progress together. Keep the pack, solved items and scorecard intact. |
| LE4 · P2 | [Practice](screens/390-Practice.jpg) offers a disabled warmup without a visible prerequisite and a due filter on an empty queue. In the populated screenshot, game titles are tight pills next to prominent delete controls. | Explain warmup eligibility, hide irrelevant empty filters and use a flexible title with attempts and due time underneath. Separate the 44px delete target. Test starter, due, overdue and long-name queues. |
| LE5 · P3 | [Study](screens/390-Study.jpg), [Model](screens/390-Model.jpg) and [Drill](screens/390-Drill.jpg) keep a 348px board but its top jumps from 197 to 280 to 358. [360 Study](screens/360-Study.jpg) has a clipped adjacent move preview. [Scorecard](screens/390-Trainingscorecard.jpg) calls its action Start baseline after saying First check. | Keep the study pattern. Align the mode header, compact side/timer fields, retain attribution and the selected move, and use “Start first check”. The supplied second-check screen already prioritizes practice correctly. |

### More, Settings and My Patterns

| ID | How to see it and what happens | Expected behaviour and regression check |
| --- | --- | --- |
| MO1 · P2 | [More](screens/390-More.jpg) has boxed destinations with text arrows. Learn uses icon rows. [My Patterns](screens/390-MyPatterns.jpg) has Back and instructions without an action. [Settings](screens/390-Settings.jpg) has no matching visible Back. | Share the Learn row and child header. Add a direct Games entry for empty Patterns. Restore More focus on Back, including browser Back. Preserve existing deep links. |
| ST1 · P2 | Settings document height is 5,933px at 390 and 6,250px at 360. Active badge, six preset buttons and a truncated selector repeat appearance. The selector also provides Current. | Use a settings index with live summaries and grouped details. Retain all seven themes in one accessible choice group, with separate board and piece preferences. Test keyboard return, reload, ongoing analysis and saved games. |

## What already works

The [selected pawn](screens/390-Selected.jpg) and [engine reply](screens/390-Moved.jpg) show e2–e4 was accepted and control returned. Preserve the single action row, Review menu layering, distinct active dock destination, [simple Learn list](screens/1440-Learn.jpg), ECO column and hidden lesson details. Normal scrolling in a long list is expected. A partially visible last row alone does not prove that a control is unreachable.
