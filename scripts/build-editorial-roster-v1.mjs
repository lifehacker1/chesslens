// The first editorial cohort is an explicit work queue, not a ranking or a
// collection of approved lessons. Input is the exact reviewed public v4 data.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { chooseCoverageCandidates } from "./select-master-curation-candidates.mjs";

const edition =
  "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12";
const selected = [
  [
    "5000017",
    "Priority requested by Mohan; start with the existing Anand coaching work.",
  ],
  [
    "1503014",
    "Priority requested by Mohan; build upon the existing rook-ending lesson.",
  ],
  [
    "46616543",
    "Thin-coverage test: include Gukesh rather than selecting only the largest catalogues.",
  ],
  [
    "5008123",
    "Include Koneru Humpy; test a candidate pool with no reserves and many unknown clocks.",
  ],
  [
    "5091756",
    "Include Vaishali; compare both colours and instructive losses across available events.",
  ],
  [
    "13708694",
    "Include Bibisara Assaubayeva from Kazakhstan; assess recorded mixed time controls.",
  ],
  [
    "8608059",
    "Include Zhu Jiner from China; compare available opening choices on both sides.",
  ],
  [
    "2020009",
    "Include Caruana from the USA; larger reserve pool for diversity and replacement review.",
  ],
  [
    "14100010",
    "Include Ivanchuk from Ukraine; broader recorded opening coverage and many missing clocks.",
  ],
  [
    "12401137",
    "Include Le Quang Liem from Vietnam; geographically broader roster with mixed recorded controls.",
  ],
];
function readArchive(names, pin) {
  const bytes = Buffer.concat(
    names.map((f) => readFileSync("data/masters-pilot/" + f)),
  );
  if (createHash("sha256").update(bytes).digest("hex") !== pin)
    throw Error("Archive pin mismatch");
  const files = JSON.parse(
    gunzipSync(bytes, { maxOutputLength: 25 * 1024 * 1024 }),
  ).files;
  const index = JSON.parse(files["index.json"]);
  if (index.license !== "CC BY-SA 4.0") throw Error("Missing attribution");
  const shards = new Map();
  return {
    players: index.players,
    entries: index.games.map((g) => {
      const path = "events/" + (g.shard || g.event) + ".json";
      if (!shards.has(path)) shards.set(path, JSON.parse(files[path]));
      const pgn = shards.get(path)[g.id];
      if (typeof pgn !== "string") throw Error("Missing score");
      const tags = Object.fromEntries(
        [...pgn.matchAll(/^\[(\w+) "((?:[^"\\]|\\.)*)"\]$/gm)].map(
          ([, k, v]) => [k, v],
        ),
      );
      if (tags.Result !== g.result) throw Error("Score result mismatch");
      return { g, tags };
    }),
  };
}
const base = readArchive(
  [0, 1, 2, 3].map((i) => "august-november-2026.v3.json.gz.part-0" + i),
  "1c842f0973248a661533e3a5e55d75d8353d65080df9f80c4a14b1b5f5a7f775",
);
const delta = readArchive(
  ["targeted-coverage-v4.json.gz"],
  "96e6a58ca7634bf2fd6b10ef4d72244a3d4c025f94b49a92970ad15e32564230",
);
const players = new Map(base.players.map((p) => [p.id, p]));
const entries = [...base.entries, ...delta.entries];
if (
  players.size !== 399 ||
  entries.length !== 10142 ||
  new Set(entries.map((e) => e.g.id)).size !== 10142
)
  throw Error("Wrong reviewed edition");
const allAssociations = entries.reduce(
  (n, e) =>
    n +
    [e.tags.WhiteFideId, e.tags.BlackFideId].filter((id) => players.has(id))
      .length,
  0,
);
if (allAssociations !== 13554) throw Error("Association mismatch");
const countBy = (rows, fn) =>
  Object.fromEntries(
    [
      ...rows.reduce((m, row) => {
        const k = fn(row);
        m.set(k, (m.get(k) || 0) + 1);
        return m;
      }, new Map()),
    ].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
const cohortIds = selected.map(([id]) => id);
const profiles = selected.map(([id, reason], ordinal) => {
  const player = players.get(id);
  if (!player) throw Error("Not in formally verified GM roster");
  const rows = entries
    .filter(({ tags }) => tags.WhiteFideId === id || tags.BlackFideId === id)
    .map(({ g, tags }) => {
      const side = tags.WhiteFideId === id ? "white" : "black";
      if (
        tags.WhiteFideId === tags.BlackFideId ||
        !/^([A-E][0-9]{2})$/.test(g.eco) ||
        !["1-0", "0-1", "1/2-1/2"].includes(g.result)
      )
        throw Error("Invalid association");
      const opponent =
        (side === "white" ? tags.BlackFideId : tags.WhiteFideId) || "unknown";
      const clock =
        tags.TimeControl && !["?", "-"].includes(tags.TimeControl)
          ? tags.TimeControl
          : "unknown";
      const outcome =
        g.result === "1/2-1/2"
          ? "draw"
          : (g.result === "1-0") === (side === "white")
            ? "win"
            : "loss";
      return {
        id: g.id,
        side,
        outcome,
        event: g.event,
        eco: g.eco,
        clock,
        plies: g.plies,
        date: g.date,
        opponent,
      };
    });
  const candidates = chooseCoverageCandidates(
    rows,
    Math.min(50, rows.length),
  ).map((r) => r.id);
  const chosen = new Set(candidates);
  const reserves = rows
    .filter((r) => !chosen.has(r.id))
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
    .map((r) => r.id);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const candidateRows = candidates.map((id) => byId.get(id));
  const opponents = new Set(
    rows.map((r) => r.opponent).filter((id) => id !== "unknown"),
  );
  return {
    playerId: id,
    name: player.name,
    federationAtCorpusRatingSnapshot: player.country,
    editorialOrder: ordinal + 1,
    reason,
    sourceProfile: "https://ratings.fide.com/profile/" + id,
    collected: rows.length,
    reviewed: 0,
    approved: 0,
    targetApproved: 50,
    additionalAppearancesFor50: Math.max(0, 50 - rows.length),
    additionalAppearancesFor75: Math.max(0, 75 - rows.length),
    additionalAppearancesFor150: Math.max(0, 150 - rows.length),
    colors: countBy(rows, (r) => r.side),
    outcomes: countBy(rows, (r) => r.outcome),
    candidateColors: countBy(candidateRows, (r) => r.side),
    candidateOutcomes: countBy(candidateRows, (r) => r.outcome),
    eventCounts: countBy(rows, (r) => r.event),
    months: countBy(rows, (r) => r.date.slice(0, 7)),
    timeControls: countBy(rows, (r) => r.clock),
    openingFamiliesWhite: countBy(
      rows.filter((r) => r.side === "white"),
      (r) => r.eco.slice(0, 2),
    ),
    openingFamiliesBlack: countBy(
      rows.filter((r) => r.side === "black"),
      (r) => r.eco.slice(0, 2),
    ),
    distinctRecordedOpponentFideIds: opponents.size,
    opponentIdUnknownGames: rows.filter((r) => r.opponent === "unknown").length,
    cohortOpponentsAbsent: cohortIds.filter(
      (peer) => peer !== id && !opponents.has(peer),
    ),
    candidateIds: candidates,
    reserveIds: reserves,
    reviewStatus: "pending",
  };
});
const assignments = profiles.flatMap((p) => p.candidateIds);
const output = {
  schemaVersion: 1,
  sourceEdition: edition,
  sourceLicense: "CC BY-SA 4.0",
  scope:
    "Ten current formally verified GM editorial candidates; metadata coverage only; no strengths, rankings, approved lessons or named-bot inference. Historical masters have a separate curriculum.",
  uniquePublicGames: 10142,
  formalGMProfiles: 399,
  candidateAssignments: assignments.length,
  distinctCandidateGames: new Set(assignments).size,
  reviewed: 0,
  approved: 0,
  profiles,
};
if (!process.argv[2])
  throw Error(
    "Usage: node scripts/build-editorial-roster-v1.mjs <new-output.json>",
  );
writeFileSync(process.argv[2], JSON.stringify(output, null, 2) + "\n", {
  flag: "wx",
});
