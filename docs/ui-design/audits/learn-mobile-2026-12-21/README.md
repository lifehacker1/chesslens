# Learn mobile UI audit • December 21, 2026

Scope: ten phone screenshots supplied for this audit (921 × 2048 image pixels; not measured CSS viewport dimensions). They document the user's experience after the initial shared-toolbar work. The screenshots do not identify the device model, browser/PWA mode, font scaling, or deployed revision, so none is assumed. Game Review is the reference for board controls; keep chess behavior, saved practice, hints, and exact Review handoffs.

## Screenshot-by-screenshot review (submission order)

| Screenshot | What the image shows | Design decision |
| --- | --- | --- |
| 1. [Capablanca endgame, scrolled](before/01-middlegame-endgame-toolbar.png) | The toolbar is already directly under the board, so the earlier shared-control change is visible. But the bright next arrow and bright Play 15+10 compete with solving the task; the bare source link sits in another visual tier. | Keep the familiar toolbar geometry. Use lower emphasis for transport; put the lesson feedback and one primary lesson action on one rhythm; put source credit in the lesson details. |
| 2. [Capablanca endgame, top](before/02-middlegame-dock-overlap.png) | The title stack and prominent scorecard shortcut take up the first screen, and the floating dock covers the lower board ranks. This is a layout issue, not a chess issue. | Move the scorecard shortcut after the exercise. Use one compact lesson header and reserve a separate dock lane so the board can scroll into a clear viewport. |
| 3. [Scorecard between checks](before/03-scorecard-second-check.png) | It says to practise first but highlights starting the second check. Large vertical gaps separate the instructions, stage and actions. | Lead with “First check complete,” make practice primary, and offer a clearly optional “Start second check without practice.” Preserve the 90-second rule and keep answers hidden. |
| 4. [Italian Game, scrolled](before/04-opening-navigation-scrolled.png) | “Starting position” is clipped. Progress, all-move navigation, checkpoint chips, and a second key-position picker crowd the area below the board. The board being partly offscreen after scrolling is not itself a bug. | Keep step arrows and one full-width picker that includes both ordinary moves and tagged checkpoints; move position progress into the picker label row. |
| 5. [Italian Game, top](before/05-opening-study-dock.png) | The mode switch runs directly into the board; further down, the dock can cover the controls and play action. Layout and action spacing change abruptly from one region to another. | Use a deliberate gap after tabs; one board/toolbar group; then move navigation, one lesson action, and disclosure. Scroll content above, not behind, the dock. |
| 6. [Learn home](before/06-learn-home-label-overlap.png) | The Training scorecard description physically crosses the two-line title. The other rows rely on labels being short enough to fit the same horizontal row. | Give every row an icon, stacked title and description, and a separate chevron. Keep Continue as the sole prominent action. |
| 7. [Master Openings catalogue](before/07-opening-catalogue.png) | This is the clearest current list: names, move sequences and ECO codes scan well. The title sits inside a separate card pattern and the final row is very close to the floating dock. | Preserve the useful two-line list and right-hand ECO code. Reuse the Learn header and row pattern, plus bottom clearance. Don’t redesign the chess notation. |
| 8. Practice queue, lower rows (private original) | Long game labels dominate the row; attempts and due text break into fragments while the delete icon keeps its width. | Title may wrap across normal words. Attempts and due state belong underneath it. Keep a distinct, fully tappable delete action. |
| 9. Practice progress to queue (private original) | The same broken columns occur with several titles; each row becomes needlessly tall. The long progress explanation also interrupts the route to due drills. | Use the same repeatable queue row for every title length. Keep the filter above the queue and put detailed metrics behind “Practice progress.” |
| 10. [Practice launcher](before/10-practice-launcher.png) | Start, warmup, build, starter skills and progress all show up as similarly shaped controls or cards. The due count repeats before the queue. | One start action; lower-emphasis warmup and build actions beneath it. Show due drills next, then an expandable skill list and progress summary. |

## Deduplicated findings and redesign

Nine distinct findings are visible in this set. This is not an app-wide count.

| ID | Priority | Evidence | Redesign and acceptance |
| --- | --- | --- | --- |
| LM-01 | P1 | [Learn home](before/06-learn-home-label-overlap.png): the Training scorecard title and its description overlap. | Stack title and description in one flexible text column, with fixed icon and chevron columns. Check all rows, including longer and enlarged labels, for non-overlapping text. |
| LM-02 | P1 | Two private Practice queue captures: longer game titles leave an almost one-character column for attempts and due status. | Make each entry a title and a full-width metadata line, with the delete button in its own 44px column. Reproduce with fictional long names; keep readable word wrapping. |
| LM-03 | P1 | [Middlegames](before/02-middlegame-dock-overlap.png) and [Opening Study](before/05-opening-study-dock.png): the bottom dock covers board squares or lesson actions while visible. | Give Learn a viewport that reserves space for the dock and safe area. No board square, board action, or focused control should be hidden behind the visible dock. Check portrait, rotation, scrolling and keyboard focus. |
| LM-04 | P1 | [Opening navigation](before/04-opening-navigation-scrolled.png): the move chooser clips “Starting position” mid-label. | Use one width-aware selector aligned to the board. Verify the full active label, including the longest move text at a narrow viewport. |
| LM-05 | P2 | [Opening navigation](before/04-opening-navigation-scrolled.png): position status, a generic jump selector, checkpoint chips, and another dropdown compete. | Keep Review-style arrows and a single jump selector with clearly marked checkpoints. Remove only redundant presentation, not navigation capabilities. Verify exact-ply Review handoff. |
| LM-06 | P2 | [Middlegames](before/02-middlegame-dock-overlap.png): repeated heading, context, a scorecard shortcut and phase controls create a tall lead-in. | Shrink the context; place the prompt and turn near the board. Keep the scorecard shortcut below play, not before the board. Don’t make the board too small just to fit short screens. |
| LM-07 | P2 | [Training scorecard](before/03-scorecard-second-check.png): the instructions suggest practice first, but the accent button starts the retest immediately. | Make practice the primary next action; label skipping as a secondary action. Never imply the learner practised merely because a second check was started. Preserve saved attempts and timing. |
| LM-08 | P2 | [Training scorecard](before/03-scorecard-second-check.png): long introductory text and oversized gaps bury stage and next action. | Put stage, succinct instructions and the next action together. Use a consistent stacked action layout with 44px targets. |
| LM-09 | P2 | [Practice launcher](before/10-practice-launcher.png): due actions, starter skills and progress are spread across loose button clusters and repeated headings. | Give Start practice clear priority; group warmup and setup beneath it, use a regular skill layout, and make the queue distinct from its progress summary. |

Additional context: [opening catalogue](before/07-opening-catalogue.png) and [Middlegame endgame toolbar at scroll](before/01-middlegame-endgame-toolbar.png). The two Practice-list originals show account handles and are not published. LM-02 should use anonymized test data for new evidence.

## Release checks

- Reproduce the three layout blockers using these states rather than treating “toolbar present” as a pass.
- Run at 320–390px portrait, 844 × 390 landscape, and with enlarged text. Check actual text geometry and dock intersection, minimum touch targets, selector access, and chess/Review behavior.
- Keep browser emulation distinct from physical Android. Don't mark a finding closed until its before and after evidence is recorded.

## Proposed visual system

Use the existing dark green theme and blue board as the reference state, not a new theme or change to the default. Keep one quiet outer surface, one main heading, and a predictable 4/8/12/16/24 spacing scale. Use 16px horizontal screen gutters and 44px minimum interactive targets. List rows use one structure: icon, title over supporting text, optional right accessory. Longer titles and enlarged text get more height, never less text width.

**Board lessons:** Back/title → optional mode or phase row → concise goal/turn → square board → shared control row → one useful lesson action → optional details. Preserve the same board frame and square coordinates. Shared row order is Previous, Next, Open in Review when a real game exists, and Board tools at the right. Unsupported actions stay absent rather than becoming dead buttons; Flip stays in Board tools. A board is not pinned or shrunk until it is unreadable; on short phones it scrolls above the dock and can be reached in full.

**Non-board lessons and lists:** Use the same header, paragraph rhythm, list layout and action styles. Show state first. Give each view one primary task; use lower-emphasis actions for secondary tasks. Keep explanations available in context rather than deleting them.

**Dock:** Keep the existing five destinations. The proposed mock allots physical space to the dock and safe area. It does not sit on top of the scrolling content. The mock uses fixed frames; actual browser/PWA safe area, keyboard and rotation must be validated in implementation.

**Design gate:** Review the proposed mobile screens together before any production change. For implementation, compare matched states, use fictional long names, test portrait/landscape and enlarged text, and preserve progress, hints, rules and exact source moves. No production code is changed by this design.

## Review the proposal

- [Learn home](proposal/learn-home.png) · [Opening catalogue](proposal/opening-catalogue.png) · [Italian Game study](proposal/italian-study.png)
- [Middlegame lesson](proposal/middlegame-lesson.png) · [Training scorecard](proposal/training-scorecard.png) · [Practice and due queue](proposal/practice-queue.png)
- [Open the standalone design prototype](mobile-learn-prototype.html) after downloading it if GitHub shows source. It requires no server, account, or data access.

The standalone mock passed layout checks in Chromium at 320, 360, 414, 844 and 1280 CSS pixels, including no horizontal overflow, distinct dock and content rectangles, square boards, non-overlapping stacked labels, and 44px controls. At 360px with increased root text size the page did not overflow. Its sample move picker and disclosure were exercised. These are design checks, not app or physical-Android acceptance.
