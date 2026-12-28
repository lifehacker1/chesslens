// PERF-30: disposable Saved-only recovery fixture. No application callers,
// real database names, or production restore authority.
import { preflightSavedFileSelection } from "./backupSavedFilesPrototype";
import { decodeSavedWireFrame } from "./backupSavedWirePrototype";
import { prototypeLimits, type PrototypeCaps } from "./backupPartsPrototype";
import type { SavedGame } from "./reviewStorage";

const prefix = "chesslens-restore-fixture-";
const stores = ["incoming", "target", "meta"] as const;
const maxRecords = 1000;
const maxBytes = 32 * 1024 * 1024;
type Options = { limits?: Partial<PrototypeCaps>; signal?: AbortSignal };
type Counts = { added: number; identical: number; conflicts: number };
type Stage = {
  token: string;
  archiveId: string;
  count: number;
  state: "building" | "ready" | "committed";
};
export type RestorePreview = Counts & {
  token: string;
  targetRevision: string;
  archiveId: string;
};
export type RestoreReceipt = RestorePreview & {
  resultRevision: string;
  policy: "reject" | "keep-local";
};

function check(condition: unknown, reason: string): asserts condition {
  if (!condition) throw Error("Saved restore fixture: " + reason);
}
function fixture(db: IDBDatabase) {
  check(
    db.name.startsWith(prefix) &&
      db.version === 1 &&
      Array.from(db.objectStoreNames).sort().join(",") ===
        [...stores].sort().join(","),
    "not an isolated fixture database",
  );
}
function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => equal(v, b[i]))
    );
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const x = a as Record<string, unknown>,
    y = b as Record<string, unknown>;
  return (
    Object.keys(x).length === Object.keys(y).length &&
    Object.keys(x).every((k) => Object.hasOwn(y, k) && equal(x[k], y[k]))
  );
}
function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

// All asynchronous calls inside work must be requests in this one transaction;
// never wait for file reads, hashing, timers or network in the transaction.
function transaction<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  fixture(db);
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...stores], mode);
    let value: T,
      finished = false,
      failure: unknown;
    const abort = () => {
      failure = signal?.reason;
      try {
        tx.abort();
      } catch {}
    };
    signal?.addEventListener("abort", abort, { once: true });
    tx.oncomplete = () => {
      signal?.removeEventListener("abort", abort);
      if (finished) resolve(value);
      else
        reject(
          failure ?? Error("Saved restore fixture: transaction ended early"),
        );
    };
    tx.onabort = () => {
      signal?.removeEventListener("abort", abort);
      reject(
        failure ??
          tx.error ??
          new Error("Saved restore fixture: transaction aborted"),
      );
    };
    work(tx).then(
      (result) => {
        value = result;
        finished = true;
      },
      (error) => {
        // A cancelled transaction can reject its pending cursor/request later.
        // Preserve the original cancellation cause instead of masking it.
        failure = signal?.aborted ? signal.reason : error;
        try {
          tx.abort();
        } catch {
          reject(failure);
        }
      },
    );
  });
}
function walk(store: IDBObjectStore, visit: (row: SavedGame) => Promise<void>) {
  return new Promise<void>((resolve, reject) => {
    const r = store.openCursor();
    r.onerror = () => reject(r.error);
    r.onsuccess = () => {
      const cursor = r.result;
      if (!cursor) {
        resolve();
        return;
      }
      Promise.resolve()
        .then(() => visit(cursor.value))
        .then(() => cursor.continue(), reject)
        .catch(reject);
    };
  });
}
function caps(options: Options) {
  const c = prototypeLimits(options.limits);
  return {
    ...c,
    total: Math.min(c.total, maxBytes),
    section: Math.min(c.section, maxRecords),
  };
}
function stageToken(meta: IDBObjectStore) {
  return request(meta.get("stage")) as Promise<Stage | undefined>;
}
function disposition(
  existing: SavedGame | undefined,
  incoming: SavedGame,
): keyof Counts {
  return existing === undefined
    ? "added"
    : equal(existing, incoming)
      ? "identical"
      : "conflicts";
}
function counts(): Counts {
  return { added: 0, identical: 0, conflicts: 0 };
}
function sum(c: Counts) {
  return c.added + c.identical + c.conflicts;
}

export async function openSavedRestoreFixture(): Promise<IDBDatabase> {
  const name = prefix + crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore("incoming", { keyPath: "id" });
      db.createObjectStore("target", { keyPath: "id" });
      db.createObjectStore("meta").add(crypto.randomUUID(), "targetRevision");
    };
    r.onsuccess = () => {
      fixture(r.result);
      resolve(r.result);
    };
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(Error("Saved restore fixture: blocked"));
  });
}

/** Test-only cooperating target writer to reproduce concurrent edits. */
export async function putRestoreFixtureTarget(
  db: IDBDatabase,
  game: SavedGame,
) {
  await transaction(db, "readwrite", async (tx) => {
    await request(tx.objectStore("target").put(game));
    await request(
      tx.objectStore("meta").put(crypto.randomUUID(), "targetRevision"),
    );
  });
}

/** First preflight every actual File slice, then independently decode each
 * frame again against the captured manifest before writing a bounded staging
 * batch. Neither phase touches target rows. Failed jobs remain building. */
export async function stageSavedRestore(
  db: IDBDatabase,
  selected: readonly File[],
  options: Options = {},
) {
  fixture(db);
  const files = [...selected];
  const limits = caps(options);
  const proof = await preflightSavedFileSelection(files, {
    limits,
    signal: options.signal,
  });
  const token = crypto.randomUUID();
  const stage: Stage = {
    token,
    archiveId: proof.manifest.id,
    count: proof.recordsRead,
    state: "building",
  };
  await transaction(
    db,
    "readwrite",
    async (tx) => {
      const meta = tx.objectStore("meta");
      check(!(await stageToken(meta)), "stage already exists");
      check(
        (await request(tx.objectStore("incoming").count())) === 0,
        "unexpected staging rows",
      );
      await request(meta.add(stage, "stage"));
    },
    options.signal,
  );
  let ordinal = 0,
    lastKey: string | null = null,
    staged = 0,
    maxReadBytes = 0;
  for (const volume of proof.manifest.volumes) {
    const file = files.find((f) => f.name === volume.name)!;
    for (const descriptor of volume.frames) {
      options.signal?.throwIfAborted();
      const decoded = await decodeSavedWireFrame(
        file.slice(descriptor.offset, descriptor.offset + descriptor.bytes),
        descriptor,
        stage.archiveId,
        ++ordinal,
        lastKey,
        { frameBytes: limits.frame, signal: options.signal },
      );
      await transaction(
        db,
        "readwrite",
        async (tx) => {
          const current = await stageToken(tx.objectStore("meta"));
          check(equal(current, stage), "stage changed");
          const incoming = tx.objectStore("incoming");
          for (const game of decoded.games) await request(incoming.add(game));
        },
        options.signal,
      );
      staged += decoded.games.length;
      lastKey = decoded.lastKey;
      maxReadBytes = Math.max(maxReadBytes, descriptor.bytes);
    }
  }
  await transaction(
    db,
    "readwrite",
    async (tx) => {
      const meta = tx.objectStore("meta");
      check(equal(await stageToken(meta), stage), "stage changed");
      check(
        staged === stage.count &&
          (await request(tx.objectStore("incoming").count())) === stage.count,
        "staged record count",
      );
      await request(meta.put({ ...stage, state: "ready" }, "stage"));
    },
    options.signal,
  );
  return { token, records: staged, frames: ordinal, maxReadBytes };
}

/** Explicitly abandon only a failed/uncommitted fixture stage. Never clear
 * target or a committed receipt; successful stages are disposable evidence. */
export async function discardRestoreFixtureStage(
  db: IDBDatabase,
  token: string,
) {
  await transaction(db, "readwrite", async (tx) => {
    const meta = tx.objectStore("meta");
    const stage = await stageToken(meta);
    check(
      stage?.token === token && stage.state !== "committed",
      "stage cannot be discarded",
    );
    await request(tx.objectStore("incoming").clear());
    await request(meta.delete("stage"));
  });
}

/** Read one incoming row and at most one target row at a time. The target
 * revision is read in the same transaction as every disposition. */
export async function previewSavedRestore(
  db: IDBDatabase,
  signal?: AbortSignal,
): Promise<RestorePreview> {
  return transaction(
    db,
    "readonly",
    async (tx) => {
      const meta = tx.objectStore("meta"),
        target = tx.objectStore("target");
      const stage = await stageToken(meta);
      check(stage?.state === "ready", "stage is not ready");
      const targetRevision = await request(meta.get("targetRevision"));
      check(typeof targetRevision === "string", "missing target revision");
      const c = counts();
      await walk(tx.objectStore("incoming"), async (game) => {
        signal?.throwIfAborted();
        c[disposition(await request(target.get(game.id)), game)]++;
      });
      check(sum(c) === stage.count, "preview count");
      return {
        ...c,
        token: stage.token,
        targetRevision,
        archiveId: stage.archiveId,
      };
    },
    signal,
  );
}

/** Atomic additive import: each target put is actually add (never overwrite).
 * Recompute dispositions within the same transaction as commit, compare the
 * prior preview and target revision, and commit receipt/revision together.
 * Default conflicts reject the whole operation. Explicit keep-local leaves
 * conflicting (and identical) rows untouched. This is deliberately NOT v1's
 * conflict merge policy. File/staging/target writers outside this fixture
 * protocol and device crashes are not certified. */
export async function commitSavedRestore(
  db: IDBDatabase,
  preview: RestorePreview,
  policy: "reject" | "keep-local" = "reject",
  signal?: AbortSignal,
): Promise<RestoreReceipt> {
  check(
    policy === "reject" || policy === "keep-local",
    "invalid conflict policy",
  );
  // Snapshot the caller's preview so later mutation cannot change the decision.
  const approved = structuredClone(preview);
  return transaction(
    db,
    "readwrite",
    async (tx) => {
      const meta = tx.objectStore("meta"),
        target = tx.objectStore("target");
      const stage = await stageToken(meta);
      check(
        stage?.token === approved.token &&
          stage.archiveId === approved.archiveId,
        "different stage",
      );
      if (stage.state === "committed") {
        const receipt = (await request(meta.get("receipt"))) as
          RestoreReceipt | undefined;
        check(
          receipt &&
            receipt.policy === policy &&
            equal(
              {
                added: receipt.added,
                identical: receipt.identical,
                conflicts: receipt.conflicts,
                archiveId: receipt.archiveId,
                token: receipt.token,
                targetRevision: receipt.targetRevision,
              },
              approved,
            ),
          "different committed decision",
        );
        return receipt;
      }
      check(stage.state === "ready", "stage is not ready");
      check(
        (await request(meta.get("targetRevision"))) === approved.targetRevision,
        "stale target preview",
      );
      check(
        policy === "keep-local" || approved.conflicts === 0,
        "conflicts require an explicit keep-local decision",
      );
      const c = counts();
      await walk(tx.objectStore("incoming"), async (game) => {
        signal?.throwIfAborted();
        const kind = disposition(await request(target.get(game.id)), game);
        c[kind]++;
        if (kind === "conflicts" && policy !== "keep-local")
          throw Error("Saved restore fixture: conflict");
        if (kind === "added") await request(target.add(game));
        signal?.throwIfAborted();
      });
      check(
        sum(c) === stage.count &&
          c.added === approved.added &&
          c.identical === approved.identical &&
          c.conflicts === approved.conflicts,
        "preview changed",
      );
      const resultRevision = c.added
        ? crypto.randomUUID()
        : approved.targetRevision;
      const receipt: RestoreReceipt = { ...approved, policy, resultRevision };
      await request(meta.put(resultRevision, "targetRevision"));
      await request(meta.add(receipt, "receipt"));
      await request(meta.put({ ...stage, state: "committed" }, "stage"));
      return receipt;
    },
    signal,
  );
}
