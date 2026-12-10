# Master Games archive

Build a browsable archive under **Learn → Master Games**. Let players search for a game, read a champion’s achievements and study focus, or explore a World Championship match. From a profile or match, open a curated game, try the move at a key position, and replay the complete game. Back should return to the profile or match with the catalogue search preserved.

## Starter collection

- **Games** combines the existing classics with three full championship game scores.
- **Players** profiles six champions from the selected matches. Each profile links achievements and a study focus to at least one playable game.
- **Championships** covers Havana 1921, Moscow 1960, and Reykjavík 1972. Each entry gives the participants, result and a featured game.
- Games and coaching positions are bundled locally. The existing Master Games replay, challenges, hints, and Play vs Stockfish flow handle the new games.

## Historical sources

Profiles use the [FIDE World Champions timeline](https://worldchesschampionship2023.fide.com/chess-champions). The 1972 match details were cross-checked with the [OlimpBase match record](https://www.olimpbase.org/~B-FISH/ind-wcc/wc1972-wch.html). The app transcribes historical move scores and basic match facts, and provides original study notes. The bundle includes no third-party annotations, media, or database exports.

| Game | Full score | Study positions |
| --- | --- | --- |
| Lasker vs Capablanca, 1921 game 10 | [ChessBase](https://en.chessbase.com/newsroom/post/lasker-capablanca-solved?page=0) and [1921 match archive](https://classicchess.com/events/wcc-1921-capablanca-lasker/games/) | 32…a4, 38…Ra2 |
| Botvinnik vs Tal, 1960 game 6 | [ChessKage game record](https://chesskage.com/en/games/botvinnik-tal-1960-game-6) | 21…Nf4, 24…f3 |
| Fischer vs Spassky, 1972 game 6 | [ChessBase](https://en.chessbase.com/newsroom/post/50-years-ago-today-fischer-spassky-game-six?page=0) and [LaviChess score](https://lavichess.com/famous-games/fischer-spassky-1972) | 20.e4, 28.Rcf1 |

## Verification

- The production build and all 143 unit tests passed. The archive tests check linked records, move legality, complete game lengths, final results, and the recorded challenge moves.
- Four Playwright tests passed across desktop and mobile. The tests covered searching for a player, returning to the same catalogue search, opening a championship, solving a key move, replaying to the final position, and using the existing Stockfish handoff.
