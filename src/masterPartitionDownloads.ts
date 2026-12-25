// Schema 2 uses its own pin namespace, so legacy downloads are untouched.
import {
  packBase,
  packCache,
  playerPackLock,
  readBytes,
  save,
} from "./masterPack";
import {
  openPartitionedMasters,
  type PartitionRef,
} from "./masterPartitionReader";
import { partitionStorage } from "./masterPartitionStorage";

const HASH = /^[0-9a-f]{64}$/;
const SCOPE = /^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/;
const PIN_BYTES = 256 * 1024;
type Pointer = { schemaVersion: 2; version: string; manifest: PartitionRef };
type Session = Awaited<ReturnType<typeof openPartitionedMasters>>;
type Plan = Awaited<ReturnType<Session["planPlayerPack"]>>;
type Pin = {
  schemaVersion: 2;
  pointer: Pointer;
  playerId: string;
  dateScope?: string;
  gameCount: number;
  refs: PartitionRef[];
  savedAt: number;
};
type FetchFile = (url: URL, init: RequestInit) => Promise<Response>;
type Lock = <T>(signal: AbortSignal, task: () => Promise<T>) => Promise<T>;
function checkedPointer(value: unknown): Pointer {
  if (
    !value ||
    typeof value !== "object" ||
    !("schemaVersion" in value) ||
    value.schemaVersion !== 2 ||
    !("version" in value) ||
    typeof value.version !== "string" ||
    !HASH.test(value.version) ||
    !("manifest" in value)
  )
    throw Error("Invalid saved partition pointer");
  return value as Pointer; // Full descriptor validated in openPartitionedMasters.
}
function identity(version: string, playerId: string, dateScope?: string) {
  if (
    !HASH.test(version) ||
    !/^\d+$/.test(playerId) ||
    (dateScope !== undefined && !SCOPE.test(dateScope))
  )
    throw Error("Invalid partition download identity");
  return (
    version +
    "/player-" +
    playerId +
    (dateScope ? "-date-" + dateScope : "") +
    ".json"
  );
}
function samePlan(pin: Pin, plan: Plan) {
  return (
    pin.playerId === plan.playerId &&
    pin.dateScope === plan.dateScope &&
    pin.gameCount === plan.gameCount &&
    JSON.stringify(pin.refs) === JSON.stringify(plan.refs)
  );
}

export function partitionDownloads(
  base: URL,
  cache: Cache,
  lock: Lock,
  fetchFile: FetchFile = fetch,
) {
  const prefix = new URL("partition-pins/", base).href;
  const key = (pointer: Pointer, player: string, dateScope?: string) =>
    prefix + identity(pointer.version, player, dateScope);
  async function open(pointer: Pointer, offline: boolean, signal: AbortSignal) {
    const storage = partitionStorage(
      base,
      pointer.version,
      cache,
      offline,
      fetchFile,
    );
    const release = await openPartitionedMasters(pointer, storage.read, signal);
    return { release, storage };
  }
  async function parsePin(url: string, signal: AbortSignal) {
    const match =
      /^([0-9a-f]{64})\/player-(\d+)(?:-date-(\d{4}(?:-(?:0[1-9]|1[0-2]))?))?\.json$/.exec(
        url.slice(prefix.length),
      );
    const response = await cache.match(url);
    if (!match || !url.startsWith(prefix) || !response)
      throw Error("Missing partition download");
    const value = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        await readBytes(response, PIN_BYTES, signal),
      ),
    );
    const pointer = checkedPointer(value?.pointer);
    if (
      value.schemaVersion !== 2 ||
      pointer.version !== match[1] ||
      value.playerId !== match[2] ||
      value.dateScope !== match[3] ||
      !Number.isSafeInteger(value.savedAt) ||
      value.savedAt <= 0 ||
      !Array.isArray(value.refs)
    )
      throw Error("Invalid partition download");
    const { release } = await open(pointer, true, signal);
    const plan = await release.planPlayerPack(
      value.playerId,
      signal,
      value.dateScope,
    );
    if (!samePlan(value, plan))
      throw Error("Saved partition dependencies changed");
    return { pin: value as Pin, release, plan };
  }
  async function download(
    pointerValue: unknown,
    playerId: string,
    signal: AbortSignal,
    dateScope?: string,
    progress?: (done: number, total: number) => void,
  ) {
    const pointer = checkedPointer(pointerValue);
    return lock(signal, async () => {
      const url = key(pointer, playerId, dateScope);
      const online = await open(pointer, false, signal);
      const plan = await online.release.verifyPlayerPack(
        playerId,
        signal,
        dateScope,
        progress,
      );
      if (!online.storage.allStored()) throw Error("Not enough local storage");
      const offline = await open(pointer, true, signal);
      const rechecked = await offline.release.verifyPlayerPack(
        playerId,
        signal,
        dateScope,
      );
      const pin: Pin = {
        schemaVersion: 2,
        pointer,
        playerId,
        ...(dateScope ? { dateScope } : {}),
        gameCount: plan.gameCount,
        refs: plan.refs,
        savedAt: Date.now(),
      };
      if (!samePlan(pin, rechecked)) throw Error("Partition download changed");
      signal.throwIfAborted();
      const bytes = new TextEncoder().encode(JSON.stringify(pin));
      if (bytes.length > PIN_BYTES || !(await save(cache, new URL(url), bytes)))
        throw Error("Could not save partition download");
    });
  }
  async function status(
    pointerValue: unknown,
    playerId: string,
    signal: AbortSignal,
    dateScope?: string,
  ) {
    const pointer = checkedPointer(pointerValue);
    return lock(signal, async () => {
      const url = key(pointer, playerId, dateScope);
      if (!(await cache.match(url))) return "not-downloaded" as const;
      try {
        const { pin, release } = await parsePin(url, signal);
        const plan = await release.verifyPlayerPack(
          playerId,
          signal,
          dateScope,
        );
        if (
          !samePlan(pin, plan) ||
          JSON.stringify(pin.pointer) !== JSON.stringify(pointer)
        )
          throw Error("Partition download changed");
        return "ready" as const;
      } catch {
        signal.throwIfAborted();
        return "incomplete" as const;
      }
    });
  }
  async function remove(
    pointerValue: unknown,
    playerId: string,
    signal: AbortSignal,
    dateScope?: string,
  ) {
    const pointer = checkedPointer(pointerValue);
    return lock(signal, async () => {
      const url = key(pointer, playerId, dateScope);
      const candidates = new Map<string, PartitionRef>();
      let safe = true;
      try {
        const target = await parsePin(url, signal);
        for (const ref of target.plan.refs)
          if (target.plan.scoreFiles.includes(ref.path))
            candidates.set(ref.path, ref);
      } catch {
        signal.throwIfAborted();
        safe = false;
      }
      for (const request of await cache.keys()) {
        if (
          !request.url.startsWith(prefix + pointer.version + "/") ||
          request.url === url
        )
          continue;
        try {
          const other = await parsePin(request.url, signal);
          for (const ref of other.plan.refs) candidates.delete(ref.path);
        } catch {
          signal.throwIfAborted();
          safe = false;
        }
      }
      signal.throwIfAborted();
      await cache.delete(url);
      if (!safe) return { freedBytes: 0, retained: true };
      let freedBytes = 0;
      const root = new URL("versions/" + pointer.version + "/", base);
      for (const ref of candidates.values()) {
        if (await cache.delete(new URL(ref.path, root).href))
          freedBytes += ref.bytes;
      }
      return { freedBytes, retained: false };
    });
  }
  async function list(signal: AbortSignal) {
    const players = [];
    let unavailable = 0;
    for (const request of await cache.keys()) {
      signal.throwIfAborted();
      if (!request.url.startsWith(prefix)) continue;
      try {
        const { pin, release } = await parsePin(request.url, signal);
        const player = release.directory.players.find(
          (p) => p.id === pin.playerId,
        )!;
        players.push({
          pointer: pin.pointer,
          release,
          player,
          dateScope: pin.dateScope,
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
        b.savedAt - a.savedAt || a.player.name.localeCompare(b.player.name),
    );
    return { players, unavailable };
  }
  return { download, status, remove, list };
}
export async function openPartitionDownloads() {
  const base = packBase(),
    cache = await packCache(base);
  if (!cache) throw Error("Local storage unavailable");
  return partitionDownloads(base, cache, (signal, task) =>
    playerPackLock(base, signal, task),
  );
}
