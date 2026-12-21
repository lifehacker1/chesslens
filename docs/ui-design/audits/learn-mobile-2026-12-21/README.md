# Learn mobile UI audit • December 21, 2026

Scope: ten phone screenshots supplied for this audit (921 × 2048 image pixels; not measured CSS viewport dimensions). They document the user's experience after the initial shared-toolbar work. The screenshots do not identify the device model, browser/PWA mode, font scaling, or deployed revision, so none is assumed. Game Review is the reference for board controls; keep chess behavior, saved practice, hints, and exact Review handoffs.

## Revision 2 • Game Review reference (December 22, 2026 IST)

Mohan likes the existing Game Review design. **Keep Review itself and the bottom dock unchanged**, including dock placement, styling, destinations, and scroll auto-hide. Address obscured Learn content only through the Learn content's own spacing/scroll clearance. The proposal shows the dock in its visible state; it is not a replacement dock or a simulation of the existing auto-hide behavior.

- **One Board tools menu**: Match the existing Review menu pattern. Put **Open in Game Review** here alongside supported position actions; it must open the exact selected ply or checkpoint. Show it only where a source game exists. Keep lesson tasks like Hint, Reveal or Retry in context, not in the board menu. No duplicated visible Open in Review button.
- **One horizontal move strip on replays**: Previous and Next flank swipeable moves. A fixed center dot and outlined selected move mark what the board is showing. Tapping a move or stepping centers it; a swipe selects the move that settles beneath the dot. The start and end can also center. Keep a readable selected move label and keyboard/screen reader support; do not rely on color alone.
- **Don't leak answers**: A checkpoint or position drill shows context and supported navigation only. Don't show the source game's future moves in a blind exercise. Full move strips are for replayable lines, such as Opening Study, Model Games and Master Game replays.
- See [the closed menu with the centered move](proposal/italian-study.png) and [the same design with Board tools open](proposal/italian-study-menu.png). The prototype uses a few fixed sample positions, not the production app.

## Screenshot-by-screenshot review (submission order)

| Screenshot | What the image shows | Design decision |
| --- | --- | --- |
| 1. [Capablanca endgame, scrolled](before/01-middlegame-endgame-toolbar.png) | The toolbar is already directly under the board, so the earlier shared-control change is visible. But the bright next arrow and bright Play 15+10 compete with solving the task; the bare source link sits in another visual tier. | Keep the familiar toolbar geometry. Use lower emphasis for transport; put the lesson feedback and one primary lesson action on one rhythm; put source credit in the lesson details. |
| 2. [Capablanca endgame, top](before/02-middlegame-dock-overlap.png) | The title stack and prominent scorecard shortcut take up the first screen, and the floating dock covers the lower board ranks. This is a layout issue, not a chess issue. | Move the scorecard shortcut after the exercise. Use one compact lesson header and give Learn content enough scroll clearance to get the board into view without changing the dock. |
| 3. [Scorecard between checks](before/03-scorecard-second-check.png) | It says to practise first but highlights starting the second check. Large vertical gaps separate the instructions, stage and actions. | Lead with “First check complete,” make practice primary, and offer a clearly optional “Start second check without practice.” Preserve the 90-second rule and keep answers hidden. |
| 4. [Italian Game, scrolled](before/04-opening-navigation-scrolled.png) | “Starting position” is clipped. Progress, all-move navigation, checkpoint chips, and a second key-position picker crowd the area below the board. The board being partly offscreen after scrolling is not itself a bug. | Keep step arrows and one horizontal move strip. Use a center dot plus a highlighted current move, and place direct first/last and key-position actions in Board tools. |
| 5. [Italian Game, top](before/05-opening-study-dock.png) | The mode switch runs directly into the board; further down, the dock can cover the controls and play action. Layout and action spacing change abruptly from one region to another. | Use a deliberate gap after tabs; one board/toolbar group; then move navigation and details. Correct Learn scroll clearance without redesigning or changing the dock. |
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
| LM-03 | P1 | [Middlegames](before/02-middlegame-dock-overlap.png) and [Opening Study](before/05-opening-study-dock.png): the bottom dock covers board squares or lesson actions while visible. | Preserve the existing dock and auto-hide. Adjust Learn content scroll clearance so users can bring any square, action or focused control fully above the visible dock. Check portrait, rotation, scrolling and keyboard focus. |
| LM-04 | P1 | [Opening navigation](before/04-opening-navigation-scrolled.png): the move chooser clips “Starting position” mid-label. | Replace the clipped selector with the centered move strip. Verify the active label stays readable on narrow screens. |
| LM-05 | P2 | [Opening navigation](before/04-opening-navigation-scrolled.png): position status, a generic jump selector, checkpoint chips, and another dropdown compete. | Use one horizontal move strip with Previous/Next, and consolidate direct jump actions in the shared menu. Remove only redundant presentation, not navigation capabilities. Verify exact-ply Review handoff. |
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

**Board lessons:** Back/title → optional mode or phase row → concise goal/turn → square board → shared control row → one useful lesson action → optional details. Preserve the same board frame and square coordinates. For replayable lines, Previous and Next flank the move strip and Board tools sits below at the right. Open in Game Review (when sourced), Flip and other supported board actions are inside that menu. No-source or blind activities do not show unavailable actions or future moves. On short phones keep the board readable and let Learn scroll each part into reach; do not shrink it to force everything above the fold.

**Non-board lessons and lists:** Use the same header, paragraph rhythm, list layout and action styles. Show state first. Give each view one primary task; use lower-emphasis actions for secondary tasks. Keep explanations available in context rather than deleting them.

**Dock:** Preserve the current design, five destinations, behavior, and auto-hide. The static handset frames show its visible state only. In implementation, make any needed clearance adjustment in Learn content, not in the dock or its auto-hide logic.

**Design gate:** Review the proposed mobile screens together before any production change. For implementation, compare matched states, use fictional long names, test portrait/landscape and enlarged text, and preserve progress, hints, rules and exact source moves. No production code is changed by this design.

## Review the proposal

- [Learn home](proposal/learn-home.png) · [Opening catalogue](proposal/opening-catalogue.png) · [Italian Game study](proposal/italian-study.png)
- [Middlegame lesson](proposal/middlegame-lesson.png) · [Training scorecard](proposal/training-scorecard.png) · [Practice and due queue](proposal/practice-queue.png)
- [Open the standalone design prototype](mobile-learn-prototype.html) after downloading it if GitHub shows source. It requires no server, account, or data access.

The revised standalone mock checks horizontal movement, first/last, keyboard steps, menu focus/dismissal, and a simulated exact-move Review destination. Chromium checks cover 320, 360, 414, 844 and 1280 CSS pixels. These are prototype checks, not tests of the running app or a physical Android acceptance.

## Optional board appearance and Max board view (December 22, 2026 IST)

[Piece set preview](proposal/rounded-classic-pieces.png) · [Max board portrait](proposal/max-board-view.png) · [Standalone options mock](board-options-prototype.html)

- **Rounded Classic** is an original optional set of ivory and graphite vector pieces, with stronger outlines and rounded, distinct silhouettes. Put it in the existing **Board appearance → Piece design** picker. Classic Green already exists as a board palette; recommend the pairing but don't couple the choices. Choosing these pieces never changes the app theme, board palette, or defaults.
- **Max board view** is an opt-in view reached from **Board tools**. Use the largest square that fits between safe insets and currently visible controls; on short landscape screens the controls can sit alongside it. Keep an obvious **Exit Max board**, the centered move strip and other essentials when applicable, and clocks/turn when playing a game. Position, game clock, orientation, and selected move must survive entry and exit. A coordinate option stays independent, and coordinates remain accessible. No duplicate fullscreen/focus control in Review or New Game: build on their existing Expand board / Focused Play when applicable. Preserve dock appearance and auto-hide; do not hide or replace it as part of Max board.
- Mock scope: a fixed Italian Game position, six piece shapes in each color, green/blue palette selection, and standard/Max size switching. It is not a running chess game or an Android device test.


## Moves layout and interaction reuse (December 22, 2026 IST)

[Vertical list preview](proposal/italian-study-vertical.png) · [Board tools layout setting](proposal/moves-layout-menu.png)

- **Board tools → Moves layout → Horizontal strip / Vertical list.** Horizontal is the proposed default for Learn replays. Vertical follows Game Review’s numbered rows, with White and Black moves side by side. Both show the selected move using the same outline and accessible current state. They reference one current position: switching preserves the exact move, board orientation and game, and brings the selection into view within the strip or list. Save the choice for Learn replays, not as a change to Review's default. Do not invent accuracy, grades, or badges for unanalyzed lessons.
- **Reuse Game Review's behavior instead of cloning it.** Share its board tools and extract/reuse its move row, current-selection pattern, and replay navigation where useful. Use the existing touch feedback preference and shared short vibration helper only on supported devices, once per committed move, not on every scroll pixel or on passive layout switches.
- **Reuse the existing MobileShell dock.** Preserve its layout, settings and scroll auto-hide semantics. Any Learn-specific reachability fixes belong in Learn content. Don't introduce a second dock, force vibration, or reset the app's preferences. No move strip or vertical list reveals unsolved drill moves.
- Prototype checks verify both modes, selected move preservation, list and arrow navigation, exact-move destination preview, and narrow viewport fit. Vibration and dock auto-hide are reuse requirements for later implementation, not simulated or claimed tested in the mock.

The user identified the third-party visual reference as Chess.com. Rounded Classic uses original SVG artwork; do not copy, trace, or redistribute Chess.com art in the app or public repo without permission that covers that use. See [Chess.com User Agreement, Intellectual Property](https://www.chess.com/legal/user-agreement).
