import { filterMasterDates } from "./masterDateGroups";

export interface Player {
  id: string;
  name: string;
  country: string;
  rating: number;
}
export interface RecordedGame {
  id: string;
  white: string;
  black: string;
  players: string[];
  event: string;
  shard?: string;
  eventName: string;
  date: string;
  result: string;
  source: string;
  eco?: string;
  opening?: string;
  plies?: number;
}
export interface MasterIndex {
  ratingMonth: string;
  ratingSource: string;
  players: Player[];
  games: RecordedGame[];
}
interface FileRef {
  path: string;
  bytes: number;
  sha256: string;
}
interface ShardRef extends FileRef {
  id: string;
  gameCount: number;
}
interface Pointer {
  schemaVersion: 1;
  version: string;
  manifest: FileRef;
}
interface Manifest {
  schemaVersion: 1;
  version: string;
  license: "CC-BY-SA-4.0";
  compatibleCatalogueSchema: 1;
  ratingMonth: string;
  gameCount: number;
  playerCount: number;
  index: FileRef;
  groups: FileRef;
  notice: FileRef;
  shards: ShardRef[];
}
export type MasterCatalogue = "starter" | "pilot";
export interface MasterRelease {
  manifest: Manifest;
  index: MasterIndex;
  cachedCatalogue?: boolean;
  manifestRef?: FileRef;
  catalogue?: MasterCatalogue;
  savedVersion?: boolean;
}
const HASH = /^[0-9a-f]{64}$/;
const ID = /^[a-z0-9-]+$/i;
const MONTH = /^\d{4}-(?:0[1-9]|1[0-2])$/;
const SHARD_BYTES = 150 * 1024;
const INDEX_BYTES = 4 * 1024 * 1024;
const MANIFEST_BYTES = 256 * 1024;
const POINTER_BYTES = 4096;

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function string(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
function file(value: unknown, path: string, limit: number): value is FileRef {
  return (
    object(value) &&
    value.path === path &&
    count(value.bytes) &&
    value.bytes <= limit &&
    string(value.sha256) &&
    HASH.test(value.sha256)
  );
}
export function parsePointer(value: unknown): Pointer {
  if (
    !object(value) ||
    value.schemaVersion !== 1 ||
    !string(value.version) ||
    !HASH.test(value.version) ||
    !file(value.manifest, "manifest.json", MANIFEST_BYTES)
  )
    throw Error("Invalid master pack pointer");
  return value as unknown as Pointer;
}
export function parseManifest(value: unknown, version: string): Manifest {
  if (
    !object(value) ||
    value.schemaVersion !== 1 ||
    value.version !== version ||
    value.compatibleCatalogueSchema !== 1 ||
    value.license !== "CC-BY-SA-4.0" ||
    !string(value.ratingMonth) ||
    !MONTH.test(value.ratingMonth) ||
    !count(value.gameCount) ||
    !count(value.playerCount) ||
    !file(value.index, "index.json", INDEX_BYTES) ||
    !file(value.groups, "groups.json", INDEX_BYTES) ||
    !file(value.notice, "NOTICE.txt", 32 * 1024) ||
    !Array.isArray(value.shards)
  )
    throw Error("Invalid master pack manifest");
  const seen = new Set<string>();
  let total = 0;
  for (const shard of value.shards) {
    if (
      !object(shard) ||
      !string(shard.id) ||
      !ID.test(shard.id) ||
      seen.has(shard.id) ||
      !count(shard.gameCount) ||
      !file(shard, "events/" + shard.id + ".json", SHARD_BYTES)
    )
      throw Error("Invalid or duplicate master pack shard");
    seen.add(shard.id);
    total += shard.gameCount;
  }
  if (total !== value.gameCount) throw Error("Master pack count mismatch");
  return value as unknown as Manifest;
}
function isCivilDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + "T00:00:00Z");
  return (
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
  );
}
export function parseIndex(value: unknown, manifest: Manifest): MasterIndex {
  if (
    !object(value) ||
    value.ratingMonth !== manifest.ratingMonth ||
    !string(value.ratingSource) ||
    !value.ratingSource.startsWith("https://ratings.fide.com/") ||
    !Array.isArray(value.players) ||
    !Array.isArray(value.games) ||
    value.players.length !== manifest.playerCount ||
    value.games.length !== manifest.gameCount
  )
    throw Error("Invalid master pack index");
  const players = new Set<string>(),
    games = new Set<string>();
  const counts = new Map(manifest.shards.map((shard) => [shard.id, 0]));
  for (const p of value.players) {
    if (
      !object(p) ||
      !string(p.id) ||
      !/^\d+$/.test(p.id) ||
      players.has(p.id) ||
      !string(p.name) ||
      !string(p.country) ||
      typeof p.rating !== "number" ||
      !Number.isFinite(p.rating)
    )
      throw Error("Invalid master pack player");
    players.add(p.id);
  }
  for (const g of value.games) {
    if (
      !object(g) ||
      !string(g.id) ||
      !ID.test(g.id) ||
      games.has(g.id) ||
      !string(g.white) ||
      !string(g.black) ||
      !string(g.event) ||
      !string(g.eventName) ||
      !string(g.date) ||
      !isCivilDate(g.date) ||
      (g.eco !== undefined && !string(g.eco)) ||
      (g.opening !== undefined && !string(g.opening)) ||
      (g.plies !== undefined && !count(g.plies)) ||
      !string(g.result) ||
      !["1-0", "0-1", "1/2-1/2"].includes(g.result) ||
      !string(g.source) ||
      !g.source.startsWith("https://lichess.org/broadcast/") ||
      !Array.isArray(g.players) ||
      !g.players.length ||
      g.players.some((id) => !players.has(id)) ||
      new Set(g.players).size !== g.players.length
    )
      throw Error("Invalid master pack game");
    const shard = g.shard ?? g.event;
    if (!string(shard) || !counts.has(shard))
      throw Error("Unknown master pack shard");
    counts.set(shard, counts.get(shard)! + 1);
    games.add(g.id);
  }
  if (manifest.shards.some((shard) => counts.get(shard.id) !== shard.gameCount))
    throw Error("Master pack index/shard counts disagree");
  return value as unknown as MasterIndex;
}
export function parseShard(
  value: unknown,
  release: MasterRelease,
  shardId: string,
): Record<string, string> {
  const expected = release.index.games.filter(
    (g) => (g.shard || g.event) === shardId,
  );
  if (
    !object(value) ||
    !expected.length ||
    Object.keys(value).length !== expected.length ||
    expected.some((g) => !Object.hasOwn(value, g.id) || !string(value[g.id]))
  )
    throw Error("Invalid master pack scores");
  return value as Record<string, string>;
}

/** A bounded read: size is decoded bytes, not compressed transfer size. */
export async function readBytes(
  response: Response,
  limit: number,
  signal: AbortSignal,
) {
  if (!response.ok || !response.body)
    throw Error("Master pack download failed");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) throw Error("Master pack exceeds size limit");
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  signal.throwIfAborted();
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
export async function verifyMasterByteHash(
  bytes: Uint8Array<ArrayBuffer>,
  ref: FileRef,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  if (bytes.length !== ref.bytes)
    throw Error("Master pack byte count mismatch");
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  signal.throwIfAborted();
  if (hash !== ref.sha256) throw Error("Master pack checksum mismatch");
}
export async function verifyBytes(
  bytes: Uint8Array<ArrayBuffer>,
  ref: FileRef,
  signal: AbortSignal,
) {
  await verifyMasterByteHash(bytes, ref, signal);
  return decode(bytes);
}
function decode(bytes: Uint8Array) {
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  ) as unknown;
}
// Distinct cache from app shell/version and all private game storage.
export function packBase() {
  return new URL(
    import.meta.env.BASE_URL + "data/master-packs/",
    document.baseURI,
  );
}
export async function packCache(base: URL) {
  try {
    return await caches.open("chesslens-public-master-packs-v1:" + base.href);
  } catch {
    return undefined;
  } // Browsing should still work when storage is unavailable.
}
export async function save(
  cache: Cache | undefined,
  url: URL,
  bytes: Uint8Array<ArrayBuffer>,
) {
  if (!cache) return false;
  try {
    await cache.put(
      url.href,
      new Response(bytes, { headers: { "Content-Type": "application/json" } }),
    );
    return true;
  } catch {
    return false;
  }
}
async function verified<T>(
  base: URL,
  ref: FileRef,
  check: (value: unknown) => T,
  cache: Cache | undefined,
  signal: AbortSignal,
  offline = false,
) {
  const url = new URL(ref.path, base);
  // All paths have been checked against the expected version-relative filenames.
  if (!url.href.startsWith(base.href)) throw Error("Invalid master pack path");
  const cached = await cache?.match(url.href).catch(() => undefined);
  if (cached) {
    try {
      return {
        value: check(
          await verifyBytes(
            await readBytes(cached, ref.bytes, signal),
            ref,
            signal,
          ),
        ),
        stored: true,
      };
    } catch {
      signal.throwIfAborted();
      await cache?.delete(url.href).catch(() => {});
    }
  }
  if (offline) throw Error("Master pack not available offline");
  const response = await fetch(url, { signal, cache: "no-store" });
  const bytes = await readBytes(response, ref.bytes, signal);
  const value = check(await verifyBytes(bytes, ref, signal));
  return { value, stored: await save(cache, url, bytes) };
}
function cataloguePointer(base: URL, catalogue: MasterCatalogue = "starter") {
  return new URL(catalogue === "pilot" ? "pilot.json" : "latest.json", base);
}

export async function openMasterVersion(
  base: URL,
  pointer: Pointer,
  cache: Cache | undefined,
  signal: AbortSignal,
  offline: boolean,
) {
  const versionBase = new URL("versions/" + pointer.version + "/", base);
  const manifest = await verified(
    versionBase,
    pointer.manifest,
    (value) => parseManifest(value, pointer.version),
    cache,
    signal,
    offline,
  );
  const index = await verified(
    versionBase,
    manifest.value.index,
    (value) => parseIndex(value, manifest.value),
    cache,
    signal,
    offline,
  );
  signal.throwIfAborted();
  return {
    release: {
      manifest: manifest.value,
      index: index.value,
      cachedCatalogue: offline,
      manifestRef: pointer.manifest,
    } satisfies MasterRelease,
    stored: manifest.stored && index.stored,
  };
}

export async function loadMasterRelease(
  signal: AbortSignal,
  catalogue: MasterCatalogue = "starter",
): Promise<MasterRelease> {
  const base = packBase(),
    cache = await packCache(base),
    latest = cataloguePointer(base, catalogue);
  const open = async (bytes: Uint8Array<ArrayBuffer>, offline: boolean) => {
    const pointer = parsePointer(decode(bytes));
    const result = await openMasterVersion(
      base,
      pointer,
      cache,
      signal,
      offline,
    );
    // Publish only this catalogue's validated pointer; never replace another.
    if (!offline && result.stored) await save(cache, latest, bytes);
    return { ...result.release, catalogue };
  };
  try {
    const response = await fetch(latest, { signal, cache: "no-store" });
    return await open(await readBytes(response, POINTER_BYTES, signal), false);
  } catch (error) {
    signal.throwIfAborted();
    const old = await cache?.match(latest.href).catch(() => undefined);
    if (old) return open(await readBytes(old, POINTER_BYTES, signal), true);
    throw error;
  }
}
export async function loadMasterShard(
  release: MasterRelease,
  shardId: string,
  signal: AbortSignal,
) {
  const shard = release.manifest.shards.find((s) => s.id === shardId);
  if (!shard) throw Error("Unknown master pack shard");
  const base = packBase(),
    cache = await packCache(base);
  return (
    await verified(
      new URL("versions/" + release.manifest.version + "/", base),
      shard,
      (value) => parseShard(value, release, shardId),
      cache,
      signal,
    )
  ).value;
}

export interface PlayerPackPlan {
  playerId: string;
  dateScope?: string;
  gameCount: number;
  scoreBytes: number;
  shardIds: string[];
}
export function planMasterPlayerPack(
  release: MasterRelease,
  playerId: string,
  dateScope?: string,
): PlayerPackPlan {
  if (
    !/^\d+$/.test(playerId) ||
    !release.index.players.some((p) => p.id === playerId)
  )
    throw Error("Unknown player");
  if (dateScope !== undefined && !isPlayerDateScope(dateScope))
    throw Error("Invalid player pack date scope");
  const playerGames = release.index.games.filter((game) =>
    game.players.includes(playerId),
  );
  const games = dateScope
    ? filterMasterDates(playerGames, dateScope)
    : playerGames;
  const ids = new Set(games.map((g) => g.shard || g.event));
  const shards = release.manifest.shards.filter((shard) => ids.has(shard.id));
  if (!games.length || shards.length !== ids.size)
    throw Error("Missing player pack scores");
  return {
    playerId,
    ...(dateScope ? { dateScope } : {}),
    gameCount: games.length,
    scoreBytes: shards.reduce((sum, shard) => sum + shard.bytes, 0),
    shardIds: shards.map((shard) => shard.id),
  };
}
interface PlayerPin {
  schemaVersion: 1;
  version: string;
  manifest: FileRef;
  playerId: string;
  dateScope?: string;
  gameCount: number;
  shardIds: string[];
  savedAt: number;
}
export type PlayerPackStatus =
  "not-downloaded" | "ready" | "incomplete" | "unavailable";
const PIN_BYTES = 256 * 1024;
function isPlayerDateScope(value: string) {
  return /^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/.test(value);
}
function pinUrl(
  base: URL,
  version: string,
  playerId: string,
  dateScope?: string,
) {
  if (
    !HASH.test(version) ||
    !/^\d+$/.test(playerId) ||
    (dateScope !== undefined && !isPlayerDateScope(dateScope))
  )
    throw Error("Invalid player pack identity");
  // Unscoped records retain the original v1 key and metadata.
  return new URL(
    "pins/" +
      version +
      "/player-" +
      playerId +
      (dateScope ? "-date-" + dateScope : "") +
      ".json",
    base,
  );
}
function parsePinKey(fileName: string) {
  const match =
    /^player-(\d+)(?:-date-(\d{4}(?:-(?:0[1-9]|1[0-2]))?))?\.json$/.exec(
      fileName,
    );
  if (!match) throw Error("Unknown download record");
  return { playerId: match[1], dateScope: match[2] };
}
function versionRoot(base: URL, release: MasterRelease) {
  return new URL("versions/" + release.manifest.version + "/", base);
}
function parsePin(
  value: unknown,
  release: MasterRelease,
  plan: PlayerPackPlan,
): PlayerPin {
  if (
    !object(value) ||
    value.schemaVersion !== 1 ||
    value.version !== release.manifest.version ||
    value.playerId !== plan.playerId ||
    value.dateScope !== plan.dateScope ||
    value.gameCount !== plan.gameCount ||
    !file(value.manifest, "manifest.json", MANIFEST_BYTES) ||
    value.manifest.sha256 !== release.manifestRef?.sha256 ||
    value.manifest.bytes !== release.manifestRef?.bytes ||
    !Array.isArray(value.shardIds) ||
    value.shardIds.length !== plan.shardIds.length ||
    value.shardIds.some((id, i) => id !== plan.shardIds[i]) ||
    !count(value.savedAt)
  )
    throw Error("Invalid saved player pack");
  return value as unknown as PlayerPin;
}
async function getPin(
  cache: Cache,
  base: URL,
  release: MasterRelease,
  plan: PlayerPackPlan,
  signal: AbortSignal,
) {
  const response = await cache.match(
    pinUrl(base, release.manifest.version, plan.playerId, plan.dateScope).href,
  );
  return response
    ? parsePin(
        decode(await readBytes(response, PIN_BYTES, signal)),
        release,
        plan,
      )
    : undefined;
}
async function verifyPlayerFiles(
  base: URL,
  cache: Cache,
  release: MasterRelease,
  plan: PlayerPackPlan,
  signal: AbortSignal,
  offline: boolean,
  progress?: (done: number, total: number) => void,
) {
  if (!release.manifestRef) throw Error("No verified catalogue manifest");
  const root = versionRoot(base, release);
  const manifest = await verified(
    root,
    release.manifestRef,
    (v) => parseManifest(v, release.manifest.version),
    cache,
    signal,
    offline,
  );
  const index = await verified(
    root,
    manifest.value.index,
    (v) => parseIndex(v, manifest.value),
    cache,
    signal,
    offline,
  );
  if (!manifest.stored || !index.stored)
    throw Error("Not enough local storage for catalogue");
  const verifiedRelease = {
    manifest: manifest.value,
    index: index.value,
    manifestRef: release.manifestRef,
  };
  const verifiedPlan = planMasterPlayerPack(
    verifiedRelease,
    plan.playerId,
    plan.dateScope,
  );
  if (JSON.stringify(verifiedPlan) !== JSON.stringify(plan))
    throw Error("Player pack changed");
  progress?.(0, plan.shardIds.length);
  for (let i = 0; i < plan.shardIds.length; i++) {
    signal.throwIfAborted();
    const id = plan.shardIds[i];
    const ref = manifest.value.shards.find((s) => s.id === id)!;
    const result = await verified(
      root,
      ref,
      (v) => parseShard(v, verifiedRelease, id),
      cache,
      signal,
      offline,
    );
    if (!result.stored) throw Error("Not enough local storage for game scores");
    progress?.(i + 1, plan.shardIds.length);
  }
  signal.throwIfAborted();
}
// Serialize explicit pin/removal across tabs. If the browser cannot coordinate
// writes, avoid promising durable downloads or deleting shared dependencies.
export function supportsMasterPlayerPacks() {
  return (
    typeof caches !== "undefined" &&
    typeof navigator !== "undefined" &&
    !!navigator.locks
  );
}
export async function playerPackLock<T>(
  base: URL,
  signal: AbortSignal,
  task: () => Promise<T>,
): Promise<T> {
  if (!supportsMasterPlayerPacks())
    throw Error("Offline downloads are not supported in this browser");
  return navigator.locks.request(
    "chesslens-master-pins:" + base.href,
    { signal },
    async () => {
      signal.throwIfAborted();
      return task();
    },
  );
}
// A ready pin must be reachable from the cached catalogue on a fresh offline
// launch. Repair a missing/corrupt pointer only after its dependencies verify;
// never overwrite a different valid version from a concurrent catalogue update.
async function ensurePinPointer(
  base: URL,
  cache: Cache,
  release: MasterRelease,
  signal: AbortSignal,
  repair: boolean,
) {
  if (!release.manifestRef) throw Error("No verified catalogue manifest");
  // A validated pin includes its immutable version reference. Downloaded
  // profiles reopen from that record rather than either live latest pointer.
  if (release.savedVersion) return;
  const latest = cataloguePointer(base, release.catalogue);
  const existing = await cache.match(latest.href);
  let pointer: Pointer | undefined;
  if (existing) {
    try {
      pointer = parsePointer(
        decode(await readBytes(existing, POINTER_BYTES, signal)),
      );
    } catch {
      signal.throwIfAborted();
    }
  }
  if (pointer) {
    if (
      pointer.version !== release.manifest.version ||
      pointer.manifest.sha256 !== release.manifestRef.sha256 ||
      pointer.manifest.bytes !== release.manifestRef.bytes
    )
      throw Error("Catalogue updated; reopen current players");
    return;
  }
  if (!repair) throw Error("Saved catalogue unavailable");
  signal.throwIfAborted();
  const bytes = new TextEncoder().encode(
    JSON.stringify({
      schemaVersion: 1,
      version: release.manifest.version,
      manifest: release.manifestRef,
    }),
  );
  if (!(await save(cache, latest, bytes)))
    throw Error("Could not save offline catalogue");
}
export async function masterPlayerPackStatus(
  release: MasterRelease,
  playerId: string,
  signal: AbortSignal,
  dateScope?: string,
): Promise<PlayerPackStatus> {
  if (!supportsMasterPlayerPacks()) return "unavailable";
  const base = packBase(),
    cache = await packCache(base);
  if (!cache) return "unavailable";
  const plan = planMasterPlayerPack(release, playerId, dateScope);
  return playerPackLock(base, signal, async () => {
    try {
      if (!(await getPin(cache, base, release, plan, signal)))
        return "not-downloaded";
      await verifyPlayerFiles(base, cache, release, plan, signal, true);
      await ensurePinPointer(base, cache, release, signal, false);
      return "ready";
    } catch {
      signal.throwIfAborted();
      return "incomplete";
    }
  });
}
export async function downloadMasterPlayerPack(
  release: MasterRelease,
  playerId: string,
  signal: AbortSignal,
  progress?: (done: number, total: number) => void,
  dateScope?: string,
) {
  const base = packBase(),
    plan = planMasterPlayerPack(release, playerId, dateScope);
  return playerPackLock(base, signal, async () => {
    const cache = await packCache(base);
    if (!cache) throw Error("Local storage unavailable");
    await verifyPlayerFiles(
      base,
      cache,
      release,
      plan,
      signal,
      false,
      progress,
    );
    // Ensure every dependency remains readable before recording completion.
    await verifyPlayerFiles(base, cache, release, plan, signal, true);
    await ensurePinPointer(base, cache, release, signal, true);
    signal.throwIfAborted();
    const pin: PlayerPin = {
      schemaVersion: 1,
      version: release.manifest.version,
      manifest: release.manifestRef!,
      playerId,
      ...(dateScope ? { dateScope } : {}),
      gameCount: plan.gameCount,
      shardIds: plan.shardIds,
      savedAt: Date.now(),
    };
    const url = pinUrl(base, pin.version, playerId, dateScope);
    const bytes = new TextEncoder().encode(JSON.stringify(pin));
    if (bytes.length > PIN_BYTES || !(await save(cache, url, bytes)))
      throw Error("Could not save offline download");
    // A cancellation during the final write is a completed, valid pin, not
    // a partial pack. The UI re-reads the authoritative metadata on return.
  });
}
export async function removeMasterPlayerPack(
  release: MasterRelease,
  playerId: string,
  signal: AbortSignal,
  dateScope?: string,
) {
  const base = packBase(),
    plan = planMasterPlayerPack(release, playerId, dateScope);
  return playerPackLock(base, signal, async () => {
    const cache = await packCache(base);
    if (!cache) throw Error("Local storage unavailable");
    const target = pinUrl(base, release.manifest.version, playerId, dateScope);
    const shared = new Set<string>();
    let safeToDelete = true;
    const prefix = new URL("pins/" + release.manifest.version + "/", base).href;
    for (const key of await cache.keys()) {
      if (!key.url.startsWith(prefix) || key.url === target.href) continue;
      try {
        const otherKey = parsePinKey(key.url.slice(prefix.length));
        const other = await getPin(
          cache,
          base,
          release,
          planMasterPlayerPack(release, otherKey.playerId, otherKey.dateScope),
          signal,
        );
        if (!other) throw Error("Missing download record");
        for (const shardId of other.shardIds) shared.add(shardId);
      } catch {
        signal.throwIfAborted();
        // Fail closed: malformed metadata cannot authorize deleting bytes.
        safeToDelete = false;
      }
    }
    signal.throwIfAborted();
    await cache.delete(target.href);
    if (!safeToDelete) return { freedBytes: 0, retained: true };
    let freedBytes = 0;
    const root = versionRoot(base, release);
    for (const id of plan.shardIds) {
      if (shared.has(id)) continue;
      const ref = release.manifest.shards.find((s) => s.id === id)!;
      if (await cache.delete(new URL(ref.path, root).href))
        freedBytes += ref.bytes;
    }
    return { freedBytes, retained: false };
  });
}

export interface SavedMasterPlayer {
  release: MasterRelease;
  player: Player;
  dateScope?: string;
  gameCount: number;
  savedAt: number;
}
export async function listSavedMasterPlayers(
  signal: AbortSignal,
): Promise<{ players: SavedMasterPlayer[]; unavailable: number }> {
  const base = packBase(),
    cache = await packCache(base);
  if (!cache) throw Error("Offline catalogue storage unavailable");
  const players: SavedMasterPlayer[] = [];
  const versions = new Map<string, MasterRelease>();
  let unavailable = 0;
  const prefix = new URL("pins/", base).href;
  for (const request of await cache.keys()) {
    signal.throwIfAborted();
    if (!request.url.startsWith(prefix)) continue;
    const match = request.url
      .slice(prefix.length)
      .match(/^([0-9a-f]{64})\/(.+)$/);
    if (!match) {
      unavailable++;
      continue;
    }
    const [, version, fileName] = match;
    try {
      const { playerId, dateScope } = parsePinKey(fileName);
      const response = await cache.match(request);
      if (!response) throw Error("Missing pin");
      const value = decode(await readBytes(response, PIN_BYTES, signal));
      if (!object(value)) throw Error("Invalid pin");
      const pointer = parsePointer({
        schemaVersion: 1,
        version,
        manifest: value.manifest,
      });
      const key =
        version + ":" + pointer.manifest.sha256 + ":" + pointer.manifest.bytes;
      let release = versions.get(key);
      if (!release) {
        const result = await openMasterVersion(
          base,
          pointer,
          cache,
          signal,
          true,
        );
        release = { ...result.release, savedVersion: true };
        versions.set(key, release);
      }
      const plan = planMasterPlayerPack(release, playerId, dateScope);
      const pin = parsePin(value, release, plan);
      const player = release.index.players.find((p) => p.id === playerId)!;
      players.push({
        release,
        player,
        ...(dateScope ? { dateScope } : {}),
        gameCount: pin.gameCount,
        savedAt: pin.savedAt,
      });
    } catch {
      signal.throwIfAborted();
      unavailable++;
    }
  }
  players.sort(
    (a, b) =>
      b.savedAt - a.savedAt ||
      a.player.name.localeCompare(b.player.name) ||
      (a.dateScope ?? "").localeCompare(b.dateScope ?? ""),
  );
  return { players, unavailable };
}
