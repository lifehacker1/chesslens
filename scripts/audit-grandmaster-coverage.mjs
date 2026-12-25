// Offline planning only. Use the previously replayed v4 archives, never private games.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { buildCoverageCandidates } from "./select-master-curation-candidates.mjs";

function archive(files, pin) {
  const bytes = Buffer.concat(
    files.map((f) => readFileSync("data/masters-pilot/" + f)),
  );
  if (createHash("sha256").update(bytes).digest("hex") !== pin)
    throw Error("Unexpected public archive");
  const data = JSON.parse(
    gunzipSync(bytes, { maxOutputLength: 25 * 1024 * 1024 }),
  ).files;
  const index = JSON.parse(data["index.json"]);
  if (index.license !== "CC BY-SA 4.0") throw Error("Missing attribution");
  const shards = new Map();
  return {
    players: index.players,
    entries: index.games.map((game) => {
      const key = "events/" + (game.shard || game.event) + ".json";
      if (!shards.has(key)) shards.set(key, JSON.parse(data[key]));
      return { game, pgn: shards.get(key)[game.id] };
    }),
  };
}

export function auditCoverage(players, entries, target = 50) {
  const scores = new Map(entries.map(({ game, pgn }) => [game.id, pgn]));
  const games = entries.map(({ game }) => game);
  const shortlist = buildCoverageCandidates(
    { players, games },
    (g) => scores.get(g.id),
    target,
  );
  const candidates = new Map(shortlist.profiles.map((p) => [p.playerId, p]));
  const dates = new Map(players.map((p) => [p.id, {}]));
  const months = {},
    years = {};
  const increment = (counts, key) => (counts[key] = (counts[key] ?? 0) + 1);
  for (const game of games) {
    const date = game.date;
    const month =
      typeof date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date)
        ? date.slice(0, 7)
        : "unknown";
    increment(months, month);
    increment(years, month === "unknown" ? month : month.slice(0, 4));
    for (const id of game.players) increment(dates.get(id), month);
  }
  const profiles = players
    .map(({ id, name, country }) => {
      const byMonth = dates.get(id);
      const games = Object.values(byMonth).reduce((a, b) => a + b, 0);
      const candidate = candidates.get(id);
      return {
        id,
        name,
        country,
        games,
        byMonth,
        shortfall: Math.max(0, target - games),
        surplus: Math.max(0, games - target),
        coverage: candidate?.candidateCoverage,
        candidateIds: candidate?.candidates.map((c) => c.id) ?? [],
      };
    })
    .sort((a, b) => b.games - a.games || Number(a.id) - Number(b.id));
  const first100 = profiles.slice(0, 100);
  const selected = first100.flatMap((p) => p.candidateIds);
  const thresholds = Object.fromEntries(
    [50, 60, 75, 100, 150].map((n) => [
      n,
      {
        players: profiles.filter((p) => p.games >= n).length,
        additionalAssociationsForTop100: first100.reduce(
          (s, p) => s + Math.max(0, n - p.games),
          0,
        ),
      },
    ]),
  );
  return {
    scope:
      "Metadata-based review queue only. No game quality or bot eligibility inferred.",
    target,
    uniqueGames: games.length,
    players: profiles.length,
    years,
    months,
    thresholds,
    first100: {
      players: first100.length,
      associations: selected.length,
      distinctGames: new Set(selected).size,
      withoutSpareGames: first100.filter((p) => p.games === target).length,
      withBothSides: first100.filter(
        (p) => p.coverage?.colors.white && p.coverage?.colors.black,
      ).length,
    },
    profiles,
  };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const base = archive(
    [0, 1, 2, 3].map((i) => "august-november-2026.v3.json.gz.part-0" + i),
    "1c842f0973248a661533e3a5e55d75d8353d65080df9f80c4a14b1b5f5a7f775",
  );
  const delta = archive(
    ["targeted-coverage-v4.json.gz"],
    "96e6a58ca7634bf2fd6b10ef4d72244a3d4c025f94b49a92970ad15e32564230",
  );
  // The published v4 merge has no collisions. Rebuild associations against the full roster.
  const roster = new Set(base.players.map((p) => p.id));
  const entries = [...base.entries, ...delta.entries];
  for (const { game, pgn } of entries)
    game.players = [...pgn.matchAll(/^\[(?:White|Black)FideId "(\d+)"\]$/gm)]
      .map((m) => m[1])
      .filter((id) => roster.has(id));
  if (
    entries.some((e) => !e.game.players.length) ||
    entries.reduce((s, e) => s + e.game.players.length, 0) !== 13554
  )
    throw Error("Unexpected v4 associations");
  const report = auditCoverage(base.players, entries);
  if (report.uniqueGames !== 10142 || report.players !== 399)
    throw Error("Unexpected v4 inventory");
  report.edition =
    "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12";
  const { profiles, ...summary } = report;
  console.log(JSON.stringify(summary, null, 2));
  if (process.argv[2])
    writeFileSync(process.argv[2], JSON.stringify(report, null, 2) + "\n", {
      flag: "wx",
    });
}
