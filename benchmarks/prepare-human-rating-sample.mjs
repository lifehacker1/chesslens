import fs from "node:fs";
import { createHash } from "node:crypto";
import { Chess } from "chess.js";
const [dir, reportPath, out] = process.argv.slice(2);
if (!dir || !reportPath || !out)
  throw Error(
    "Usage: node benchmarks/prepare-human-rating-sample.mjs <temporary-prefix-dir> <source-report.json> <new-sample.json>",
  );
const sources = JSON.parse(fs.readFileSync(reportPath));
const bands = [
  [800, 1199],
  [1200, 1599],
  [1600, 1999],
  [2000, 2399],
];
const phases = ["opening", "middlegame", "endgame"];
const colors = ["w", "b"];
const cells = bands.flatMap(([lo, hi]) =>
  phases.flatMap((p) =>
    colors.map((c) => ({ band: lo + "-" + hi, phase: p, side: c })),
  ),
);
const target = 4,
  rows = [],
  counts = {},
  seenPositions = new Set(),
  seenPlayers = new Set();
const sha = (s) => createHash("sha256").update(s).digest("hex");
function phase(board, ply) {
  const pieces = board.board().flat().filter(Boolean),
    nonp = pieces.filter((p) => p.type !== "k" && p.type !== "p").length;
  if (ply >= 8 && ply <= 18 && nonp >= 10) return "opening";
  if (ply >= 20 && nonp >= 8) return "middlegame";
  if (ply >= 36 && nonp <= 4 && pieces.length >= 5) return "endgame";
  return null;
}
for (const [index, source] of sources.entries()) {
  const split = index === 0 ? "development" : "holdout";
  const raw = fs.readFileSync(dir + "/" + source.month + ".pgn", "utf8");
  const records = raw.split(/\n(?=\[Event ")/);
  if (records.length !== source.completeRecords)
    throw Error(
      "record count mismatch " +
        records.length +
        " vs " +
        source.completeRecords,
    );
  const candidate = [];
  for (const [ordinal, record] of records.entries()) {
    const header = record.split(/\r?\n\r?\n/, 1)[0];
    const h = Object.fromEntries(
      [...header.matchAll(/^\[(\w+) "([^"]*)"\]/gm)].map((m) => [m[1], m[2]]),
    );
    if (
      !/^Rated Rapid game$/.test(h.Event || "") ||
      h.WhiteTitle === "BOT" ||
      h.BlackTitle === "BOT" ||
      h.TimeControl !== "600+0" ||
      !["1-0", "0-1", "1/2-1/2"].includes(h.Result) ||
      h.Termination !== "Normal"
    )
      continue;
    const w = Number(h.WhiteElo),
      b = Number(h.BlackElo),
      band = bands.find(([lo, hi]) => w >= lo && w <= hi && b >= lo && b <= hi);
    if (
      !band ||
      Math.abs(w - b) > 200 ||
      !h.White ||
      !h.Black ||
      h.White.toLowerCase() === h.Black.toLowerCase()
    )
      continue;
    candidate.push({
      ordinal,
      record,
      h,
      band: band.join("-"),
      rank: sha("chesslens-human-rating-v1:" + source.month + ":" + ordinal),
    });
  }
  candidate.sort((a, b) => a.rank.localeCompare(b.rank));
  const remaining = new Map(
    cells.map((c) => [c.band + ":" + c.phase + ":" + c.side, target]),
  );
  const countsBefore = (counts[split] = {
    qualifying: candidate.length,
    parsed: 0,
    rejected: 0,
    chosen: 0,
  });
  for (const g of candidate) {
    if ([...remaining.values()].every((n) => n === 0)) break;
    const players = [g.h.White.toLowerCase(), g.h.Black.toLowerCase()];
    if (players.some((p) => seenPlayers.has(p))) continue;
    const board = new Chess();
    try {
      board.loadPgn(g.record);
      countsBefore.parsed++;
    } catch {
      countsBefore.rejected++;
      continue;
    }
    const history = board.history({ verbose: true });
    const replay = new Chess();
    const available = [];
    for (const [ply, move] of history.entries()) {
      const p = phase(replay, ply),
        side = replay.turn(),
        key = g.band + ":" + p + ":" + side,
        fen = replay.fen(),
        fkey = fen.split(" ").slice(0, 4).join(" ");
      if (
        remaining.get(key) > 0 &&
        !seenPositions.has(fkey) &&
        replay.moves().length >= 4 &&
        !replay.inCheck()
      ) {
        available.push({
          ply,
          fen,
          fkey,
          side,
          phase: p,
          key,
          played: move.lan,
          rank: sha(g.rank + ":" + ply),
        });
      }
      replay.move(move);
    }
    available.sort(
      (a, b) =>
        remaining.get(b.key) - remaining.get(a.key) ||
        a.rank.localeCompare(b.rank),
    );
    const row = available[0];
    if (!row) continue;
    const rating =
      row.side === "w" ? Number(g.h.WhiteElo) : Number(g.h.BlackElo);
    const opponentRating =
      row.side === "w" ? Number(g.h.BlackElo) : Number(g.h.WhiteElo);
    rows.push({
      split,
      sourceMonth: source.month,
      sourceOrdinal: g.ordinal,
      band: g.band,
      phase: row.phase,
      side: row.side,
      ply: row.ply,
      fen: row.fen,
      played: row.played,
      rating,
      opponentRating,
      timeControl: "600+0",
    });
    remaining.set(row.key, remaining.get(row.key) - 1);
    seenPositions.add(row.fkey);
    players.forEach((p) => seenPlayers.add(p));
    countsBefore.chosen++;
  }
  countsBefore.unfilled = [...remaining].filter(([, n]) => n > 0);
  if (countsBefore.unfilled.length) throw Error(JSON.stringify(countsBefore));
}
const data = {
  schemaVersion: 1,
  description:
    "Bounded CC0 archive prefixes, two distinct months, rated 10+0 normal-completion rapid games, both observed pregame Glicko2 ratings in band within 200, one position per game and no repeated players across all selected samples; no identity data included.",
  sources,
  counts,
  rows,
};
fs.writeFileSync(out, JSON.stringify(data, null, 2) + "\n");
console.log(JSON.stringify(counts));
console.log(
  "rows",
  rows.length,
  "positions",
  seenPositions.size,
  "distinct players",
  seenPlayers.size,
  "sha",
  sha(fs.readFileSync(out)),
);
