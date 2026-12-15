# Master Openings

The [Learn flows and position practice plan](learn-position-practice.md) tracks durable lesson return and separate labels for games started from Learn.

Open **Learn → Openings** or use **Practice an opening** in New Game. Search by name, variation, or ECO. Each study line is the opening of its model game, so the key positions can be compared directly when switching views. The study line and model replay each remember their own move while the lesson is open.

- **Study line** shows the plans for both sides, last-move squares, and explanations at key moves.
- **Model game** replays the entire recorded game and jumps to the same key opening positions. The replay controls also support full-game replay in the existing Master Games trainer.
- **Learn the line** applies the book reply after each correct move and opens with White’s first move when drilling as Black. Use the hint or retry after a legal deviation, or send the deviating position to Stockfish.
- **Play the position against Stockfish** transfers the exact FEN into the existing New Game setup. Play uses the selected side, strength and time control. Once you start position practice, it autosaves separately from other games. After a reload, open **Games → ChessLens**, resume the **Position practice** game, and choose **Back to lesson**. This restores the recorded lesson step, including a saved drill deviation. Unsaved drills and catalogue searches are not covered by this recovery path.

## Game records

The app bundles individual historical move scores and basic game facts. The sources below identify the recorded games. ChessLens supplies original study notes. The bundle contains no source annotations, screenshots, site code, or commercial database export.

| Opening | Historical record |
| --- | --- |
| Italian Game, C54 | [Steinitz vs von Bardeleben, Hastings 1895](https://chess-console.com/classics/steinitz-von-bardeleben-1895) |
| Ruy López, C65 | [Morphy vs Anderssen, Paris 1858, game 3](https://classicchess.com/games/morphy-paul-vs-anderssen-adolf-18581222/) |
| Queen’s Gambit Accepted, D20 | [Perigal vs Anderssen, London 1851](https://historicchessgames.com/games/london-1851-perigal-anderssen-7/) |
| Sicilian Defense, B44 | [Morphy vs Anderssen, Paris 1858, game 9](https://classicchess.com/games/morphy-paul-vs-anderssen-adolf-18581227/) |
| Caro–Kann Defense, B15 | [Réti vs Tartakower, Vienna 1910](https://eloleague.in/games/reti-vs-tartakower-1910) |

## Verification

- `npm test` passed 132 tests, including legal reconstruction of all five model games, their documented lengths and results, and their annotated opening positions.
- The production build passed. Playwright passed 12 focused checks across desktop Edge and the emulated mobile viewport. These covered the two Master Openings flows, a real Stockfish reply from a selected opening position, old-game recovery, the existing Master Games bridge, the Review-to-Play handoff, drag play, and compact tabs.
- Verified on the [published build](https://github.com/lifehacker1/chesslens/actions/runs/49309318631) in mobile Chromium (407 × 904): Stockfish replied in Italian Game position practice, and resuming after reload returned to the saved 2…Nf6 deviation. Retry move accepted 2…Nc6.
- Physical Android acceptance remains pending.
