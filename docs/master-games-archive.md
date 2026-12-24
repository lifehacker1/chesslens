# Master Games archive

For the proposed 100+ grandmaster catalogue, 10,000+ game target, GitHub-to-phone pack delivery and bot validation, see the [new Grandmasters intelligence roadmap](grandmasters-intelligence-plan.md). The [first versioned delivery increment](grandmasters-pack-delivery.md) preserves the starter archive and keeps the larger pilot staged.

Build a browsable archive under **Learn → Master Games**. Let players search for a game, read a champion’s achievements and study focus, or explore a World Championship match. From a profile or match, open a curated game, try the move at a key position, and replay the complete game. Back should return to the profile or match with the catalogue search preserved.

## Starter collection

- **Games** combines the existing classics with three full championship game scores.
- **Players** profiles six champions from the selected matches. Each profile links achievements and a study focus to at least one playable game.
- **Championships** covers Havana 1921, Moscow 1960, and Reykjavík 1972. Each entry gives the participants, result and a featured game.
- Games and coaching positions are bundled locally. The existing Master Games replay, challenges, hints, and Play vs Stockfish flow handle the new games.

## Historical sources

Profiles use the [FIDE World Champions timeline](https://worldchesschampionship2023.fide.com/chess-champions). The 1972 match details were cross-checked with the [OlimpBase match record](https://www.olimpbase.org/~B-FISH/ind-wcc/wc1972-wch.html). The app transcribes historical move scores and basic match facts, and provides original study notes. The bundle includes no third-party annotations, media, or database exports.

| Game                               | Full score                                                                                                                                                                            | Study positions |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Lasker vs Capablanca, 1921 game 10 | [ChessBase](https://en.chessbase.com/newsroom/post/lasker-capablanca-solved?page=0) and [1921 match archive](https://classicchess.com/events/wcc-1921-capablanca-lasker/games/)       | 32…a4, 38…Ra2   |
| Botvinnik vs Tal, 1960 game 6      | [ChessKage game record](https://chesskage.com/en/games/botvinnik-tal-1960-game-6)                                                                                                     | 21…Nf4, 24…f3   |
| Fischer vs Spassky, 1972 game 6    | [ChessBase](https://en.chessbase.com/newsroom/post/50-years-ago-today-fischer-spassky-game-six?page=0) and [LaviChess score](https://lavichess.com/famous-games/fischer-spassky-1972) | 20.e4, 28.Rcf1  |

## Verification

- The production build and all 143 unit tests passed. The archive tests check linked records, move legality, complete game lengths, final results, and the recorded challenge moves.
- Four Playwright tests passed across desktop and mobile. The tests covered searching for a player, returning to the same catalogue search, opening a championship, solving a key move, replaying to the final position, and using the existing Stockfish handoff.

## Current players

The **Current players** tab uses the December 2026 FIDE classical rating snapshot and the November 2026 Lichess broadcast export. The starter catalogue includes 20 grandmasters (10 women and 10 men), selected by rating among players with enough usable games in that export. It includes 100 complete scores from 11 event sections. Each profile links to FIDE, and each game links to its original broadcast.

The Current players catalogue switch offers Starter (20 GMs, 100 scores), Expanded (67 GMs, 1,150 collected scores), and Downloads (verified pinned player versions). The Starter is the default; Expanded is optional and overlaps the Starter, so do not add the counts. The [normalized November pilot](../data/masters-pilot/README.md) is licensed CC BY-SA 4.0.

GitHub Pages serves the existing source files and the generated versioned packs documented above. Opening Current players checks the pointer and manifest and loads only the verified starter index. Selecting a game loads its event file; verified viewed scores can be cached separately for offline replay. The replay uses the shared study board and can hand off to Review at the selected ply. The public catalogue needs no server database.

For a refresh, download the [Lichess broadcast export](https://database.lichess.org/#broadcasts) and extract the text file from the [FIDE standard rating download](https://ratings.fide.com/download/standard_dec26frl.zip). Run the generator with the paths and rating month, then review the output and commit the refreshed files. Review obsolete event files when publishing a new snapshot.

```sh
node scripts/build-current-masters.mjs /path/to/broadcast.pgn.zst /path/to/ratings.txt 2026-12
```

The generator uses Node 24 and checks that all chosen scores can be replayed legally. It selects records, removes PGN comments and normalizes notation. Broadcast data is licensed CC BY-SA 4.0. See the [dataset notice](../public/data/masters/NOTICE.txt) for attribution and licensing.

For rounds 1–5 of the 2026 FIDE World Championship, the catalogue and PGN date tags use the [official round dates](https://worldchampionship.fide.com/games). The November export repeats an incorrect date across those rounds; the generator corrects these games by broadcast ID and omits the unverified UTC time. The move scores and original broadcast links are unchanged.

## Next-wave expansion: more Grandmasters & safe 1,000s-of-games pipeline

### 1. Historical World Champions & Landmark Matches Expansion

Extend `src/masterArchive.ts` and `src/masterGames.ts` across classical and modern eras using verified historical move scores (all third-party commentary stripped) and original ChessLens turning-point prompts:

- **Grandmaster Profiles to Add:** Paul Morphy, Wilhelm Steinitz, Alexander Alekhine, Vasily Smyslov, Tigran Petrosian, Anatoly Karpov, Garry Kasparov, Vladimir Kramnik, Magnus Carlsen, Ding Liren, Gukesh Dommaraju, Judit Polgár, Hou Yifan, and Ju Wenjun.
- **Championships & Landmark Tournaments to Add:** 1927 Buenos Aires (Capablanca vs. Alekhine), Zürich 1953 Candidates, 1985 Moscow (Karpov vs. Kasparov), 2000 London (Kasparov vs. Kramnik), 2013 Chennai (Anand vs. Carlsen), and 2024 Singapore (Ding vs. Gukesh).

### 2. Architecture for Safely Collecting & Serving 1,000s of Games (`2,500–5,000+` Initial Target)

Scaling from 100 games to **2,500–5,000+ verified GM games** (and later 10,000+) must respect legal licensing, upstream server limits, Git repository hygiene, and mobile browser performance:

1. **License & Provenance Safety (Zero Proprietary Scraping):**
   - Ingest **only** from pinned, explicitly licensed open data exports downloaded offline once per refresh cycle:
     - **Lichess Open Broadcast Database** (`.pgn.zst`, **CC BY-SA 4.0**) — retain `public/data/masters/NOTICE.txt`, CC BY-SA 4.0 license links, and per-game broadcast URLs.
     - **Lichess Open Puzzle & Opening Databases** (`.csv.zst` / TSV, **CC0 Public Domain**) — safe source for Stockfish-verified tactical/brilliancy positions and ECO names.
     - **FIDE Official Rating Lists** (`.zip`, factual IDs, federations, titles, and monthly ratings).
     - **Verified Historical Tournament Scores** — bare factual moves + headers only.
   - Strip all third-party prose comments (`{...}`), variations (`(...)`), and NAG symbols (`$1..$255`) during ingestion. Never run runtime or build-time web scrapers against third-party sites.

2. **Offline Stream Ingestion, Replay Verification & Deduplication (`scripts/build-masters-corpus.mjs`):**
   - Verify SHA-256 checksums of local `.zst` inputs (raw multi-GB archives stay out of Git via `.gitignore`).
   - Stream-decompress zstd frames in Node without loading full dumps into RAM.
   - Enforce strict quality gates: `Variant === "Standard"`, valid finished result (`1-0`, `0-1`, `1/2-1/2`), minimum length (`>= 15` plies to exclude walkovers/short draws where configured), verified FIDE GM ID or rating floor, and **full `chess.js` legal replay** from move 1 to final result.
   - Deduplicate across monthly exports by canonical normalized move-sequence hash + player/date fingerprint.
   - Auto-enrich each record at build time with **ECO code + Opening name** (matched against `src/openings.json`), ply count, and endgame material signature (e.g., rook ending, opposite-colour bishops).

3. **Zero-Bundle-Bloat Static Sharding & CI Gate:**
   - **Never bundle bulk PGNs into `src/*.ts`.** Initial JS bundle impact remains **0 KB**.
   - Emit one compact search index (`public/data/masters/index.json`, ~150–300 KB gzipped for 5,000 games) plus lazy-loaded event/era shards (`public/data/masters/shards/<shard-id>.json`, ~50–150 KB each) storing compact move strings and minimal headers.
   - `CurrentMasters.tsx` loads only `index.json` on entry, supports client-side search/filtering (**Player, Opening/ECO, Year/Event, Result**) with **30-per-page pagination**, fetches only the selected game's shard on click, and caches viewed shards on-demand for offline replay.
   - Add `scripts/verify-masters-corpus.mjs` in CI to assert schema validity, attribution/license completeness, duplicate-free IDs/move hashes, legal move replay, and maximum shard/total byte budgets well below GitHub Pages limits.
