// Merge two independently verified normalized CC BY-SA corpora into a fresh
// stage, preserving every base game and ID. Never edit immutable inputs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import {
  canonicalGameFingerprint,
  shardEventGames,
  verifyAndNormalizeScore,
} from "./corpusUtils.mjs";

function readCorpus(root) {
  const index = JSON.parse(readFileSync(join(root, "index.json"), "utf8"));
  const notice = readFileSync(join(root, "NOTICE.txt"), "utf8");
  if (
    !Array.isArray(index.players) ||
    !Array.isArray(index.games) ||
    !Array.isArray(index.sources) ||
    index.license !== "CC BY-SA 4.0" ||
    !notice.includes("Creative Commons Attribution-ShareAlike 4.0")
  )
    throw Error("Expected verified licensed normalized corpus");
  const files = new Map();
  return {
    index,
    entries: index.games.map((game) => {
      const id = game.shard || game.event;
      if (!/^[a-z0-9-]+$/i.test(id) || !/^[a-z0-9-]+$/i.test(game.id))
        throw Error("Invalid corpus identity");
      if (!files.has(id))
        files.set(
          id,
          JSON.parse(readFileSync(join(root, "events", id + ".json"), "utf8")),
        );
      const pgn = files.get(id)[game.id];
      if (typeof pgn !== "string" || !pgn.trim())
        throw Error("Missing normalized score");
      return { game, pgn };
    }),
  };
}

/** Genuine separate games with the same moves stay distinct if their player,
 * date, event or round differs. Across different exports, ambiguous same
 * player/date/move collisions (different event/round) are quarantined rather
 * than inflating the unique-game count or overwriting an earlier record. */
export function mergeMasterEntries(base, supplement, playerIds) {
  const entries = [];
  const byId = new Map();
  const byFingerprint = new Map();
  const baseAlternative = new Set();
  const report = {
    baseGames: base.length,
    supplementGames: supplement.length,
    sourceIdDuplicates: 0,
    canonicalDuplicates: 0,
    conflicts: [],
    ambiguous: [],
  };
  function add({ game, pgn }, isBase) {
    const verified = verifyAndNormalizeScore(pgn, game.result);
    const { headers, moveHash } = verified;
    if (
      headers.Date?.replaceAll(".", "-") !== game.date ||
      verified.plies !== game.plies ||
      !/^https:\/\/lichess\.org\/broadcast\//.test(game.source)
    )
      throw Error("Score/index metadata mismatch for " + game.id);
    const legalIdentity = canonicalGameFingerprint(headers, moveHash);
    const alternative = canonicalGameFingerprint(
      { ...headers, Event: "", Round: "" },
      moveHash,
    );
    const associations = [
      ...new Set(
        [headers.WhiteFideId, headers.BlackFideId].filter((id) =>
          playerIds.has(id),
        ),
      ),
    ];
    if (
      !associations.length ||
      game.players.some((id) => !associations.includes(id))
    )
      throw Error("Mismatched FIDE associations: " + game.id);
    const previousId = byId.get(game.id);
    const previousScore = byFingerprint.get(legalIdentity);
    if (previousId || previousScore) {
      if (isBase) throw Error("Duplicate base score " + game.id);
      const previous = previousId || previousScore;
      if (
        previous.fingerprint !== legalIdentity ||
        previous.result !== game.result
      ) {
        report.conflicts.push({
          id: game.id,
          kept: previous.id,
          reason: "different score or result",
        });
      } else if (previousId) report.sourceIdDuplicates++;
      else report.canonicalDuplicates++;
      return;
    }
    if (!isBase && baseAlternative.has(alternative)) {
      report.ambiguous.push({
        id: game.id,
        reason: "same players/date/moves but different event or round",
      });
      return;
    }
    if (isBase) baseAlternative.add(alternative);
    const identity = {
      id: game.id,
      fingerprint: legalIdentity,
      result: game.result,
    };
    byId.set(game.id, identity);
    byFingerprint.set(legalIdentity, identity);
    const { shard: _oldShard, ...metadata } = game;
    entries.push({ metadata: { ...metadata, players: associations }, pgn });
  }
  for (const item of base) add(item, true);
  for (const item of supplement) add(item, false);
  entries.sort(
    (a, b) =>
      b.metadata.date.localeCompare(a.metadata.date) ||
      a.metadata.id.localeCompare(b.metadata.id),
  );
  return { entries, report };
}

function main() {
  const args = Object.fromEntries(
    process.argv.slice(2).map((arg) => {
      const [key, ...parts] = arg.split("=");
      if (
        ![
          "--base",
          "--supplement",
          "--output",
          "--report",
          "--partition-staging",
        ].includes(key) ||
        !parts.join("=")
      )
        throw Error("Invalid merge argument");
      return [key.slice(2), parts.join("=")];
    }),
  );
  if (!args.base || !args.supplement || !args.output || !args.report)
    throw Error("Requires --base= --supplement= --output= --report=");
  if (
    args["partition-staging"] !== undefined &&
    args["partition-staging"] !== "true"
  )
    throw Error("Partition staging requires explicit --partition-staging=true");
  const partitionStaging = args["partition-staging"] === "true";
  const roots = [args.base, args.supplement, args.output].map((p) =>
    resolve(p),
  );
  const [baseRoot, suppRoot, out] = roots;
  const reportPath = resolve(args.report);
  if (
    existsSync(out) ||
    existsSync(reportPath) ||
    [baseRoot, suppRoot, out, resolve("public")].some(
      (root) => reportPath === root || reportPath.startsWith(root + "/"),
    ) ||
    out === resolve("public") ||
    out.startsWith(resolve("public") + "/") ||
    roots.some((root, i) =>
      roots.some(
        (other, j) =>
          i !== j && (root === other || root.startsWith(other + "/")),
      ),
    )
  )
    throw Error("Output must be a new independent staging directory");
  const base = readCorpus(baseRoot),
    supplement = readCorpus(suppRoot);
  if (base.index.ratingMonth !== supplement.index.ratingMonth)
    throw Error("Merge requires matching dated roster facts");
  const roster = new Map(base.index.players.map((p) => [p.id, p]));
  for (const profile of supplement.index.players) {
    const earlier = roster.get(profile.id);
    if (
      earlier &&
      (earlier.country !== profile.country || earlier.rating !== profile.rating)
    )
      throw Error("Roster facts changed for " + profile.id);
    if (!earlier) roster.set(profile.id, profile);
  }
  const { entries, report } = mergeMasterEntries(
    base.entries,
    supplement.entries,
    new Set(roster.keys()),
  );
  const { shards, games } = shardEventGames(entries);
  const used = new Set(games.flatMap((g) => g.players));
  const players = [...roster.values()].filter((p) => used.has(p.id));
  const sources = new Map();
  for (const source of [...base.index.sources, ...supplement.index.sources]) {
    if (
      sources.has(source.file) &&
      sources.get(source.file).sha256 !== source.sha256
    )
      throw Error("Conflicting source checksum");
    sources.set(source.file, source);
  }
  const index = {
    ratingMonth: supplement.index.ratingMonth,
    ratingsHash: supplement.index.ratingsHash,
    ratingSource: supplement.index.ratingSource,
    license: "CC BY-SA 4.0",
    sources: [...sources.values()].sort((a, b) => a.file.localeCompare(b.file)),
    players,
    games,
  };
  const compact = Buffer.from(JSON.stringify(index) + "\n");
  const zipped = gzipSync(compact).length;
  const coverage = new Map(players.map((p) => [p.id, 0]));
  for (const g of games)
    for (const id of g.players) coverage.set(id, coverage.get(id) + 1);
  const requiresPartition =
    zipped > 200 * 1024 || compact.length > 4 * 1024 * 1024;
  const summary = {
    ...report,
    games: games.length,
    players: players.length,
    profilesWith50Collected: [...coverage.values()].filter((n) => n >= 50)
      .length,
    profilesWith100Collected: [...coverage.values()].filter((n) => n >= 100)
      .length,
    shards: shards.size,
    decodedIndexBytes: compact.length,
    gzipIndexBytes: zipped,
    requiresPartition,
    partitionStaging,
  };
  writeFileSync(reportPath, JSON.stringify(summary, null, 2) + "\n", {
    flag: "wx",
  });
  // Opt-in permits an oversized *offline source stage* for the schema 2
  // partition builder only. The schema 1 publisher keeps its independent
  // hard limit; this script cannot publish or activate a pointer.
  if (requiresPartition && !partitionStaging)
    throw Error(
      "Combined index exceeds bootstrap budget; partition before expanding",
    );
  mkdirSync(join(out, "events"), { recursive: true });
  for (const [id, pack] of shards)
    writeFileSync(
      join(out, "events", id + ".json"),
      JSON.stringify(pack) + "\n",
      { flag: "wx" },
    );
  writeFileSync(
    join(out, "index.json"),
    JSON.stringify(index, null, 2) + "\n",
    { flag: "wx" },
  );
  writeFileSync(
    join(out, "NOTICE.txt"),
    [
      "Adapted from Lichess broadcast exports at https://database.lichess.org/#broadcasts",
      ...index.sources.map((s) => s.file + " (SHA-256 " + s.sha256 + ")"),
      "Game scores and metadata retain Creative Commons Attribution-ShareAlike 4.0 International.",
      "https://creativecommons.org/licenses/by-sa/4.0/",
      "ChessLens normalized moves, removed annotations, retained earlier canonical IDs, deduplicated across exports and grouped games by event.",
      "Each record links to its broadcast. Current profile ratings from FIDE standard list " +
        index.ratingMonth +
        ".",
      "https://ratings.fide.com/download_lists.phtml",
      "Base FIDE snapshot SHA-256 " + base.index.ratingsHash,
      "Supplement FIDE snapshot SHA-256 " + supplement.index.ratingsHash,
      "",
    ].join("\n"),
    { flag: "wx" },
  );
  console.log(JSON.stringify(summary));
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
)
  main();
