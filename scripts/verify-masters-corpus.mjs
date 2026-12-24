import { readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildOpeningMatcher,
  canonicalGameFingerprint,
  isExactPgnDate,
  verifyAndNormalizeScore,
} from "./corpusUtils.mjs";

const MAX_SHARD_BYTES = 150 * 1024;
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
const enrich = process.argv.includes("--enrich");

const outputArg = process.argv.find((arg) => arg.startsWith("--output="));
const root = outputArg
  ? outputArg.slice("--output=".length)
  : "public/data/masters";
if (!root) throw Error("Invalid corpus output path");
const notice = readFileSync(join(root, "NOTICE.txt"), "utf8");
if (!notice.includes("Creative Commons Attribution-ShareAlike 4.0")) {
  throw Error("NOTICE.txt must retain CC BY-SA 4.0 attribution.");
}

const openings = JSON.parse(readFileSync("src/openings.json", "utf8"));
const matchOpening = buildOpeningMatcher(openings);

const indexPath = join(root, "index.json");
const index = JSON.parse(readFileSync(indexPath, "utf8"));
if (!Array.isArray(index.players) || !Array.isArray(index.games)) {
  throw Error("Invalid masters index structure.");
}

const playerIds = new Set();
for (const p of index.players) {
  if (!p.id || !p.name || !p.country || !Number.isFinite(p.rating)) {
    throw Error(`Invalid player record: ${JSON.stringify(p)}`);
  }
  if (playerIds.has(p.id)) throw Error(`Duplicate player ID: ${p.id}`);
  playerIds.add(p.id);
}

const shardCache = new Map();
const seenGameIds = new Set();
const seenMoveFingerprints = new Set();
let totalBytes = statSync(indexPath).size;

for (const game of index.games) {
  if (
    !game.id ||
    !game.white ||
    !game.black ||
    !game.event ||
    !isExactPgnDate(String(game.date).replaceAll("-", ".")) ||
    !/^(?:1-0|0-1|1\/2-1\/2)$/.test(game.result) ||
    !/^https:\/\/lichess\.org\/broadcast\//.test(game.source)
  ) {
    throw Error(`Invalid game metadata for ${game.id}`);
  }
  if (seenGameIds.has(game.id)) throw Error(`Duplicate game ID: ${game.id}`);
  seenGameIds.add(game.id);

  const shardName = game.shard || game.event;
  if (!/^[a-z0-9-]+$/i.test(shardName)) throw Error("Invalid event shard");
  if (!shardCache.has(shardName)) {
    const shardPath = join(root, "events", `${shardName}.json`);
    const size = statSync(shardPath).size;
    if (size > MAX_SHARD_BYTES) {
      throw Error(
        `Shard ${shardName}.json exceeds ${MAX_SHARD_BYTES} bytes (${size}).`,
      );
    }
    totalBytes += size;
    shardCache.set(shardName, JSON.parse(readFileSync(shardPath, "utf8")));
  }

  const pgn = shardCache.get(shardName)[game.id];
  if (typeof pgn !== "string" || !pgn.trim()) {
    throw Error(`Missing PGN for game ${game.id} in ${shardName}.json`);
  }

  const verified = verifyAndNormalizeScore(pgn, game.result);
  const fingerprint = canonicalGameFingerprint(
    verified.headers,
    verified.moveHash,
  );
  if (
    verified.plies < 15 ||
    (game.plies !== undefined && verified.plies !== game.plies)
  )
    throw Error("Invalid ply count for " + game.id);
  if (
    !Array.isArray(game.players) ||
    !game.players.length ||
    game.players.some((id) => !playerIds.has(id))
  )
    throw Error("Invalid player reference: " + game.id);
  if (seenMoveFingerprints.has(fingerprint)) {
    throw Error(`Duplicate canonical game detected for ${game.id}`);
  }
  seenMoveFingerprints.add(fingerprint);

  if (enrich) {
    const opening = matchOpening(
      verified.fens,
      verified.headers.ECO,
      verified.headers.Opening,
    );
    if (opening) {
      game.eco = opening.eco;
      game.opening = opening.name;
    }
    game.plies = verified.plies;
    if (verified.endgame) game.endgame = verified.endgame;
  }
}

if (totalBytes > MAX_TOTAL_BYTES) {
  throw Error(
    `Masters corpus exceeds ${MAX_TOTAL_BYTES} bytes (${totalBytes}).`,
  );
}

if (enrich) {
  writeFileSync(indexPath, JSON.stringify(index, null, 2) + "\n");
}

console.log(
  `Verified ${index.players.length} GMs, ${index.games.length} legal games across ${shardCache.size} shards (${Math.round(totalBytes / 1024)} KB total).`,
);
