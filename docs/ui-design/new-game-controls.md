# New Game controls and clock

Untimed is the default. Timed presets are 1+0, 3+0, 3+2, 5+0, 10+0, 15+10, and 30+0. White's clock starts when Start game is pressed, including when the engine plays White. From a custom position, the side to move starts. A submitted legal move adds any preset increment and switches the clock, including after a promotion choice. Engine search uses its existing budget and consumes engine clock time.

The saved clock uses the turn start timestamp and remaining time for both sides. Time continues during reload, tab switches and when the app is closed. An expired game is settled when the workspace next opens. In this local practice preset, running out of time loses the game. Undo is available in untimed play. Restart resets both clocks. Ending or completing the game freezes them.

The light concept sheet guides the typography, rounded surfaces and inset dock with a filled active item. The dark concept sheet guides the surface treatment of Current. Theme, board colours and pieces continue to use independent settings.

## Audit evidence

The baseline comparison uses the checked-in [6 December New Game captures](audits/new-game-2026-12-06/README.md) under its `after/` directory. They show the visual starting point for this follow-up. The unchanged local app separately passed four play cases covering White's pawn move, Black's orientation and resuming the engine turn on desktop and mobile. The reported pawn failure did not reproduce in those cases.

| Observation | Change and verification |
| --- | --- |
| The setup board looks playable before Start game, although move input is locked. | The setup explains when pieces unlock. Browser checks exercise White pointer input and Black keyboard/touch input from a review position. |
| Promotion sits below the board throughout standard play. | Play presents a focusable picker only after a legal promotion destination is selected. The piece stays on its original square until a choice is made. Desktop and mobile tests exercise all four legal choices. |
| Player rows lack real clocks. | Each timed game has saved clocks with an active-colour indicator. Tests check turn switching, reload expiry, late engine replies and stored timeout results. |
| The mobile dock was flush to the screen edge, with square outer corners. | New Game applies shared dock inset, radius, item height and elevation tokens to the existing navigation component. The active destination uses semantic accent ink and fill. Desktop labels remain on one line. |
| Mockups establish a type hierarchy, but do not identify a font face. | Keep the app's existing type family and apply shared size, line height and control radius tokens. Use the shared action, panel and action-group components for new screen controls. |

The capture script records actual computed type, padding, borders, radius, shadow, backdrop and geometry for the title, main action and dock at 360 × 640, 390 × 844, 844 × 390 and 1440 × 900. Run it against the production preview and save to a fresh folder. Inspect each screenshot at its original viewport and check reduced motion, solid surfaces and state preservation before using the same tokens on another tab.
