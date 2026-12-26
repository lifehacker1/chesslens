// Only for verified immutable public catalogue metadata. No durable writes,
// no scores, and no proof that a file remains available in Cache Storage.
export const MASTER_METADATA_BUDGET = 8 * 1024 * 1024;
const MAX_ENTRIES = 64;

type Cached = { value: unknown; weight: number };
type Pending = {
  controller: AbortController;
  promise: Promise<unknown>;
  consumers: number;
};

function freezeMetadata<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freezeMetadata(child);
    Object.freeze(value);
  }
  return value;
}

export function createMasterMetadataCache(
  budget = MASTER_METADATA_BUDGET,
  maxEntries = MAX_ENTRIES,
) {
  const completed = new Map<string, Cached>();
  const pending = new Map<string, Pending>();
  let weight = 0;
  let hits = 0;
  let misses = 0;
  let shared = 0;
  let evictions = 0;

  function retain(key: string, value: unknown, bytes: number) {
    // Deliberately conservative trial accounting, not measured JS heap.
    // Approximate decoded text, objects, references and map overhead.
    const cost = bytes * 4 + 256;
    if (cost > budget || maxEntries < 1) return;
    completed.set(key, { value, weight: cost });
    weight += cost;
    while (weight > budget || completed.size > maxEntries) {
      const oldest = completed.keys().next().value!;
      weight -= completed.get(oldest)!.weight;
      completed.delete(oldest);
      evictions++;
    }
  }

  async function get<T>(
    key: string,
    bytes: number,
    signal: AbortSignal,
    load: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    signal.throwIfAborted();
    const cached = completed.get(key);
    if (cached) {
      hits++;
      completed.delete(key);
      completed.set(key, cached);
      return cached.value as T;
    }
    let operation = pending.get(key);
    if (!operation) {
      misses++;
      const controller = new AbortController();
      const created: Pending = {
        controller,
        consumers: 0,
        promise: Promise.resolve()
          .then(() => {
            controller.signal.throwIfAborted();
            return load(controller.signal);
          })
          .then((value) => {
            controller.signal.throwIfAborted();
            const immutable = freezeMetadata(value);
            if (pending.get(key) === created && created.consumers > 0)
              retain(key, immutable, bytes);
            return immutable;
          })
          .finally(() => {
            if (pending.get(key) === created) pending.delete(key);
          }),
      };
      pending.set(key, created);
      operation = created;
    } else {
      shared++;
    }
    const read = operation;
    read.consumers++;
    return new Promise<T>((resolve, reject) => {
      let finished = false;
      const finish = () => {
        if (finished) return false;
        finished = true;
        signal.removeEventListener("abort", abort);
        read.consumers--;
        if (read.consumers === 0 && pending.get(key) === read) {
          pending.delete(key);
          read.controller.abort();
        }
        return true;
      };
      const abort = () => {
        if (finish()) reject(signal.reason);
      };
      signal.addEventListener("abort", abort, { once: true });
      read.promise.then(
        (value) => {
          if (signal.aborted) abort();
          else if (finish()) resolve(value as T);
        },
        (error) => {
          if (finish()) reject(error);
        },
      );
      if (signal.aborted) abort();
    });
  }

  return {
    get,
    stats: () => ({
      entries: completed.size,
      estimatedBytes: weight,
      pending: pending.size,
      hits,
      misses,
      shared,
      evictions,
    }),
  };
}

export type MasterMetadataCache = ReturnType<typeof createMasterMetadataCache>;
