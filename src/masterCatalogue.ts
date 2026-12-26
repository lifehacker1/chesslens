import {
  openMasterVersion,
  packBase,
  packCache,
  parsePointer,
  readBytes,
  save,
  type MasterCatalogue,
  type MasterRelease,
} from "./masterPack";
import { openPartitionedMasters } from "./masterPartitionReader";
import { partitionStorage } from "./masterPartitionStorage";
import { createMasterMetadataCache } from "./masterMetadataCache";

// One lazy Learn-module cache per browser document. All verified Expanded
// browsing sessions/editions share the same global weighted and entry caps.
// No score files, durable pin state or personal records are retained here.
const hotBrowsingMetadata = createMasterMetadataCache();

type PartitionSession = Awaited<ReturnType<typeof openPartitionedMasters>>;
export type PartitionRelease = PartitionSession & {
  pointer: unknown;
  cachedCatalogue: boolean;
  catalogue?: MasterCatalogue;
  savedVersion?: boolean;
};
export type CatalogueRelease =
  | { kind: "legacy"; release: MasterRelease }
  | { kind: "partitioned"; release: PartitionRelease };

// Both pointer schemas share the same versioned public cache and the same
// Starter/Expanded navigation. The currently published schema 1 pointer
// continues to work; schema 2 is activated only after staging acceptance.
export async function loadCatalogueRelease(
  signal: AbortSignal,
  catalogue: MasterCatalogue,
): Promise<CatalogueRelease> {
  const base = packBase(),
    cache = await packCache(base);
  const latest = new URL(
    catalogue === "pilot" ? "pilot.json" : "latest.json",
    base,
  );
  async function open(
    bytes: Uint8Array<ArrayBuffer>,
    offline: boolean,
  ): Promise<CatalogueRelease> {
    const value = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
    if (catalogue === "pilot" && value?.schemaVersion === 2) {
      const storage = partitionStorage(base, value.version, cache, offline);
      const release = await openPartitionedMasters(
        value,
        storage.read,
        signal,
        {
          sharedBrowsingMetadata: {
            cache: hotBrowsingMetadata,
            access: offline ? "offline" : "online",
          },
        },
      );
      signal.throwIfAborted();
      if (!offline && storage.allStored()) await save(cache, latest, bytes);
      return {
        kind: "partitioned",
        release: {
          ...release,
          pointer: value,
          catalogue,
          cachedCatalogue: offline,
        },
      };
    }
    const pointer = parsePointer(value);
    const result = await openMasterVersion(
      base,
      pointer,
      cache,
      signal,
      offline,
    );
    if (!offline && result.stored) await save(cache, latest, bytes);
    return { kind: "legacy", release: { ...result.release, catalogue } };
  }
  try {
    return await open(
      await readBytes(
        await fetch(latest, { signal, cache: "no-store" }),
        4096,
        signal,
      ),
      false,
    );
  } catch (error) {
    signal.throwIfAborted();
    const previous = await cache?.match(latest.href).catch(() => undefined);
    if (previous) return open(await readBytes(previous, 4096, signal), true);
    throw error;
  }
}
