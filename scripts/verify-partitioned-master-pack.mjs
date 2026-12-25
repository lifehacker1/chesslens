// Independent graph/byte verification for staged schema 2. The source
// corpus is separately legally replayed by verify-masters-corpus.mjs.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const json = (value) => Buffer.from(JSON.stringify(value) + "\n");
const hash = /^[0-9a-f]{64}$/;
const safe = (value) =>
  typeof value === "string" && /^[a-z0-9-]+$/i.test(value);
const indexLimit = 4 * 1024 * 1024,
  bootstrapLimit = 200 * 1024,
  scoreLimit = 150 * 1024;
const monthPattern = /^\d{4}-(?:0[1-9]|1[0-2])$/;

export function verifyPartitionGraph(pointer, read) {
  if (pointer?.schemaVersion !== 2 || !hash.test(pointer.version))
    throw Error("Invalid partition pointer");
  function ref(record, path, limit = indexLimit, gzipLimit) {
    if (
      record?.path !== path ||
      !Number.isSafeInteger(record.bytes) ||
      record.bytes <= 0 ||
      record.bytes > limit ||
      !hash.test(record.sha256)
    )
      throw Error("Invalid partition descriptor " + path);
    const bytes = read(path);
    if (
      !Buffer.isBuffer(bytes) ||
      bytes.length !== record.bytes ||
      sha(bytes) !== record.sha256 ||
      (gzipLimit !== undefined && gzipSync(bytes).length > gzipLimit)
    )
      throw Error("Partition checksum or budget mismatch: " + path);
    return bytes;
  }
  const value = (record, path, limit = indexLimit, gzipLimit) =>
    JSON.parse(ref(record, path, limit, gzipLimit));
  const manifest = value(pointer.manifest, "manifest.json", 256 * 1024);
  const { version, ...metadata } = manifest;
  if (
    version !== pointer.version ||
    sha(json(metadata)) !== version ||
    manifest.schemaVersion !== 2 ||
    manifest.compatibleCatalogueSchema !== 2 ||
    manifest.license !== "CC-BY-SA-4.0"
  )
    throw Error("Invalid partition manifest");
  const notice = ref(manifest.notice, "NOTICE.txt", 32 * 1024).toString("utf8");
  if (!notice.includes("Creative Commons Attribution-ShareAlike 4.0"))
    throw Error("Missing attribution");
  const d = value(
    manifest.directory,
    "directory.json",
    indexLimit,
    bootstrapLimit,
  );
  if (
    d.schemaVersion !== 2 ||
    d.gameCount !== manifest.gameCount ||
    d.playerCount !== manifest.playerCount ||
    d.players.length !== d.playerCount
  )
    throw Error("Directory count mismatch");
  const roster = new Set(d.players.map((p) => p.id));
  if (roster.size !== d.playerCount) throw Error("Duplicate directory player");
  const rows = new Map(),
    pageIds = new Set(),
    monthIds = new Set();
  let priorMonth = "";
  for (const month of d.months) {
    if (
      !monthPattern.test(month.month) ||
      monthIds.has(month.month) ||
      (priorMonth && priorMonth < month.month)
    )
      throw Error("Invalid month partition");
    priorMonth = month.month;
    monthIds.add(month.month);
    let count = 0,
      priorRow;
    for (const descriptor of month.pages) {
      if (
        !safe(descriptor.id) ||
        !descriptor.id.startsWith(month.month + "-p") ||
        pageIds.has(descriptor.id)
      )
        throw Error("Invalid metadata page identity");
      pageIds.add(descriptor.id);
      const page = value(
        descriptor,
        "metadata/" + descriptor.id + ".json",
        128 * 1024,
        bootstrapLimit,
      );
      if (
        page.schemaVersion !== 2 ||
        page.page !== descriptor.id ||
        page.month !== month.month ||
        page.gameCount !== descriptor.gameCount ||
        page.games.length !== page.gameCount ||
        !page.gameCount ||
        page.games[0].date !== descriptor.firstDate ||
        page.games.at(-1).date !== descriptor.lastDate
      )
        throw Error("Metadata page count/date mismatch");
      for (const game of page.games) {
        if (
          !safe(game.id) ||
          rows.has(game.id) ||
          typeof game.date !== "string" ||
          !game.date.startsWith(month.month + "-") ||
          (priorRow &&
            (priorRow.date < game.date ||
              (priorRow.date === game.date &&
                priorRow.id.localeCompare(game.id, "en-US") > 0))) ||
          !safe(game.event) ||
          !safe(game.shard || game.event) ||
          !game.players.length ||
          new Set(game.players).size !== game.players.length ||
          game.players.some((id) => !roster.has(id))
        )
          throw Error("Invalid canonical row " + game.id);
        priorRow = game;
        rows.set(game.id, { game, page: page.page });
        count++;
      }
    }
    if (count !== month.gameCount) throw Error("Month count mismatch");
  }
  if (rows.size !== d.gameCount) throw Error("Canonical game count mismatch");
  const expectedPlayer = new Map(d.players.map((p) => [p.id, new Set()]));
  const expectedEvent = new Map(),
    expectedShard = new Map();
  const add = (map, id, game) => {
    if (!map.has(id)) map.set(id, new Set());
    map.get(id).add(game);
  };
  for (const { game } of rows.values()) {
    for (const id of game.players) add(expectedPlayer, id, game.id);
    add(expectedEvent, game.event, game.id);
    add(expectedShard, game.shard || game.event, game.id);
  }
  function exactSet(ids, expected) {
    return (
      expected &&
      ids.length === expected.size &&
      new Set(ids).size === ids.length &&
      ids.every((id) => expected.has(id))
    );
  }
  function checkGroup(group, expected, count) {
    if (
      group.schemaVersion !== 2 ||
      group.gameCount !== count ||
      !exactSet(
        group.entries.map((e) => e.id),
        expected,
      )
    )
      throw Error("Partition group count or membership mismatch");
    for (const e of group.entries) {
      const { game, page } = rows.get(e.id);
      if (
        e.page !== page ||
        e.scoreShard !== (game.shard || game.event) ||
        e.date !== game.date
      )
        throw Error("Partition group reference mismatch");
    }
  }
  for (const player of d.players) {
    const group = value(
      player.games,
      "players/" + player.id + ".json",
      indexLimit,
      bootstrapLimit,
    );
    if (group.playerId !== player.id)
      throw Error("Player group identity mismatch");
    checkGroup(group, expectedPlayer.get(player.id), player.gameCount);
  }
  const ed = value(
    d.eventDirectory,
    "events-index.json",
    indexLimit,
    bootstrapLimit,
  );
  if (
    ed.schemaVersion !== 2 ||
    !exactSet(
      ed.events.map((e) => e.id),
      new Set(expectedEvent.keys()),
    )
  )
    throw Error("Event directory mismatch");
  for (const event of ed.events) {
    const group = value(
      event.games,
      "event-index/" + event.id + ".json",
      indexLimit,
      bootstrapLimit,
    );
    if (group.eventId !== event.id)
      throw Error("Event group identity mismatch");
    checkGroup(group, expectedEvent.get(event.id), event.gameCount);
  }
  const sd = value(
    d.scoreDirectory,
    "scores-index.json",
    indexLimit,
    bootstrapLimit,
  );
  if (
    sd.schemaVersion !== 2 ||
    !exactSet(
      sd.shards.map((s) => s.id),
      new Set(expectedShard.keys()),
    )
  )
    throw Error("Score directory mismatch");
  for (const shard of sd.shards) {
    const member = value(
      shard.membership,
      "members/" + shard.id + ".json",
      indexLimit,
      bootstrapLimit,
    );
    const score = value(
      shard.score,
      "events/" + shard.id + ".json",
      scoreLimit,
    );
    if (
      member.schemaVersion !== 2 ||
      member.shardId !== shard.id ||
      member.gameCount !== shard.gameCount ||
      !exactSet(member.gameIds, expectedShard.get(shard.id)) ||
      !exactSet(Object.keys(score), expectedShard.get(shard.id)) ||
      Object.values(score).some((pgn) => typeof pgn !== "string" || !pgn.trim())
    )
      throw Error("Score membership mismatch");
  }
  return {
    version,
    games: rows.size,
    players: roster.size,
    pages: pageIds.size,
    months: monthIds.size,
    shards: sd.shards.length,
  };
}
function main() {
  const arg = process.argv.find((x) => x.startsWith("--stage="));
  if (!arg) throw Error("Use --stage=<partition stage>");
  const root = resolve(arg.slice(8));
  const pointer = JSON.parse(
    readFileSync(join(root, "candidate.json"), "utf8"),
  );
  if (!hash.test(pointer.version)) throw Error("Invalid version");
  const versionRoot = join(root, "versions", pointer.version);
  const report = verifyPartitionGraph(pointer, (path) =>
    readFileSync(join(versionRoot, path)),
  );
  console.log("Verified partition graph: " + JSON.stringify(report));
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
)
  main();
