import { mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: {
  player: { type: "string", default: "zohhon" },
  limit: { type: "string", default: "100" },
} });
const player = values.player.toLowerCase();
const limit = Number(values.limit);
if (!/^[a-z0-9_-]+$/.test(player) || !Number.isSafeInteger(limit) || limit < 1)
  throw new Error("Provide a Chess.com username and a positive game limit.");
const base = "https://api.chess.com/pub/player/" + player + "/games/";
async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Chess.com API returned ${response.status} for ${url}`);
  return response.json();
}
const { archives } = await get(base + "archives");
const games = new Map();
for (const url of [...archives].reverse()) {
  if (!url.startsWith(base) || !/^\d{4}\/\d{2}$/.test(url.slice(base.length)))
    throw new Error("Unexpected URL in archive index.");
  const month = await get(url);
  for (const game of month.games.sort((a, b) => b.end_time - a.end_time)) {
    if (game.rules !== "chess" || !game.pgn || !game.url || games.has(game.url)) continue;
    games.set(game.url, {
      url: game.url,
      endTime: game.end_time,
      timeClass: game.time_class,
      pgn: game.pgn,
      chessComAccuracy: game.accuracies ?? null,
    });
    if (games.size === limit) break;
  }
  if (games.size === limit) break;
}
const rows = [...games.values()];
const directory = new URL("./results/chesscom/", import.meta.url);
await mkdir(directory, { recursive: true });
await Promise.all([
  writeFile(new URL(player + ".json", directory), JSON.stringify({ player, source: base + "archives", games: rows }, null, 2) + "\n"),
  writeFile(new URL(player + ".pgn", directory), rows.map(game => game.pgn.trim()).join("\n\n") + "\n"),
]);
console.log(`Exported ${rows.length} games for ${player}, ${rows.filter(game => game.chessComAccuracy).length} with published accuracy. Files are in benchmarks/results/chesscom/.`);
