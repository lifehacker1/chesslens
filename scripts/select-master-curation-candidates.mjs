// Metadata-diverse candidates only; not "best games" or engine/coach assessment.
// Input must be an independently verified, normalized corpus stage.
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const weights = {
  side: 16,
  result: 10,
  event: 12,
  opening: 8,
  clock: 4,
  length: 3,
};
function categories(r) {
  return [
    ["side", r.side],
    ["result", r.outcome],
    ["event", r.event],
    ["opening", r.eco.slice(0, 2)],
    ["clock", r.clock],
    ["length", r.plies < 40 ? "short" : r.plies < 80 ? "medium" : "long"],
  ];
}
export function chooseCoverageCandidates(rows, target = 50) {
  if (!Number.isSafeInteger(target) || target < 1 || target > rows.length)
    throw Error("Invalid candidate target");
  const selected = [],
    available = new Map(rows.map((r) => [r.id, r])),
    count = new Map();
  if (available.size !== rows.length)
    throw Error("Duplicate candidate game ID");
  const key = ([k, v]) => k + ":" + v;
  for (let i = 0; i < target; i++) {
    let best,
      bestScore = -Infinity;
    for (const r of available.values()) {
      const score = categories(r).reduce(
        (sum, c) =>
          sum +
          Math.floor(
            (weights[c[0]] * 1000000) / (1 + (count.get(key(c)) ?? 0)),
          ),
        0,
      );
      if (score > bestScore || (score === bestScore && r.id > best.id)) {
        best = r;
        bestScore = score;
      }
    }
    const newCoverage = categories(best)
      .filter((c) => !count.has(key(c)))
      .map(key);
    selected.push({ id: best.id, newCoverage });
    available.delete(best.id);
    for (const c of categories(best))
      count.set(key(c), (count.get(key(c)) ?? 0) + 1);
  }
  return selected;
}
function summarize(rows) {
  const counts = (field) =>
    rows.reduce((acc, r) => {
      acc[r[field]] = (acc[r[field]] ?? 0) + 1;
      return acc;
    }, Object.create(null));
  const clocks = counts("clock");
  return {
    games: rows.length,
    colors: counts("side"),
    outcomes: counts("outcome"),
    events: new Set(rows.map((r) => r.event)).size,
    openingFamilies: new Set(rows.map((r) => r.eco.slice(0, 2))).size,
    knownClocks: rows.length - (clocks.unknown ?? 0),
    clocks,
  };
}
export function buildCoverageCandidates(index, getScore, target = 50) {
  const ids = new Set(),
    roster = new Map(index.players.map((p) => [p.id, p])),
    byPlayer = new Map();
  if (roster.size !== index.players.length) throw Error("Duplicate player ID");
  for (const g of index.games) {
    if (ids.has(g.id)) throw Error("Duplicate game ID");
    ids.add(g.id);
    const pgn = getScore(g);
    if (typeof pgn !== "string") throw Error("Missing score");
    const tags = Object.fromEntries(
      [...pgn.matchAll(/^\[(\w+) "((?:[^"\\]|\\.)*)"\]$/gm)].map(([, k, v]) => [
        k,
        v,
      ]),
    );
    if (
      tags.Result !== g.result ||
      !["1-0", "0-1", "1/2-1/2"].includes(g.result)
    )
      throw Error("Score/result mismatch");
    if (
      new Set(g.players).size !== g.players.length ||
      !/^[A-E][0-9]{2}$/.test(g.eco)
    )
      throw Error("Invalid canonical association");
    for (const id of g.players) {
      const side =
        tags.WhiteFideId === id && tags.BlackFideId !== id
          ? "white"
          : tags.BlackFideId === id && tags.WhiteFideId !== id
            ? "black"
            : null;
      if (!side || !roster.has(id)) throw Error("Unresolved identity");
      const outcome =
        g.result === "1/2-1/2"
          ? "draw"
          : (g.result === "1-0") === (side === "white")
            ? "win"
            : "loss";
      const clock =
        tags.TimeControl && !["?", "-"].includes(tags.TimeControl)
          ? tags.TimeControl
          : "unknown";
      if (!byPlayer.has(id)) byPlayer.set(id, []);
      byPlayer.get(id).push({
        id: g.id,
        side,
        outcome,
        event: g.event,
        eco: g.eco,
        clock,
        plies: g.plies,
      });
    }
  }
  const profiles = [];
  for (const [playerId, rows] of [...byPlayer].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  )) {
    if (rows.length < target) continue;
    const candidates = chooseCoverageCandidates(rows, target);
    const rowById = new Map(rows.map((r) => [r.id, r]));
    profiles.push({
      playerId,
      collected: summarize(rows),
      candidateCoverage: summarize(candidates.map((r) => rowById.get(r.id))),
      candidates,
    });
  }
  return {
    schemaVersion: 1,
    scope:
      "metadata-diversity candidates only; pending engine and coach review",
    target,
    profiles,
  };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
) {
  const [source, output] = process.argv.slice(2);
  if (!source || !output)
    throw Error(
      "Usage: node scripts/select-master-curation-candidates.mjs <verified-source-stage> <new-output.json>",
    );
  const index = JSON.parse(readFileSync(join(source, "index.json"), "utf8"));
  const shards = new Map();
  if (index.license !== "CC BY-SA 4.0") throw Error("Expected licensed corpus");
  const pack = buildCoverageCandidates(index, (g) => {
    const id = g.shard || g.event;
    if (!/^[a-z0-9-]+$/i.test(id)) throw Error("Invalid shard");
    if (!shards.has(id))
      shards.set(
        id,
        JSON.parse(readFileSync(join(source, "events", id + ".json"), "utf8")),
      );
    return shards.get(id)[g.id];
  });
  writeFileSync(output, JSON.stringify(pack, null, 2) + "\n", { flag: "wx" });
  console.log(
    JSON.stringify({
      profiles: pack.profiles.length,
      candidateAssociations: pack.profiles.length * pack.target,
      uniqueCandidateGames: new Set(
        pack.profiles.flatMap((p) => p.candidates.map((c) => c.id)),
      ).size,
    }),
  );
}
