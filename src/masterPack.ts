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
export interface MasterRelease {
  manifest: Manifest;
  index: MasterIndex;
  cachedCatalogue?: boolean;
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
async function readBytes(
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
export async function verifyBytes(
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
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  ) as unknown;
}
function decode(bytes: Uint8Array) {
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  ) as unknown;
}
// Distinct cache from app shell/version and all private game storage.
function packBase() {
  return new URL(
    import.meta.env.BASE_URL + "data/master-packs/",
    document.baseURI,
  );
}
async function packCache(base: URL) {
  try {
    return await caches.open("chesslens-public-master-packs-v1:" + base.href);
  } catch {
    return undefined;
  } // Browsing should still work when storage is unavailable.
}
async function save(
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
export async function loadMasterRelease(
  signal: AbortSignal,
): Promise<MasterRelease> {
  const base = packBase(),
    cache = await packCache(base),
    latest = new URL("latest.json", base);
  const open = async (bytes: Uint8Array<ArrayBuffer>, offline: boolean) => {
    const pointer = parsePointer(decode(bytes));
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
    // Commit the validated pointer last; incomplete downloads cannot replace it.
    if (!offline && manifest.stored && index.stored)
      await save(cache, latest, bytes);
    return {
      manifest: manifest.value,
      index: index.value,
      cachedCatalogue: offline,
    };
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
