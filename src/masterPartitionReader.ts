// Schema 2 lazy reader for the independently verified partition prototype.
// Does not replace the schema 1 app loader until the cache/pin/UI integration.
import { verifyBytes, type Player, type RecordedGame } from "./masterPack";
import {
  createMasterMetadataCache,
  type MasterMetadataCache,
} from "./masterMetadataCache";

export interface PartitionRef {
  path: string;
  bytes: number;
  sha256: string;
}
export type ReadPartition = (
  ref: PartitionRef,
  signal: AbortSignal,
) => Promise<Uint8Array<ArrayBuffer>>;
interface PageRef extends PartitionRef {
  id: string;
  gameCount: number;
  firstDate: string;
  lastDate: string;
}
interface PartitionPlayer extends Player {
  gameCount: number;
  games: PartitionRef;
}
interface MonthRef {
  month: string;
  gameCount: number;
  pages: PageRef[];
}
interface Directory {
  schemaVersion: 2;
  ratingMonth: string;
  ratingSource: string;
  gameCount: number;
  playerCount: number;
  players: PartitionPlayer[];
  months: MonthRef[];
  eventDirectory: PartitionRef;
  scoreDirectory: PartitionRef;
}
interface PartitionManifest {
  schemaVersion: 2;
  compatibleCatalogueSchema: 2;
  license: "CC-BY-SA-4.0";
  version: string;
  ratingMonth: string;
  gameCount: number;
  playerCount: number;
  directory: PartitionRef;
  notice: PartitionRef;
  sourceIndexSha256: string;
}
interface GroupEntry {
  id: string;
  page: string;
  scoreShard: string;
  date: string;
}
export interface ScoreShard {
  id: string;
  gameCount: number;
  score: PartitionRef;
  membership: PartitionRef;
}
const hash = /^[0-9a-f]{64}$/;
const id = /^[a-z0-9-]+$/i;
const month = /^\d{4}-(?:0[1-9]|1[0-2])$/;
const scope = /^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/;
const indexLimit = 4 * 1024 * 1024;
const pageLimit = 128 * 1024;
const scoreLimit = 150 * 1024;
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const count = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0;
const validId = (v: unknown): v is string => text(v) && id.test(v);
const validHash = (v: unknown): v is string => text(v) && hash.test(v);
const validMonth = (v: unknown): v is string => text(v) && month.test(v);
function date(v: unknown): v is string {
  if (!text(v) || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const t = Date.parse(v + "T00:00:00Z");
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v;
}
function ref(v: unknown, path: string, limit = indexLimit): v is PartitionRef {
  return (
    object(v) &&
    v.path === path &&
    count(v.bytes) &&
    v.bytes <= limit &&
    validHash(v.sha256)
  );
}
function sum(values: number[]) {
  return values.reduce((a, b) => a + b, 0);
}
function exactSet(a: string[], b: string[]) {
  return (
    a.length === b.length &&
    new Set(a).size === a.length &&
    new Set(b).size === b.length &&
    a.every((x) => b.includes(x))
  );
}
function order(
  a: { date: string; id: string },
  b: { date: string; id: string },
) {
  return (
    b.date.localeCompare(a.date, "en-US") || a.id.localeCompare(b.id, "en-US")
  );
}

export async function openPartitionedMasters(
  pointer: unknown,
  read: ReadPartition,
  signal: AbortSignal,
  options: {
    cacheBrowsingMetadata?: boolean;
    sharedBrowsingMetadata?: {
      cache: MasterMetadataCache;
      access: "online" | "offline";
    };
  } = {},
) {
  if (
    !object(pointer) ||
    pointer.schemaVersion !== 2 ||
    !validHash(pointer.version) ||
    !ref(pointer.manifest, "manifest.json", 256 * 1024)
  )
    throw Error("Invalid schema 2 pointer");
  const verified = async (file: PartitionRef, s: AbortSignal) => {
    s.throwIfAborted();
    return verifyBytes(await read(file, s), file, s);
  };
  const manifestRef = pointer.manifest;
  const m = await verified(manifestRef, signal);
  if (
    !object(m) ||
    m.schemaVersion !== 2 ||
    m.compatibleCatalogueSchema !== 2 ||
    m.license !== "CC-BY-SA-4.0" ||
    m.version !== pointer.version ||
    !validMonth(m.ratingMonth) ||
    !count(m.gameCount) ||
    !count(m.playerCount) ||
    !ref(m.directory, "directory.json") ||
    !ref(m.notice, "NOTICE.txt", 32 * 1024) ||
    !validHash(m.sourceIndexSha256)
  )
    throw Error("Invalid schema 2 manifest");
  const { version, ...metadata } = m;
  const versionHash = Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(metadata) + "\n"),
      ),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  signal.throwIfAborted();
  if (versionHash !== version)
    throw Error("Invalid partition manifest version");
  const manifest = m as unknown as PartitionManifest;
  const d = await verified(manifest.directory, signal);
  if (
    !object(d) ||
    d.schemaVersion !== 2 ||
    d.ratingMonth !== manifest.ratingMonth ||
    !text(d.ratingSource) ||
    !d.ratingSource.startsWith("https://ratings.fide.com/") ||
    d.gameCount !== manifest.gameCount ||
    d.playerCount !== manifest.playerCount ||
    !Array.isArray(d.players) ||
    d.players.length !== d.playerCount ||
    !Array.isArray(d.months) ||
    !ref(d.eventDirectory, "events-index.json") ||
    !ref(d.scoreDirectory, "scores-index.json")
  )
    throw Error("Invalid schema 2 directory");
  const players = new Map<string, PartitionPlayer>(),
    pages = new Map<string, { month: string; ref: PageRef }>();
  for (const p of d.players) {
    if (
      !object(p) ||
      !text(p.id) ||
      !/^\d+$/.test(p.id) ||
      players.has(p.id) ||
      !text(p.name) ||
      !text(p.country) ||
      typeof p.rating !== "number" ||
      !Number.isFinite(p.rating) ||
      !count(p.gameCount) ||
      !ref(p.games, "players/" + p.id + ".json")
    )
      throw Error("Invalid partition player");
    players.set(p.id, p as unknown as PartitionPlayer);
  }
  let total = 0,
    lastMonth = "";
  for (const group of d.months) {
    if (
      !object(group) ||
      !validMonth(group.month) ||
      (lastMonth && lastMonth <= group.month) ||
      !count(group.gameCount) ||
      !Array.isArray(group.pages) ||
      !group.pages.length
    )
      throw Error("Invalid partition month");
    lastMonth = group.month;
    let groupCount = 0;
    for (const p of group.pages) {
      if (
        !object(p) ||
        !validId(p.id) ||
        !p.id.startsWith(group.month + "-p") ||
        pages.has(p.id) ||
        !count(p.gameCount) ||
        p.gameCount > 200 ||
        !date(p.firstDate) ||
        !date(p.lastDate) ||
        p.firstDate < p.lastDate ||
        !p.firstDate.startsWith(group.month + "-") ||
        !p.lastDate.startsWith(group.month + "-") ||
        !ref(p, "metadata/" + p.id + ".json", pageLimit)
      )
        throw Error("Invalid partition page");
      groupCount += p.gameCount;
      pages.set(p.id, { month: group.month, ref: p as unknown as PageRef });
    }
    if (groupCount !== group.gameCount)
      throw Error("Partition month count mismatch");
    total += groupCount;
  }
  if (total !== manifest.gameCount)
    throw Error("Partition directory game count mismatch");
  const directory = d as unknown as Directory;
  // A document-level cache is injected only by the live Expanded browser.
  // The edition has already been verified above. Isolate online and cache-only
  // reads so a fallback session cannot coalesce onto a network-capable reader.
  // Download/pin verification still uses the raw verified read path.
  const browsingCache =
    options.sharedBrowsingMetadata?.cache ??
    (options.cacheBrowsingMetadata ? createMasterMetadataCache() : undefined);
  const browsingNamespace =
    version + ":" + (options.sharedBrowsingMetadata?.access ?? "session");
  function browse<T>(
    file: PartitionRef,
    s: AbortSignal,
    load: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    return browsingCache
      ? browsingCache.get(
          browsingNamespace + ":" + file.path + ":" + file.sha256,
          file.bytes,
          s,
          load,
        )
      : load(s);
  }

  async function loadPage(
    pageId: string,
    s: AbortSignal,
  ): Promise<RecordedGame[]> {
    const p = pages.get(pageId);
    if (!p) throw Error("Unknown metadata page");
    const v = await verified(p.ref, s);
    if (
      !object(v) ||
      v.schemaVersion !== 2 ||
      v.page !== pageId ||
      v.month !== p.month ||
      v.gameCount !== p.ref.gameCount ||
      !Array.isArray(v.games) ||
      v.games.length !== v.gameCount
    )
      throw Error("Invalid metadata page");
    const seen = new Set<string>();
    let previous: RecordedGame | undefined;
    for (const g of v.games) {
      if (
        !object(g) ||
        !validId(g.id) ||
        seen.has(g.id) ||
        !date(g.date) ||
        !g.date.startsWith(p.month + "-") ||
        !text(g.white) ||
        !text(g.black) ||
        !validId(g.event) ||
        !text(g.eventName) ||
        (g.shard !== undefined && !validId(g.shard)) ||
        !text(g.source) ||
        !/^https:\/\/lichess\.org\/broadcast\//.test(g.source) ||
        !text(g.result) ||
        !["1-0", "0-1", "1/2-1/2"].includes(g.result) ||
        !Array.isArray(g.players) ||
        !g.players.length ||
        new Set(g.players).size !== g.players.length ||
        g.players.some((player) => !players.has(player))
      )
        throw Error("Invalid partition game");
      const row = g as unknown as RecordedGame;
      if (previous && order(previous, row) > 0)
        throw Error("Invalid partition game order");
      previous = row;
      seen.add(row.id);
    }
    if (
      v.games[0].date !== p.ref.firstDate ||
      v.games.at(-1).date !== p.ref.lastDate
    )
      throw Error("Metadata date bounds mismatch");
    return v.games as RecordedGame[];
  }

  function loadBrowsingPage(pageId: string, s: AbortSignal) {
    const page = pages.get(pageId);
    if (!page) return Promise.reject(Error("Unknown metadata page"));
    return browse(page.ref, s, (signal) => loadPage(pageId, signal));
  }

  // Exact pagination uses month directory counts and loads only pages that
  // intersect the request. Search/filter scans are a separate explicit path.
  async function loadCataloguePage(
    offset: number,
    limit: number,
    s: AbortSignal,
    dateScope?: string,
  ) {
    if (
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 200 ||
      (dateScope !== undefined && !scope.test(dateScope))
    )
      throw Error("Invalid catalogue page request");
    s.throwIfAborted();
    const selected = directory.months.filter(
      (m) =>
        !dateScope ||
        m.month === dateScope ||
        m.month.startsWith(dateScope + "-"),
    );
    const total = sum(selected.map((m) => m.gameCount));
    let cursor = 0;
    const games: RecordedGame[] = [];
    const seen = new Set<string>();
    for (const group of selected) {
      for (const page of group.pages) {
        s.throwIfAborted();
        const end = cursor + page.gameCount;
        if (end > offset && cursor < offset + limit) {
          const rows = await loadBrowsingPage(page.id, s);
          for (const row of rows.slice(
            Math.max(0, offset - cursor),
            Math.min(page.gameCount, offset + limit - cursor),
          )) {
            if (seen.has(row.id)) throw Error("Duplicate catalogue game");
            if (games.length && order(games[games.length - 1], row) > 0)
              throw Error("Catalogue page order mismatch");
            seen.add(row.id);
            games.push(row);
          }
        }
        cursor = end;
        if (cursor >= offset + limit) return { games, total };
      }
    }
    return { games, total };
  }

  async function readPlayerGroup(
    playerId: string,
    s: AbortSignal,
  ): Promise<GroupEntry[]> {
    const player = players.get(playerId);
    if (!player) throw Error("Unknown partition player");
    const v = await verified(player.games, s);
    if (
      !object(v) ||
      v.schemaVersion !== 2 ||
      v.playerId !== playerId ||
      v.gameCount !== player.gameCount ||
      !Array.isArray(v.entries) ||
      v.entries.length !== player.gameCount
    )
      throw Error("Invalid player group");
    const seen = new Set<string>();
    let previous: GroupEntry | undefined;
    for (const e of v.entries) {
      if (
        !object(e) ||
        !validId(e.id) ||
        seen.has(e.id) ||
        !validId(e.page) ||
        !pages.has(e.page) ||
        !validId(e.scoreShard) ||
        !date(e.date) ||
        !e.date.startsWith(pages.get(e.page)!.month + "-")
      )
        throw Error("Invalid player game reference");
      const entry = e as unknown as GroupEntry;
      if (previous && order(previous, entry) > 0)
        throw Error("Invalid player group order");
      previous = entry;
      seen.add(entry.id);
    }
    return v.entries as GroupEntry[];
  }

  function loadPlayerGroup(playerId: string, s: AbortSignal) {
    const player = players.get(playerId);
    if (!player) return Promise.reject(Error("Unknown partition player"));
    return browse(player.games, s, (signal) =>
      readPlayerGroup(playerId, signal),
    );
  }

  async function loadPlayerPage(
    playerId: string,
    offset: number,
    limit: number,
    s: AbortSignal,
    dateScope?: string,
  ) {
    if (
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 200 ||
      (dateScope !== undefined && !scope.test(dateScope))
    )
      throw Error("Invalid player page request");
    const group = (await loadPlayerGroup(playerId, s)).filter(
      (e) => !dateScope || e.date.startsWith(dateScope + "-"),
    );
    const selected = group.slice(offset, offset + limit);
    const loaded = new Map<string, RecordedGame[]>();
    // A player's visible 30 games can span many tournament metadata pages.
    // Fetch only the distinct selected pages in small batches, while keeping
    // the verified group order, byte checks and cancellation semantics intact.
    const selectedPages = [...new Set(selected.map((entry) => entry.page))];
    const batchSize = 4;
    for (let i = 0; i < selectedPages.length; i += batchSize) {
      s.throwIfAborted();
      const batch = selectedPages.slice(i, i + batchSize);
      const rows = await Promise.all(
        batch.map((id) => loadBrowsingPage(id, s)),
      );
      s.throwIfAborted();
      batch.forEach((id, index) => loaded.set(id, rows[index]));
    }
    const games: RecordedGame[] = [];
    for (const entry of selected) {
      s.throwIfAborted();
      const row = loaded.get(entry.page)!.find((g) => g.id === entry.id);
      if (
        !row ||
        !row.players.includes(playerId) ||
        row.date !== entry.date ||
        (row.shard || row.event) !== entry.scoreShard
      )
        throw Error("Player metadata reference mismatch");
      games.push(row);
    }
    return { games, total: group.length };
  }

  async function readScoreDirectory(s: AbortSignal): Promise<ScoreShard[]> {
    const dir = await verified(directory.scoreDirectory, s);
    if (!object(dir) || dir.schemaVersion !== 2 || !Array.isArray(dir.shards))
      throw Error("Invalid score directory");
    const scoreIds = new Set<string>();
    let total = 0;
    for (const record of dir.shards) {
      if (
        !object(record) ||
        !validId(record.id) ||
        scoreIds.has(record.id) ||
        !count(record.gameCount) ||
        !ref(record.score, "events/" + record.id + ".json", scoreLimit) ||
        !ref(record.membership, "members/" + record.id + ".json")
      )
        throw Error("Invalid score directory entry");
      scoreIds.add(record.id);
      total += record.gameCount;
    }
    if (total !== manifest.gameCount)
      throw Error("Score directory count mismatch");
    return dir.shards as ScoreShard[];
  }

  function loadScoreDirectory(s: AbortSignal) {
    return browse(directory.scoreDirectory, s, readScoreDirectory);
  }

  async function loadScoreShard(shard: ScoreShard, s: AbortSignal) {
    const member = await verified(shard.membership, s);
    if (
      !object(member) ||
      member.schemaVersion !== 2 ||
      member.shardId !== shard.id ||
      member.gameCount !== shard.gameCount ||
      !Array.isArray(member.gameIds) ||
      member.gameIds.length !== shard.gameCount ||
      member.gameIds.some((i) => !validId(i)) ||
      new Set(member.gameIds).size !== member.gameIds.length
    )
      throw Error("Invalid shard membership");
    const scores = await verified(shard.score, s);
    if (
      !object(scores) ||
      !exactSet(Object.keys(scores), member.gameIds) ||
      Object.values(scores).some((pgn) => !text(pgn))
    )
      throw Error("Invalid score shard");
    s.throwIfAborted();
    return scores as Record<string, string>;
  }

  async function loadGameScore(game: RecordedGame, s: AbortSignal) {
    const shard = (await loadScoreDirectory(s)).find(
      (part) => part.id === (game.shard || game.event),
    );
    if (!shard) throw Error("Unknown score shard");
    const scores = await loadScoreShard(shard, s);
    if (!Object.hasOwn(scores, game.id))
      throw Error("Missing requested game score");
    return scores[game.id];
  }

  async function buildPlayerPlan(
    playerId: string,
    s: AbortSignal,
    dateScope: string | undefined,
    allowCache: boolean,
  ) {
    if (dateScope !== undefined && !scope.test(dateScope))
      throw Error("Invalid player pack date scope");
    const player = players.get(playerId);
    if (!player) throw Error("Unknown partition player");
    const entries = (
      await (allowCache
        ? loadPlayerGroup(playerId, s)
        : readPlayerGroup(playerId, s))
    ).filter((entry) => !dateScope || entry.date.startsWith(dateScope + "-"));
    if (!entries.length) throw Error("No games in player pack");
    const pageIds = [...new Set(entries.map((entry) => entry.page))];
    const scoreIds = new Set(entries.map((entry) => entry.scoreShard));
    const shards = (
      await (allowCache ? loadScoreDirectory(s) : readScoreDirectory(s))
    ).filter((part) => scoreIds.has(part.id));
    if (shards.length !== scoreIds.size)
      throw Error("Missing player score shard");
    const refs = [
      manifest.directory,
      player.games,
      directory.scoreDirectory,
      ...pageIds.map((id) => pages.get(id)!.ref),
      ...shards.flatMap((part) => [part.membership, part.score]),
    ];
    return {
      playerId,
      dateScope,
      gameCount: entries.length,
      bytes: sum(refs.map((ref) => ref.bytes)) + manifestRef.bytes,
      // All files besides the version manifest. Deterministic path order is
      // used for pins and shared-dependency comparison.
      refs: refs
        .map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 }))
        .sort((a, b) => a.path.localeCompare(b.path, "en-US")),
      scoreFiles: shards.map((part) => part.score.path),
      entries,
      shards,
    };
  }

  function planPlayerPack(
    playerId: string,
    s: AbortSignal,
    dateScope?: string,
  ) {
    return buildPlayerPlan(playerId, s, dateScope, true);
  }

  async function verifyPlayerPack(
    playerId: string,
    s: AbortSignal,
    dateScope?: string,
    progress?: (done: number, total: number) => void,
  ) {
    // A previously decoded value is not proof of durable completeness.
    const plan = await buildPlayerPlan(playerId, s, dateScope, false);
    const loaded = new Map<string, RecordedGame[]>();
    for (const entry of plan.entries) {
      s.throwIfAborted();
      if (!loaded.has(entry.page))
        loaded.set(entry.page, await loadPage(entry.page, s));
      const row = loaded.get(entry.page)!.find((game) => game.id === entry.id);
      if (
        !row ||
        !row.players.includes(playerId) ||
        row.date !== entry.date ||
        (row.shard || row.event) !== entry.scoreShard
      )
        throw Error("Player metadata reference mismatch");
    }
    progress?.(0, plan.shards.length);
    for (let i = 0; i < plan.shards.length; i++) {
      const part = plan.shards[i];
      const scores = await loadScoreShard(part, s);
      if (
        plan.entries.some(
          (entry) =>
            entry.scoreShard === part.id && !Object.hasOwn(scores, entry.id),
        )
      )
        throw Error("Player score membership mismatch");
      progress?.(i + 1, plan.shards.length);
    }
    s.throwIfAborted();
    return plan;
  }
  return {
    manifest,
    directory,
    loadPage,
    loadCataloguePage,
    loadPlayerGroup,
    loadPlayerPage,
    loadGameScore,
    planPlayerPack,
    verifyPlayerPack,
    browsingCacheStats: () => browsingCache?.stats(),
  };
}
