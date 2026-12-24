import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { broadcastScores, verifyInput } from "./broadcastInput.mjs";
import {
  buildOpeningMatcher,
  canonicalGameFingerprint,
  isExactPgnDate,
  shardEventGames,
  verifyAndNormalizeScore,
} from "./corpusUtils.mjs";

function parseArgs(argv) {
  const opts = {
    ratingsPath: "",
    month: "",
    broadcastPaths: [],
    maxPlayersPerSex: 50,
    maxGamesPerPlayer: 40,
    maxTotalGames: 5000,
    minPlies: 15,
    shardMaxGames: 80,
    minGamesForProfile: 3,
    minTotalGames: 1,
    output: "public/data/masters",
    reportPath: "",
    expectedSha256: new Map(),
  };
  const positional = [];
  for (const arg of argv) {
    if (arg.startsWith("--output="))
      opts.output = arg.slice("--output=".length);
    else if (arg.startsWith("--report="))
      opts.reportPath = arg.slice("--report=".length);
    else if (arg.startsWith("--min-games-for-profile="))
      opts.minGamesForProfile = Number(arg.split("=")[1]);
    else if (arg.startsWith("--min-games="))
      opts.minTotalGames = Number(arg.split("=")[1]);
    else if (arg.startsWith("--max-players-per-sex="))
      opts.maxPlayersPerSex = Number(arg.split("=")[1]);
    else if (arg.startsWith("--max-games-per-player="))
      opts.maxGamesPerPlayer = Number(arg.split("=")[1]);
    else if (arg.startsWith("--max-games="))
      opts.maxTotalGames = Number(arg.split("=")[1]);
    else if (arg.startsWith("--min-plies="))
      opts.minPlies = Number(arg.split("=")[1]);
    else if (arg.startsWith("--shard-max="))
      opts.shardMaxGames = Number(arg.split("=")[1]);
    else if (arg.startsWith("--sha256=")) {
      const pin = arg.slice("--sha256=".length);
      const split = pin.lastIndexOf(":");
      if (split <= 0) throw Error("Expected --sha256=<path>:<hash>");
      opts.expectedSha256.set(pin.slice(0, split), pin.slice(split + 1));
    } else positional.push(arg);
  }
  if (positional.length < 3) {
    throw Error(
      "Usage: node scripts/build-masters-corpus.mjs <fide-ratings.txt> <YYYY-MM> <broadcast-1.pgn.zst> [broadcast-2.pgn.zst ...] --sha256=<path>:<hash> (one per input) [--max-games=5000] [--min-games=1000] [--max-players-per-sex=50] [--min-games-for-profile=3] [--output=/staging/path] [--report=/path/report.json]",
    );
  }
  opts.ratingsPath = positional[0];
  opts.month = positional[1];
  opts.broadcastPaths = positional.slice(2);
  if (!/^\d{4}-\d{2}$/.test(opts.month)) {
    throw Error("Expected rating month in YYYY-MM format.");
  }
  for (const [name, value] of Object.entries(opts))
    if (
      typeof value === "number" &&
      (!Number.isSafeInteger(value) || value < 1)
    )
      throw Error("Expected a positive integer for " + name);
  if (!opts.output || opts.minTotalGames > opts.maxTotalGames)
    throw Error("Invalid output or minimum game target.");
  return opts;
}

const fideMatchDates = new Map([
  ["j7pdr7s2", "2026.11.24"],
  ["p6HX9bPF", "2026.11.25"],
  ["RD8sbYw1", "2026.11.26"],
  ["IriXvwPw", "2026.11.28"],
  ["qF0qEop5", "2026.11.29"],
]);

const opts = parseArgs(process.argv.slice(2));
const openings = JSON.parse(readFileSync("src/openings.json", "utf8"));
const matchOpening = buildOpeningMatcher(openings);

const ratingsHash = await verifyInput(
  opts.ratingsPath,
  opts.expectedSha256.get(opts.ratingsPath),
);
const ratingsLines = readFileSync(opts.ratingsPath, "utf8").split(/\r?\n/);
const header = ratingsLines.shift() ?? "";
const ratingStart = header.indexOf("FOA") + 4;
const federationStart = header.indexOf("Fed");
const titleStart = header.indexOf("Tit");
const sexStart = header.indexOf("Sex");

if (
  !header.includes("FOA") ||
  [federationStart, titleStart, sexStart].includes(-1)
)
  throw Error("Unrecognized ratings columns");
const players = new Map();
for (const line of ratingsLines) {
  if (line.slice(titleStart, titleStart + 3).trim() !== "GM") continue;
  const id = line.slice(0, 15).trim();
  const rating = Number(line.slice(ratingStart, ratingStart + 5).trim());
  if (!/^\d+$/.test(id) || !rating) continue;
  players.set(id, {
    id,
    country: line.slice(federationStart, federationStart + 3).trim(),
    sex: line[sexStart],
    rating,
    games: [],
  });
}

const knownIds = new Set();
const sourceChecksums = [];
const stats = {
  recordsScanned: 0,
  invalidHeaders: 0,
  invalidOrPartialDate: 0,
  invalidSource: 0,
  duplicateSourceId: 0,
  noVerifiedGm: 0,
  candidateRecords: 0,
  replayRejected: 0,
  tooShort: 0,
  duplicateGame: 0,
};

for (const bPath of opts.broadcastPaths) {
  const sha256 = await verifyInput(bPath, opts.expectedSha256.get(bPath));
  sourceChecksums.push({ file: bPath.split(/[\\/]/).pop(), sha256 });

  for await (const score of broadcastScores(bPath)) {
    if (!score.trim()) continue;
    stats.recordsScanned++;
    const tags = Object.fromEntries(
      Array.from(
        score.matchAll(/^\[(\w+) "((?:[^"\\]|\\.)*)"\]$/gm),
        ([, key, value]) => [key, value],
      ),
    );
    if (
      !tags.White ||
      !tags.Black ||
      tags.FEN ||
      tags.SetUp === "1" ||
      (tags.Variant && tags.Variant !== "Standard") ||
      !/^(?:0-1|1-0|1\/2-1\/2)$/.test(tags.Result ?? "")
    ) {
      stats.invalidHeaders++;
      continue;
    }
    if (!isExactPgnDate(tags.Date)) {
      stats.invalidOrPartialDate++;
      continue;
    }
    const source = tags.GameURL;
    const url = source?.match(
      /^https:\/\/lichess\.org\/broadcast\/([a-z0-9-]+)\/[^/]+\/[a-zA-Z0-9]{8}\/([a-zA-Z0-9]{8})$/,
    );
    if (!url) {
      stats.invalidSource++;
      continue;
    }
    if (knownIds.has(url[2])) {
      stats.duplicateSourceId++;
      continue;
    }
    const participants = [tags.WhiteFideId, tags.BlackFideId];
    if (!participants.some((id) => players.has(id))) {
      stats.noVerifiedGm++;
      continue;
    }
    knownIds.add(url[2]);
    stats.candidateRecords++;
    const event = url[1];
    const correctedDate =
      event === "fide-world-chess-championship-2026"
        ? fideMatchDates.get(url[2])
        : undefined;
    const normalizedScore =
      correctedDate &&
      (tags.Date !== correctedDate ||
        (tags.UTCDate && tags.UTCDate !== correctedDate))
        ? score
            .replace(
              /^\[(Date|UTCDate) "[^"]*"\]$/gm,
              (_, tag) => `[${tag} "${correctedDate}"]`,
            )
            .replace(/^\[UTCTime "[^"]*"\]\r?\n/m, "")
        : score;

    const record = {
      id: url[2],
      white: tags.White,
      black: tags.Black,
      players: participants,
      event,
      eventName: tags.BroadcastName || tags.Event,
      date: (correctedDate ?? tags.Date).replaceAll(".", "-"),
      result: tags.Result,
      source,
      rawEco: tags.ECO,
      rawOpening: tags.Opening,
      score: normalizedScore,
    };
    for (const [i, id] of participants.entries()) {
      const profile = players.get(id);
      if (!profile) continue;
      profile.name = i === 0 ? tags.White : tags.Black;
      profile.games.push(record);
    }
  }
}

const selectedProfiles = [];
const selectedGames = new Map();
const seenMoveHashes = new Set();

for (const sex of ["F", "M"]) {
  const candidates = [...players.values()]
    .filter(
      (player) =>
        player.sex === sex && player.games.length >= opts.minGamesForProfile,
    )
    .sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id));

  let addedForSex = 0;
  for (const profile of candidates) {
    if (addedForSex >= opts.maxPlayersPerSex) break;
    if (selectedGames.size >= opts.maxTotalGames) break;
    const picks = [];
    const pendingHashes = new Set();
    const alreadyIncluded = profile.games.filter((g) =>
      selectedGames.has(g.id),
    ).length;
    for (const game of profile.games.sort((a, b) =>
      b.date.localeCompare(a.date),
    )) {
      if (selectedGames.has(game.id)) continue;
      if (selectedGames.size + picks.length >= opts.maxTotalGames) break;
      try {
        const verified = verifyAndNormalizeScore(game.score, game.result);
        if (verified.plies < opts.minPlies) {
          stats.tooShort++;
          continue;
        }
        const dedupKey = canonicalGameFingerprint(
          verified.headers,
          verified.moveHash,
        );
        if (seenMoveHashes.has(dedupKey) || pendingHashes.has(dedupKey)) {
          stats.duplicateGame++;
          continue;
        }
        pendingHashes.add(dedupKey);
        const opening = matchOpening(
          verified.fens,
          game.rawEco,
          game.rawOpening,
        );
        const { score: _s, rawEco: _e, rawOpening: _o, ...baseMeta } = game;
        picks.push({
          metadata: {
            ...baseMeta,
            ...(opening ? { eco: opening.eco, opening: opening.name } : {}),
            plies: verified.plies,
            ...(verified.endgame ? { endgame: verified.endgame } : {}),
          },
          pgn: verified.pgn,
        });
        if (picks.length >= opts.maxGamesPerPlayer) break;
      } catch {
        stats.replayRejected++;
        continue;
      }
    }
    if (alreadyIncluded + picks.length < opts.minGamesForProfile) continue;
    for (const hash of pendingHashes) seenMoveHashes.add(hash);
    const { id, name, country, rating } = profile;
    selectedProfiles.push({ id, name, country, rating });
    for (const item of picks) selectedGames.set(item.metadata.id, item);
    addedForSex++;
  }
}

if (selectedGames.size < opts.minTotalGames)
  throw Error(
    `Only ${selectedGames.size} qualifying games; minimum ${opts.minTotalGames}. Existing corpus left intact.`,
  );
const out = opts.output;
mkdirSync(join(out, "events"), { recursive: true });
const profileIds = new Set(selectedProfiles.map(({ id }) => id));
const preparedEntries = [...selectedGames.values()]
  .map(({ metadata, pgn }) => ({
    metadata: {
      ...metadata,
      players: metadata.players.filter((id) => profileIds.has(id)),
    },
    pgn,
  }))
  .sort((a, b) => b.metadata.date.localeCompare(a.metadata.date));

const { shards, games } = shardEventGames(preparedEntries, opts.shardMaxGames);

for (const [shardId, pack] of shards) {
  writeFileSync(
    join(out, "events", `${shardId}.json`),
    JSON.stringify(pack) + "\n",
  );
}
writeFileSync(
  join(out, "index.json"),
  JSON.stringify(
    {
      ratingMonth: opts.month,
      ratingsHash,
      ratingSource: "https://ratings.fide.com/top_lists.phtml",
      license: "CC BY-SA 4.0",
      sources: sourceChecksums,
      players: selectedProfiles,
      games,
    },
    null,
    2,
  ) + "\n",
);

writeFileSync(
  join(out, "NOTICE.txt"),
  [
    "Adapted from Lichess broadcast exports at https://database.lichess.org/#broadcasts",
    ...sourceChecksums.map((s) => s.file + " (SHA-256 " + s.sha256 + ")"),
    "Game scores and metadata retain Creative Commons Attribution-ShareAlike 4.0 International.",
    "https://creativecommons.org/licenses/by-sa/4.0/",
    "ChessLens removed annotations, normalized the moves and grouped selected games by event.",
    "Each record links to its broadcast. Ratings are from the " +
      opts.month +
      " FIDE standard list.",
    "https://ratings.fide.com/download_lists.phtml",
    "",
  ].join("\n"),
);
console.log(
  `Wrote ${selectedProfiles.length} GM profiles and ${games.length} verified games across ${shards.size} static shards.`,
);

if (opts.reportPath) {
  const profileCoverage = selectedProfiles.map((profile) => ({
    ...profile,
    games: games.filter((game) => game.players.includes(profile.id)).length,
    white: preparedEntries.filter(
      ({ metadata, pgn }) =>
        metadata.players.includes(profile.id) &&
        pgn.includes(`[WhiteFideId "${profile.id}"]`),
    ).length,
    black: preparedEntries.filter(
      ({ metadata, pgn }) =>
        metadata.players.includes(profile.id) &&
        pgn.includes(`[BlackFideId "${profile.id}"]`),
    ).length,
  }));
  const shardSizes = [...shards].map(([id, pack]) => ({
    id,
    bytes: Buffer.byteLength(JSON.stringify(pack) + "\n"),
  }));
  const candidateProfileCoverage = [...players.values()]
    .filter((p) => p.games.length)
    .map((p) => ({
      id: p.id,
      name: p.name,
      country: p.country,
      rating: p.rating,
      candidateRecords: p.games.length,
    }))
    .sort(
      (a, b) =>
        b.candidateRecords - a.candidateRecords || a.id.localeCompare(b.id),
    );
  const timeControls = new Map();
  for (const { pgn } of preparedEntries) {
    const tag = pgn.match(/^\[TimeControl "([^"]+)"\]$/m)?.[1];
    const key = tag && tag !== "?" && tag !== "-" ? tag : "unknown";
    timeControls.set(key, (timeControls.get(key) ?? 0) + 1);
  }
  const report = {
    ratingMonth: opts.month,
    ratingsHash,
    sources: sourceChecksums,
    ...stats,
    selectedGames: games.length,
    selectedProfiles: selectedProfiles.length,
    candidateProfiles: candidateProfileCoverage.length,
    candidateProfilesWith50Records: candidateProfileCoverage.filter(
      (p) => p.candidateRecords >= 50,
    ).length,
    candidateProfilesWith100Records: candidateProfileCoverage.filter(
      (p) => p.candidateRecords >= 100,
    ).length,
    candidateProfileCoverage,
    profileCoverage,
    recordedTimeControls: Object.fromEntries(timeControls),
    shardCount: shards.size,
    maximumShardBytes: Math.max(...shardSizes.map((s) => s.bytes)),
    totalShardBytes: shardSizes.reduce((sum, s) => sum + s.bytes, 0),
    coverageNote:
      "Candidate records are header-screened; replay rejection counters cover attempted selections, not the entire upstream archive. Curated or training-eligible counts are not inferred.",
  };
  mkdirSync(dirname(opts.reportPath), { recursive: true });
  writeFileSync(opts.reportPath, JSON.stringify(report, null, 2) + "\n");
}
