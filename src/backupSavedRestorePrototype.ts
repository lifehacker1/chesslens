// PERF-30: disposable Saved-only recovery fixture. No application callers,
// real database names, or production restore authority.
import { preflightSavedFileSelection } from "./backupSavedFilesPrototype";
import { decodeSavedWireFrame } from "./backupSavedWirePrototype";
import { prototypeLimits, type PrototypeCaps } from "./backupPartsPrototype";
import type { SavedGame } from "./reviewStorage";
import {
  equalRestoreValue,
  planLegacySavedMerge,
  planLegacyCacheMerge,
  planDepthPreservingCacheMerge,
  validateFixtureCache,
  type FixtureCache,
} from "./backupSavedMergePrototype";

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
      (db.version === 1 || db.version === 2) &&
      Array.from(db.objectStoreNames).sort().join(",") ===
        [...stores, ...(db.version === 2 ? ["cache"] : [])].sort().join(","),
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
    const tx = db.transaction(
      [...stores, ...(db.version === 2 ? ["cache"] : [])],
      mode,
    );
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

export async function openSavedRestoreFixture(
  legacyMerge = false,
): Promise<IDBDatabase> {
  const name = prefix + crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(name, legacyMerge ? 2 : 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore("incoming", { keyPath: "id" });
      db.createObjectStore("target", { keyPath: "id" });
      if (legacyMerge) db.createObjectStore("cache");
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
  check(db.version === 1, "additive fixture required");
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
  check(db.version === 1, "additive fixture required");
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

type LegacyCounts = Counts & {
  metadataChanges: number;
  nameChanges: number;
  membershipChanges: number;
  sourceChanges: number;
  downloadOnlyChanges: number;
  selectedPlyChanges: number;
  evaluationChanges: number;
  reviewChanges: number;
  localOptionsPreserved: number;
  cacheAdds: number;
  cacheUpdates: number;
  cacheEvaluationReplacements: number;
  cacheDepthRegressions: number;
  cacheDeeperRetained: number;
};
export type LegacyRestorePreview = LegacyCounts & {
  token: string;
  targetRevision: string;
  archiveId: string;
  retention: number;
  mergePolicy: LegacyMergePolicy;
};
type LegacyMergePolicy = "legacy-merge" | "depth-preserving";
type LegacyReceipt = LegacyRestorePreview & {
  policy: LegacyMergePolicy;
  resultRevision: string;
};
const cacheCapacity = 20;
const previewCacheBytes = 8 * 1024 * 1024;
function legacyFixture(db: IDBDatabase) {
  fixture(db);
  check(db.version === 2, "legacy merge fixture required");
}
export async function putRestoreFixtureCache(
  db: IDBDatabase,
  key: string,
  value: FixtureCache,
) {
  legacyFixture(db);
  validateFixtureCache(key, value);
  await transaction(db, "readwrite", async (tx) => {
    await request(tx.objectStore("cache").put(value, key));
    await request(
      tx.objectStore("meta").put(crypto.randomUUID(), "targetRevision"),
    );
  });
}

// Plan in canonical staging order. The actual v1 oracle receives the same
// ordered inputs. Only bounded touched cache entries are retained in preview;
// a capacity/retention eviction is explicitly unsupported, never silent.
async function legacyPlan(
  tx: IDBTransaction,
  stage: Stage,
  retention: number,
  mergePolicy: LegacyMergePolicy,
  apply: boolean,
  signal?: AbortSignal,
) {
  check(
    Number.isInteger(retention) && retention >= 0 && retention <= cacheCapacity,
    "invalid cache retention",
  );
  const target = tx.objectStore("target"),
    cache = tx.objectStore("cache");
  const c: LegacyCounts = {
    ...counts(),
    metadataChanges: 0,
    nameChanges: 0,
    membershipChanges: 0,
    sourceChanges: 0,
    downloadOnlyChanges: 0,
    selectedPlyChanges: 0,
    evaluationChanges: 0,
    reviewChanges: 0,
    localOptionsPreserved: 0,
    cacheAdds: 0,
    cacheUpdates: 0,
    cacheEvaluationReplacements: 0,
    cacheDepthRegressions: 0,
    cacheDeeperRetained: 0,
  };
  let cacheCount = await request(cache.count());
  check(cacheCount <= retention, "cache eviction unsupported");
  const touched = new Map<string, { value: FixtureCache; bytes: number }>();
  let bytes = 0;
  await walk(tx.objectStore("incoming"), async (incoming) => {
    signal?.throwIfAborted();
    const existing = (await request(target.get(incoming.id))) as
      SavedGame | undefined;
    c[disposition(existing, incoming)]++;
    const plan = planLegacySavedMerge(existing, incoming);
    if (existing) {
      const { session: oldReview, ...oldMeta } = existing,
        { session: newReview, ...newMeta } = plan.game;
      if (!equalRestoreValue(oldMeta, newMeta)) c.metadataChanges++;
      if (oldMeta.name !== newMeta.name) c.nameChanges++;
      if (!equalRestoreValue(oldMeta.collections, newMeta.collections))
        c.membershipChanges++;
      if (
        oldMeta.sourceUrl !== newMeta.sourceUrl ||
        oldMeta.playedAt !== newMeta.playedAt ||
        oldMeta.timeClass !== newMeta.timeClass
      )
        c.sourceChanges++;
      if (oldMeta.downloadOnly !== newMeta.downloadOnly)
        c.downloadOnlyChanges++;
      if (oldReview.ply !== newReview.ply) c.selectedPlyChanges++;
      if (!equalRestoreValue(oldReview.evaluations, newReview.evaluations))
        c.evaluationChanges++;
      if (!equalRestoreValue(oldReview, newReview)) c.reviewChanges++;
      if (plan.localOptions) c.localOptionsPreserved++;
    }
    if (apply) {
      if (!existing) await request(target.add(plan.game));
      else if (!equalRestoreValue(existing, plan.game))
        await request(target.put(plan.game));
    }
    if (plan.cacheKey) {
      const key = plan.cacheKey;
      const previous =
        touched.get(key)?.value ??
        ((await request(cache.get(key))) as FixtureCache | undefined);
      const merged =
        mergePolicy === "depth-preserving"
          ? planDepthPreservingCacheMerge(key, previous, incoming.session)
          : {
              ...planLegacyCacheMerge(key, previous, incoming.session),
              retainedDeeper: 0,
            };
      if (previous) c.cacheUpdates++;
      else {
        c.cacheAdds++;
        check(++cacheCount <= retention, "cache eviction unsupported");
      }
      c.cacheEvaluationReplacements += merged.replaced;
      c.cacheDepthRegressions += merged.shallower;
      c.cacheDeeperRetained += merged.retainedDeeper;
      const weight =
        new TextEncoder().encode(key).byteLength +
        new Blob([JSON.stringify(merged.cache)]).size;
      bytes += weight - (touched.get(key)?.bytes ?? 0);
      check(bytes <= previewCacheBytes, "cache byte budget exceeded");
      touched.set(key, { value: merged.cache, bytes: weight });
      if (apply) await request(cache.put(merged.cache, key));
    }
    signal?.throwIfAborted();
  });
  check(sum(c) === stage.count, "preview count");
  return c;
}

export async function previewLegacySavedRestore(
  db: IDBDatabase,
  retention = 20,
  mergePolicy: LegacyMergePolicy = "legacy-merge",
  signal?: AbortSignal,
): Promise<LegacyRestorePreview> {
  legacyFixture(db);
  check(
    mergePolicy === "legacy-merge" || mergePolicy === "depth-preserving",
    "invalid merge policy",
  );
  return transaction(
    db,
    "readonly",
    async (tx) => {
      const meta = tx.objectStore("meta"),
        stage = await stageToken(meta);
      check(stage?.state === "ready", "stage is not ready");
      const targetRevision = await request(meta.get("targetRevision"));
      check(typeof targetRevision === "string", "missing target revision");
      return {
        ...(await legacyPlan(tx, stage, retention, mergePolicy, false, signal)),
        token: stage.token,
        archiveId: stage.archiveId,
        targetRevision,
        retention,
        mergePolicy,
      };
    },
    signal,
  );
}

// Explicitly opt in to the reviewed legacy policy (including the displayed
// cache regressions). Atomic writes/receipt; no cache eviction support yet.
export async function commitLegacySavedRestore(
  db: IDBDatabase,
  preview: LegacyRestorePreview,
  policy: LegacyMergePolicy,
  signal?: AbortSignal,
): Promise<LegacyReceipt> {
  legacyFixture(db);
  check(
    (policy === "legacy-merge" || policy === "depth-preserving") &&
      policy === preview.mergePolicy,
    "explicit matching merge decision required",
  );
  const approved = structuredClone(preview);
  return transaction(
    db,
    "readwrite",
    async (tx) => {
      const meta = tx.objectStore("meta"),
        stage = await stageToken(meta);
      check(
        stage?.token === approved.token &&
          stage.archiveId === approved.archiveId,
        "different stage",
      );
      if (stage.state === "committed") {
        const receipt = (await request(meta.get("legacyReceipt"))) as
          LegacyReceipt | undefined;
        check(receipt, "missing legacy receipt");
        const {
          policy: recordedPolicy,
          resultRevision: _,
          ...recordedPreview
        } = receipt;
        check(
          recordedPolicy === policy && equal(recordedPreview, approved),
          "different committed decision",
        );
        return receipt;
      }
      check(stage.state === "ready", "stage is not ready");
      check(
        (await request(meta.get("targetRevision"))) === approved.targetRevision,
        "stale target preview",
      );
      const c = await legacyPlan(
        tx,
        stage,
        approved.retention,
        policy,
        true,
        signal,
      );
      check(
        equal(
          {
            ...c,
            token: stage.token,
            archiveId: stage.archiveId,
            targetRevision: approved.targetRevision,
            retention: approved.retention,
            mergePolicy: policy,
          },
          approved,
        ),
        "preview changed",
      );
      const resultRevision = crypto.randomUUID();
      const receipt: LegacyReceipt = { ...approved, policy, resultRevision };
      await request(meta.put(resultRevision, "targetRevision"));
      await request(meta.add(receipt, "legacyReceipt"));
      await request(meta.put({ ...stage, state: "committed" }, "stage"));
      return receipt;
    },
    signal,
  );
}
