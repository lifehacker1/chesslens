// Builds an immutable, content-addressed delivery copy of a verified corpus.
// By default only the published starter is packaged; pilot input stays staged.
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, ...value] = arg.split("=");
    if (!["--source", "--output"].includes(key) || !value.join("="))
      throw Error("Unknown or empty pack argument");
    return [key, value.join("=")];
  }),
);
if (!!args["--source"] !== !!args["--output"])
  throw Error("Staged sources require an explicit output directory");
const source = resolve(args["--source"] ?? "public/data/masters");
const output = resolve(args["--output"] ?? "public/data/master-packs");
if (
  args["--source"] &&
  (output === resolve("public") || output.startsWith(resolve("public") + "/"))
)
  throw Error("Stage experimental packs outside public");
if (
  output === source ||
  output.startsWith(source + "/") ||
  source.startsWith(output + "/")
)
  throw Error("Pack output must be separate from source");
execFileSync(
  process.execPath,
  ["scripts/verify-masters-corpus.mjs", "--output=" + source],
  { stdio: "inherit" },
);

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const json = (value) => Buffer.from(JSON.stringify(value) + "\n");
const files = new Map();
const add = (path, bytes, limit) => {
  if (!bytes.length || bytes.length > limit)
    throw Error("Pack file exceeds budget: " + path);
  files.set(path, bytes);
  return { path, bytes: bytes.length, sha256: sha(bytes) };
};
const idx = JSON.parse(readFileSync(join(source, "index.json"), "utf8"));
const ids = new Set(idx.games.map((game) => game.id));
const shards = new Map();
const groups = Object.fromEntries(
  ["player", "year", "month", "event"].map((kind) => [
    kind,
    Object.create(null),
  ]),
);
const group = (kind, key, id) => {
  if (!/^[a-z0-9-]+$/i.test(key)) throw Error("Unsafe index key");
  (groups[kind][key] ??= []).push(id);
};
for (const game of idx.games) {
  const shard = game.shard || game.event;
  if (!/^[a-z0-9-]+$/i.test(shard)) throw Error("Unsafe shard ID");
  if (!shards.has(shard)) shards.set(shard, []);
  shards.get(shard).push(game.id);
  for (const player of game.players) group("player", player, game.id);
  group("year", game.date.slice(0, 4), game.id);
  group("month", game.date.slice(0, 7), game.id);
  group("event", game.event, game.id);
}
const dates = new Map(idx.games.map((game) => [game.id, game.date]));
for (const partition of Object.values(groups)) {
  for (const gameIds of Object.values(partition)) {
    gameIds.sort(
      (a, b) =>
        dates.get(b).localeCompare(dates.get(a), "en-US") ||
        a.localeCompare(b, "en-US"),
    );
  }
}
const indexBytes = json(idx);
if (gzipSync(indexBytes).length > 200 * 1024)
  throw Error("Index exceeds bootstrap budget; partition before expanding");
const index = add("index.json", indexBytes, 4 * 1024 * 1024);
const groupIndex = add("groups.json", json(groups), 4 * 1024 * 1024);
const notice = add(
  "NOTICE.txt",
  readFileSync(join(source, "NOTICE.txt")),
  32 * 1024,
);
const entries = [...shards]
  .sort(([a], [b]) => a.localeCompare(b, "en-US"))
  .map(([id, expected]) => {
    const path = "events/" + id + ".json";
    const scores = JSON.parse(readFileSync(join(source, path), "utf8"));
    if (
      Object.keys(scores).length !== expected.length ||
      expected.some(
        (game) => !ids.has(game) || typeof scores[game] !== "string",
      )
    ) {
      throw Error("Shard membership mismatch: " + id);
    }
    return {
      id,
      gameCount: expected.length,
      ...add(path, json(scores), 150 * 1024),
    };
  });
const metadata = {
  schemaVersion: 1,
  license: "CC-BY-SA-4.0",
  compatibleCatalogueSchema: 1,
  ratingMonth: idx.ratingMonth,
  gameCount: idx.games.length,
  playerCount: idx.players.length,
  index,
  groups: groupIndex,
  notice,
  shards: entries,
};
const version = sha(json(metadata));
const manifest = json({ ...metadata, version });
if (manifest.length > 256 * 1024) throw Error("Pack manifest exceeds budget");
const root = join(output, "versions", version);
function immutable(path, bytes) {
  if (existsSync(path)) {
    if (!readFileSync(path).equals(bytes))
      throw Error("Immutable pack conflict: " + path);
  } else {
    mkdirSync(resolve(path, ".."), { recursive: true });
    writeFileSync(path, bytes, { flag: "wx" });
  }
}
for (const [path, bytes] of files) immutable(join(root, path), bytes);
immutable(join(root, "manifest.json"), manifest);
mkdirSync(output, { recursive: true });
// Updating the pointer is last: a failed build never advertises a partial pack.
const pointer = json({
  schemaVersion: 1,
  version,
  manifest: {
    path: "manifest.json",
    bytes: manifest.length,
    sha256: sha(manifest),
  },
});
const pending = join(output, ".latest-" + randomUUID());
writeFileSync(pending, pointer, { flag: "wx" });
renameSync(pending, join(output, "latest.json"));
console.log(
  "Pack",
  version,
  metadata.gameCount + " games",
  metadata.playerCount + " players",
  entries.length + " shards",
  "index gzip " + gzipSync(indexBytes).length + " bytes",
);
