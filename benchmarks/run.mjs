import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { Chess } from "chess.js";
import { createEngine, ENGINE_CONFIGS } from "./engine.mjs";
import { cachedEvaluation, positionKey, sha256 } from "./cache.mjs";
import { flaggedPlies, selectGames } from "./selection.mjs";

const { values } = parseArgs({
  options: {
    scope: { type: "string", default: "pilot" },
    "report-only": { type: "boolean", default: false },
    help: { type: "boolean", short: "h" },
  },
});
if (values.help) {
  console.log("npm run benchmark -- [--scope pilot|development|holdout] [--report-only]");
  process.exit(0);
}
const scope = values.scope;
if (!["pilot", "development", "holdout"].includes(scope)) throw new Error("Unknown scope: " + scope);
const base = dirname(fileURLToPath(import.meta.url));
const data = await readFile(join(base, "data/games.json"));
const manifest = JSON.parse(await readFile(join(base, "data/manifest.json"), "utf8"));
if (sha256(data) !== manifest.gamesSha256) throw new Error("Frozen dataset checksum mismatch");
const games = selectGames(JSON.parse(data), scope);
const expectedCount = { pilot: 5, development: 80, holdout: 20 }[scope];
if (games.length !== expectedCount) throw new Error("Unexpected game count in " + scope);
const cacheDir = join(base, "results/cache");
const outputDir = join(base, "results", scope);
const implementation = sha256(JSON.stringify(await Promise.all(
  ["engine.mjs", "engine-worker.mjs"].map(async (name) =>
    (await readFile(join(base, name), "utf8")).replaceAll("\r\n", "\n")),
)));
const engines = {};
const metrics = { searched: 0, reused: 0 };
const started = Date.now();

async function evaluateGame(kind, initialFen, moves, required) {
  const board = new Chess(initialFen);
  const history = [];
  const evaluations = Array(moves.length + 1).fill(null);
  for (let ply = 0; ply <= moves.length; ply++) {
    if (!required || required.has(ply)) {
      const key = positionKey([implementation, ENGINE_CONFIGS[kind]], initialFen, history);
      const entry = await cachedEvaluation(cacheDir, key, async () => {
        if (values["report-only"]) throw new Error("Missing cached search. Run without --report-only to resume.");
        engines[kind] ??= await createEngine(kind);
        return engines[kind].evaluate({ board, initialFen, moves: history });
      });
      evaluations[ply] = entry.value;
      metrics[entry.reused ? "reused" : "searched"]++;
    }
    if (ply < moves.length) history.push(board.move(moves[ply].lan).lan);
  }
  return evaluations;
}

// A checkpoint is durable after each completed search. Restarting recreates
// the game history from the frozen PGN and reuses matching positions.
try {
  for (const [index, game] of games.entries()) {
    const board = new Chess();
    board.loadPgn(game.pgn);
    const moves = board.history({ verbose: true });
    const initialFen = moves[0].before;
    game.lite = await evaluateGame("lite", initialFen, moves);
    let required;
    if (game.group === "targeted") {
      game.targetedPlies = flaggedPlies(moves, game.lite);
      required = new Set(game.targetedPlies.flatMap((ply) => [ply - 2, ply - 1, ply]).filter((n) => n >= 0));
    }
    game.full = await evaluateGame("full", initialFen, moves, required);
    console.log(`[${index + 1}/${games.length}] ${game.id} · ${moves.length} plies · ${metrics.searched} new, ${metrics.reused} cached so far`);
  }
} finally {
  await Promise.all(Object.values(engines).map((engine) => engine.close()));
}
await mkdir(outputDir, { recursive: true });
const { writeReport } = await import("./report.mjs");
await writeReport({ games, outputDir, scope });
const run = {
  scope, games: games.length, datasetSha256: manifest.gamesSha256, engineImplementation: implementation,
  engines: ENGINE_CONFIGS, ...metrics, elapsedSeconds: Math.round((Date.now() - started) / 1000),
};
await writeFile(join(outputDir, "run.json"), JSON.stringify(run, null, 2) + "\n");
console.log(`Completed in ${run.elapsedSeconds}s. Open ${join(outputDir, "report.html")}`);
