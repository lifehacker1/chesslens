// Schema 2 prototype: verified canonical metadata partitions and ID-only
// group references. This is a staging tool, not an application reader or
// a public pointer activation. Schema 1 editions/pins are unaffected.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { isExactPgnDate } from "./corpusUtils.mjs";

const safeId = /^[a-z0-9-]+$/i;
const validId = (value) => typeof value === "string" && safeId.test(value);
const bootstrapLimit = 200 * 1024;
const indexLimit = 4 * 1024 * 1024;
const scoreLimit = 150 * 1024;
const pageLimit = 128 * 1024;
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const json = (value) => Buffer.from(JSON.stringify(value) + "\n");
const sorted = (a, b) =>
  b.date.localeCompare(a.date, "en-US") || a.id.localeCompare(b.id, "en-US");

/**
 * Metadata rows live in one chronological month page; the player/event
 * files reference canonical IDs, their page and score shard, not copied PGN.
 * Score files retain exact source membership and a separate hashed descriptor.
 */
export function partitionMasterCatalogue(
  index,
  scores,
  notice,
  pageSize = 100,
) {
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 200)
    throw Error("Invalid metadata page size");
  if (
    !Array.isArray(index.players) ||
    !index.players.length ||
    !Array.isArray(index.games) ||
    !index.games.length ||
    !notice.includes("Creative Commons Attribution-ShareAlike 4.0")
  )
    throw Error("Expected licensed normalized master corpus");
  const files = new Map();
  function add(path, value, maxBytes, maxGzip) {
    const bytes = Buffer.isBuffer(value) ? value : json(value);
    if (
      files.has(path) ||
      !bytes.length ||
      bytes.length > maxBytes ||
      (maxGzip !== undefined && gzipSync(bytes).length > maxGzip)
    )
      throw Error("Duplicate or over-budget partition: " + path);
    files.set(path, bytes);
    return { path, bytes: bytes.length, sha256: sha(bytes) };
  }
  const roster = new Map(),
    playerEntries = new Map(),
    eventEntries = new Map();
  for (const player of index.players) {
    if (
      typeof player.id !== "string" ||
      !/^\d+$/.test(player.id) ||
      roster.has(player.id) ||
      typeof player.name !== "string" ||
      !player.name ||
      !Number.isFinite(player.rating) ||
      typeof player.country !== "string" ||
      !player.country
    )
      throw Error("Invalid roster identity");
    roster.set(player.id, player);
    playerEntries.set(player.id, []);
  }
  const ids = new Set(),
    months = new Map(),
    shardIds = new Map();
  for (const game of [...index.games].sort(sorted)) {
    const shard = game.shard || game.event;
    if (
      !validId(game.id) ||
      ids.has(game.id) ||
      !validId(game.event) ||
      !validId(shard) ||
      typeof game.date !== "string" ||
      !isExactPgnDate(game.date.replaceAll("-", ".")) ||
      !/^(?:1-0|0-1|1\/2-1\/2)$/.test(game.result) ||
      typeof game.eventName !== "string" ||
      !game.eventName ||
      !Array.isArray(game.players) ||
      !game.players.length ||
      new Set(game.players).size !== game.players.length ||
      game.players.some((id) => !roster.has(id))
    )
      throw Error("Invalid canonical metadata: " + game.id);
    ids.add(game.id);
    const month = game.date.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(game);
    if (!shardIds.has(shard)) shardIds.set(shard, []);
    shardIds.get(shard).push(game.id);
  }
  const directoryMonths = [];
  let maxPageBytes = 0;
  for (const [month, games] of months) {
    const pages = [];
    for (let offset = 0; offset < games.length; offset += pageSize) {
      const rows = games.slice(offset, offset + pageSize);
      const pageId = month + "-p" + String(pages.length + 1).padStart(3, "0");
      const ref = add(
        "metadata/" + pageId + ".json",
        {
          schemaVersion: 2,
          month,
          page: pageId,
          gameCount: rows.length,
          games: rows,
        },
        pageLimit,
        bootstrapLimit,
      );
      maxPageBytes = Math.max(maxPageBytes, ref.bytes);
      pages.push({
        id: pageId,
        gameCount: rows.length,
        firstDate: rows[0].date,
        lastDate: rows.at(-1).date,
        ...ref,
      });
      for (const game of rows) {
        const entry = {
          id: game.id,
          page: pageId,
          scoreShard: game.shard || game.event,
          date: game.date,
        };
        for (const player of game.players)
          playerEntries.get(player).push(entry);
        if (!eventEntries.has(game.event))
          eventEntries.set(game.event, { name: game.eventName, entries: [] });
        const event = eventEntries.get(game.event);
        if (event.name !== game.eventName)
          throw Error("Conflicting event identity " + game.event);
        event.entries.push(entry);
      }
    }
    directoryMonths.push({ month, gameCount: games.length, pages });
  }
  const directoryPlayers = [];
  let maxPlayerBytes = 0;
  for (const [id, player] of roster) {
    const entries = playerEntries.get(id);
    if (!entries.length) throw Error("Profile has no verified games: " + id);
    const games = add(
      "players/" + id + ".json",
      { schemaVersion: 2, playerId: id, gameCount: entries.length, entries },
      indexLimit,
      bootstrapLimit,
    );
    maxPlayerBytes = Math.max(maxPlayerBytes, games.bytes);
    directoryPlayers.push({ ...player, gameCount: entries.length, games });
  }
  const events = [];
  for (const [id, event] of eventEntries) {
    const games = add(
      "event-index/" + id + ".json",
      {
        schemaVersion: 2,
        eventId: id,
        gameCount: event.entries.length,
        entries: event.entries,
      },
      indexLimit,
      bootstrapLimit,
    );
    events.push({
      id,
      name: event.name,
      gameCount: event.entries.length,
      games,
    });
  }
  const eventDirectory = add(
    "events-index.json",
    { schemaVersion: 2, events },
    indexLimit,
    bootstrapLimit,
  );
  if (scores.size !== shardIds.size) throw Error("Unexpected score files");
  const scoreShards = [];
  for (const [id, gameIds] of shardIds) {
    const source = scores.get(id);
    if (
      !source ||
      Object.keys(source).length !== gameIds.length ||
      gameIds.some(
        (game) => typeof source[game] !== "string" || !source[game].trim(),
      )
    )
      throw Error("Score membership mismatch: " + id);
    const membership = add(
      "members/" + id + ".json",
      { schemaVersion: 2, shardId: id, gameCount: gameIds.length, gameIds },
      indexLimit,
      bootstrapLimit,
    );
    const score = add("events/" + id + ".json", source, scoreLimit);
    scoreShards.push({ id, gameCount: gameIds.length, score, membership });
  }
  const scoreDirectory = add(
    "scores-index.json",
    { schemaVersion: 2, shards: scoreShards },
    indexLimit,
    bootstrapLimit,
  );
  const directory = add(
    "directory.json",
    {
      schemaVersion: 2,
      ratingMonth: index.ratingMonth,
      ratingSource: index.ratingSource,
      gameCount: ids.size,
      playerCount: roster.size,
      players: directoryPlayers,
      months: directoryMonths,
      eventDirectory,
      scoreDirectory,
    },
    indexLimit,
    bootstrapLimit,
  );
  const noticeRef = add("NOTICE.txt", Buffer.from(notice), 32 * 1024);
  const metadata = {
    schemaVersion: 2,
    compatibleCatalogueSchema: 2,
    license: "CC-BY-SA-4.0",
    ratingMonth: index.ratingMonth,
    gameCount: ids.size,
    playerCount: roster.size,
    directory,
    notice: noticeRef,
    sourceIndexSha256: sha(json(index)),
  };
  const version = sha(json(metadata));
  const manifest = { ...metadata, version };
  const manifestRef = add("manifest.json", manifest, 256 * 1024);
  const pointer = { schemaVersion: 2, version, manifest: manifestRef };
  const stats = {
    games: ids.size,
    players: roster.size,
    months: months.size,
    events: eventEntries.size,
    metadataPages: directoryMonths.reduce((n, m) => n + m.pages.length, 0),
    scoreShards: scoreShards.length,
    directoryBytes: directory.bytes,
    directoryGzipBytes: gzipSync(files.get(directory.path)).length,
    maxPageBytes,
    maxPlayerBytes,
    manifestBytes: manifestRef.bytes,
    totalFileBytes: [...files.values()].reduce((sum, b) => sum + b.length, 0),
  };
  return { files, manifest, pointer, stats };
}
function main() {
  const args = Object.fromEntries(
    process.argv.slice(2).map((arg) => {
      const [key, ...parts] = arg.split("=");
      if (!["--source", "--output"].includes(key) || !parts.join("="))
        throw Error("Unknown partition argument");
      return [key, parts.join("=")];
    }),
  );
  if (!args["--source"] || !args["--output"])
    throw Error("Use --source=<verified corpus> --output=<new staging folder>");
  const source = resolve(args["--source"]),
    out = resolve(args["--output"]);
  if (
    existsSync(out) ||
    out === resolve("public") ||
    out.startsWith(resolve("public") + "/") ||
    out === source ||
    out.startsWith(source + "/") ||
    source.startsWith(out + "/")
  )
    throw Error("Partition output must be a new independent non-public stage");
  // Require the existing independent legal-score/attribution verification.
  execFileSync(
    process.execPath,
    ["scripts/verify-masters-corpus.mjs", "--output=" + source],
    { stdio: "inherit" },
  );
  const index = JSON.parse(readFileSync(join(source, "index.json"), "utf8"));
  const scores = new Map();
  for (const game of index.games) {
    const id = game.shard || game.event;
    if (!validId(id)) throw Error("Unsafe score shard");
    if (!scores.has(id))
      scores.set(
        id,
        JSON.parse(readFileSync(join(source, "events", id + ".json"), "utf8")),
      );
  }
  const { files, pointer, stats } = partitionMasterCatalogue(
    index,
    scores,
    readFileSync(join(source, "NOTICE.txt"), "utf8"),
  );
  const versionRoot = join(out, "versions", pointer.version);
  for (const [path, bytes] of files) {
    const file = join(versionRoot, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes, { flag: "wx" });
  }
  // Never write latest.json or pilot.json here: app reader does not yet use schema 2.
  writeFileSync(join(out, "candidate.json"), json(pointer), { flag: "wx" });
  writeFileSync(join(out, "report.json"), json(stats), { flag: "wx" });
  console.log(JSON.stringify({ version: pointer.version, ...stats }));
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
)
  main();
