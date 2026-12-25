// Version-bound storage for verified schema 2 files. The legacy schema 1
// pointer and pin format remain unchanged. A separate pointer is intentionally
// not published until the schema 2 app and download acceptance gates pass.
import {
  packBase,
  packCache,
  readBytes,
  save,
  verifyMasterByteHash,
} from "./masterPack";
import {
  openPartitionedMasters,
  type PartitionRef,
  type ReadPartition,
} from "./masterPartitionReader";

const HASH = /^[0-9a-f]{64}$/;
const PATH =
  /^(?:manifest\.json|directory\.json|scores-index\.json|events-index\.json|NOTICE\.txt|(?:metadata|players|event-index|members|events)\/[a-z0-9-]+\.json)$/i;
const POINTER_MAX = 4096;
const MAX_BYTES = 4 * 1024 * 1024;
type FetchFile = (url: URL, init: RequestInit) => Promise<Response>;

export function partitionStorage(
  base: URL,
  version: string,
  cache: Cache | undefined,
  offline: boolean,
  fetchFile: FetchFile = fetch,
) {
  if (!HASH.test(version)) throw Error("Invalid partition version");
  const root = new URL("versions/" + version + "/", base);
  let allStored = true;
  const read: ReadPartition = async (ref, signal) => {
    signal.throwIfAborted();
    if (
      !PATH.test(ref.path) ||
      !Number.isSafeInteger(ref.bytes) ||
      ref.bytes < 1 ||
      ref.bytes > MAX_BYTES ||
      !HASH.test(ref.sha256)
    )
      throw Error("Invalid partition storage reference");
    const url = new URL(ref.path, root);
    if (!url.href.startsWith(root.href)) throw Error("Invalid partition path");
    const cached = await cache?.match(url.href).catch(() => undefined);
    if (cached) {
      try {
        const bytes = await readBytes(cached, ref.bytes, signal);
        await verifyMasterByteHash(bytes, ref, signal);
        return bytes;
      } catch {
        signal.throwIfAborted();
        await cache?.delete(url.href).catch(() => {});
      }
    }
    if (offline) throw Error("Partition not available offline");
    const bytes = await readBytes(
      await fetchFile(url, { signal, cache: "no-store" }),
      ref.bytes,
      signal,
    );
    await verifyMasterByteHash(bytes, ref, signal);
    signal.throwIfAborted();
    if (!(await save(cache, url, bytes))) allStored = false;
    signal.throwIfAborted();
    return bytes;
  };
  return { read, allStored: () => allStored };
}

function pointerVersion(value: unknown): string {
  if (
    !value ||
    typeof value !== "object" ||
    !("schemaVersion" in value) ||
    value.schemaVersion !== 2 ||
    !("version" in value) ||
    typeof value.version !== "string" ||
    !HASH.test(value.version)
  )
    throw Error("Invalid schema 2 pointer");
  return value.version;
}

export async function loadPartitionedRelease(
  signal: AbortSignal,
  base = packBase(),
  cachePromise = packCache(base),
  fetchFile: FetchFile = fetch,
) {
  const cache = await cachePromise;
  const latest = new URL("partitioned.json", base);
  async function open(bytes: Uint8Array<ArrayBuffer>, offline: boolean) {
    const pointer: unknown = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
    const storage = partitionStorage(
      base,
      pointerVersion(pointer),
      cache,
      offline,
      fetchFile,
    );
    const release = await openPartitionedMasters(pointer, storage.read, signal);
    signal.throwIfAborted();
    if (!offline && storage.allStored()) await save(cache, latest, bytes);
    return { ...release, cachedCatalogue: offline, pointer };
  }
  try {
    const bytes = await readBytes(
      await fetchFile(latest, { signal, cache: "no-store" }),
      POINTER_MAX,
      signal,
    );
    return await open(bytes, false);
  } catch (error) {
    signal.throwIfAborted();
    const old = await cache?.match(latest.href).catch(() => undefined);
    if (old) return open(await readBytes(old, POINTER_MAX, signal), true);
    throw error;
  }
}
