# Review benchmark

Run `npm run benchmark` from the repository with its npm dependencies and Node 24. It analyses five development games with both Stockfish builds and writes HTML and JSON under `benchmarks/results/pilot/`. Run the same command again to reuse position checkpoints. Add `-- --report-only` to rebuild the report exclusively from completed searches.

The frozen [dataset manifest](data/manifest.json) records the source, selection and checksum. The sample uses 10+0 games from a historical Lichess archive. Results apply to this sample and these engine budgets.

Lite searches to depth 12. Full searches up to 200,000 nodes. Both use one thread, 16 MB of hash and three requested candidate lines. A node cap can leave the returned best move without an exact score. The runner saves the latest exact principal evaluation in that case and records the unscored recommendation separately.

Use `npm run benchmark -- --scope development` to analyse the 80 development games. Full covers the pilot, one additional preselected game per rating band and flagged moves in the remaining games. Use `npm run benchmark -- --scope holdout` after choosing the scoring approach to evaluate the 20 reserved games. The local cache preserves starting FEN, move history and engine settings as part of each checkpoint key.

Run `npm run test:benchmark` for the benchmark checks. The GitHub Actions workflow can run the pilot on relevant pushes to main and supports manual larger runs.

For a separate personal export, run `npm run benchmark:export-chesscom -- --player zohhon --limit 100`. This reads the public monthly archives and writes PGN and JSON under `benchmarks/results/chesscom/`. Published accuracy, when available, is copied into the JSON. The export is separate from the Lichess benchmark and contains no signed-in Game Review details.

Run `npm run benchmark:review-queue -- --player zohhon` to generate an HTML queue with links to games missing one or both published scores. Open each game and choose Game Review on Chess.com. Regenerate the export and queue after Chess.com publishes new scores.

## Personal-library capacity (opt-in, not CI latency gate)

[Requirements and baseline](../docs/personal-library-capacity.md) document the
500–1,000-game bottlenecks and planning for larger personal libraries and Learn
cache scopes. Run `npm run build` and a local production preview on port 4211,
then `node benchmarks/library-capacity.mjs`. Configure
`CHESSLENS_CAPACITY_COUNTS`, `CHESSLENS_CAPACITY_MODE` and
`CHESSLENS_CAPACITY_STOP_MS` for staged runs. The harness refuses a non-loopback
origin and uses only isolated synthetic data with no real user games. Do not
run the opt-in large cases as a routine CI timing gate.
