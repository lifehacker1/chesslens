// Internal development sample; source archive is immutable, CC BY-SA 4.0.
import { Chess } from "chess.js";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
const hash = (x) => createHash("sha256").update(x).digest("hex");
const archive = Buffer.concat(
  [0, 1, 2, 3].map((i) =>
    readFileSync(
      "data/masters-pilot/august-november-2026.v3.json.gz.part-" +
        String(i).padStart(2, "0"),
    ),
  ),
);
if (
  hash(archive) !==
  "1c842f0973248a661533e3a5e55d75d8353d65080df9f80c4a14b1b5f5a7f775"
)
  throw Error("Unexpected normalized source archive");
const files = JSON.parse(
  gunzipSync(archive, { maxOutputLength: 25 * 1024 * 1024 }).toString("utf8"),
).files;
const index = JSON.parse(files["index.json"]);
const ranked = [...index.games]
  .filter((g) => !g.players.includes("5000017"))
  .map((g) => ({ game: g, rank: hash("chesslens-bot-calibration-v1:" + g.id) }))
  .sort((a, b) => a.rank.localeCompare(b.rank));
const buckets = new Map(
  ["opening", "middlegame", "endgame"].flatMap((phase) =>
    ["w", "b"].map((turn) => [phase + ":" + turn, []]),
  ),
);
const events = new Set(),
  positions = new Set(),
  scores = new Map();
for (const { game } of ranked) {
  if (events.has(game.event)) continue;
  const shard = game.shard || game.event;
  if (!scores.has(shard))
    scores.set(shard, JSON.parse(files["events/" + shard + ".json"]));
  const parsed = new Chess();
  try {
    parsed.loadPgn(scores.get(shard)[game.id]);
  } catch {
    continue;
  }
  const history = parsed.history({ verbose: true });
  const initial = history[0]?.before;
  if (!initial) continue;
  const board = new Chess(initial);
  const candidates = [];
  for (const [i, move] of history.entries()) {
    board.move(move);
    if (board.isGameOver() || board.moves().length < 2) continue;
    const nonpawn = board
      .board()
      .flat()
      .filter((p) => p && p.type !== "p" && p.type !== "k").length;
    const ply = i + 1;
    const phase =
      ply >= 10 && ply <= 20 && nonpawn >= 10
        ? "opening"
        : ply >= 25 && nonpawn >= 8
          ? "middlegame"
          : ply >= 40 && nonpawn <= 6
            ? "endgame"
            : null;
    if (!phase) continue;
    const key = phase + ":" + board.turn(),
      fen = board.fen(),
      canonical = fen.split(" ").slice(0, 4).join(" ");
    if (buckets.get(key).length >= 12 || positions.has(canonical)) continue;
    candidates.push({
      key,
      phase,
      turn: board.turn(),
      fen,
      canonical,
      ply,
      rank: hash(game.id + ":" + ply),
    });
  }
  if (!candidates.length) continue;
  candidates.sort(
    (a, b) =>
      buckets.get(a.key).length - buckets.get(b.key).length ||
      a.rank.localeCompare(b.rank),
  );
  const chosen = candidates[0],
    bucket = buckets.get(chosen.key);
  bucket.push({
    gameId: game.id,
    event: game.event,
    date: game.date,
    source: game.source,
    phase: chosen.phase,
    turn: chosen.turn,
    ply: chosen.ply,
    fen: chosen.fen,
    split: bucket.length < 6 ? "calibration" : "validation",
  });
  events.add(game.event);
  positions.add(chosen.canonical);
  if ([...buckets.values()].every((a) => a.length === 12)) break;
}
const rows = [...buckets.values()].flat();
if (rows.length !== 72)
  throw Error("Insufficient balanced sample " + rows.length);
const sample = {
  schemaVersion: 1,
  sourceCatalogue:
    "8cf3d098d3a9c89d0b4af448de46af428afc030d4db829d03dc8607cce9acb82",
  license: "CC-BY-SA-4.0",
  criteria:
    "seeded game ID order, distinct events and canonical positions, balanced phase and color, Anand games excluded; one per event",
  rows,
};
const text = JSON.stringify(sample, null, 2) + "\n";
const sha = hash(text);
if (sha !== "8119af51a47fc831c6405755e3f9061fc4bef6ddc675b626e742ca16d9353aeb")
  throw Error("Frozen calibration sample changed");
const output = process.argv[2];
if (!output)
  throw Error(
    "Usage: node scripts/prepare-bot-calibration-sample.mjs <new-output>",
  );
writeFileSync(output, text, { flag: "wx" });
console.log(rows.length, events.size, positions.size, sha);
