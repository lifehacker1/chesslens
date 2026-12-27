/**
 * Isolated v2 experiment. No production app entry point imports this file.
 * Only synthetic browser fixtures call explicitUpgradeForIndexPrototype().
 * Do not activate it on real users until rollout/rollback and parity gates.
 */
import { libraryRows } from "./gameLibrary";
import { readPlaySessionSnapshot } from "./playStorage";
import {
  reviewPositionCount,
  validateSession,
  type SavedGame,
} from "./reviewStorage";
import type { ShadowRow } from "./libraryShadow";
import { changedKeys } from "./libraryRevisionJournal";

const DB_NAME = "chesslens-reviews";
const GAMES = "games";
const SESSIONS = "sessions";
const REVISION = "library-revision-v1";
const STATE = "library-index-state";
const ROWS = "library-index-metadata";
const LOCATORS = "library-index-locators";
const INDEX = "sourcePlayed";
const RECENT_INDEX = "sourceRecent";
const OLDEST_INDEX = "sourceOldest";
const CHECKPOINT = "checkpoint";
const PAGE = 30;
// Keep integer tie ranks stable between inserts, with room before the first key.
const RANK_STEP = 2 ** 20;
const RANK_START = 2 ** 40;
type Source = ShadowRow["source"];
type SortKey = ShadowRow["sortKey"];
type RecentKey = [Source, number, number, number];
type QueryKey = SortKey | RecentKey;
type DisplayFields = {
  white: string;
  black: string;
  dateLocal: boolean;
  dateText: string | null;
};
type IndexRow = ShadowRow & {
  display: DisplayFields;
  recentKey: RecentKey;
  oldestKey: RecentKey;
  chessLensId: string;
  savedName: string;
  // Optional for earlier experimental projections; collection totals require it.
  pgnBytes?: number;
};
type Fence = { generation: string; token: string };
export type IndexCheckpoint = Fence & {
  schema: 4;
  phase: "building" | "complete";
  after: string | null;
  scanned: number;
  accepted: number;
  step: number;
};
export type IndexCursor = Fence & { key: SortKey };
type Locator = { keyHash: string; key: string };

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(tx.error ?? new Error("Index transaction aborted."));
  });
}
async function transaction<T>(
  db: IDBDatabase,
  stores: string[],
  mode: IDBTransactionMode,
  operation: (tx: IDBTransaction) => Promise<T>,
): Promise<T> {
  const tx = db.transaction(stores, mode);
  const finished = done(tx);
  // Handle early transaction failure while the request stack unwinds.
  void finished.catch(() => {});
  try {
    const value = await operation(tx);
    await finished;
    return value;
  } catch (error) {
    try {
      tx.abort();
    } catch {
      /* already completed or aborted */
    }
    await finished.catch(() => {});
    throw error;
  }
}
function originalLayout(tx: IDBTransaction) {
  const games = tx.objectStore(GAMES),
    sessions = tx.objectStore(SESSIONS);
  return (
    games.keyPath === "id" &&
    !games.autoIncrement &&
    sessions.keyPath === null &&
    !sessions.autoIncrement
  );
}
function validateLayout(db: IDBDatabase) {
  if (db.version !== 2) throw new Error("Expected test-only additive v2.");
  const tx = db.transaction(
    [GAMES, SESSIONS, STATE, ROWS, LOCATORS],
    "readonly",
  );
  const state = tx.objectStore(STATE),
    rows = tx.objectStore(ROWS),
    locators = tx.objectStore(LOCATORS);
  const index = rows.index(INDEX);
  const recentIndex = rows.index(RECENT_INDEX);
  const oldestIndex = rows.index(OLDEST_INDEX);
  if (
    !originalLayout(tx) ||
    state.keyPath !== null ||
    state.autoIncrement ||
    rows.keyPath !== "keyHash" ||
    rows.autoIncrement ||
    locators.keyPath !== "keyHash" ||
    locators.autoIncrement ||
    index.keyPath !== "sortKey" ||
    !index.unique ||
    index.multiEntry ||
    recentIndex.keyPath !== "recentKey" ||
    !recentIndex.unique ||
    recentIndex.multiEntry ||
    oldestIndex.keyPath !== "oldestKey" ||
    !oldestIndex.unique ||
    oldestIndex.multiEntry
  )
    throw new Error("Incompatible prototype schema.");
}

/** Explicit fixture-only upgrade. Never creates a database from scratch. */
export function explicitUpgradeForIndexPrototype(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let abandoned = false,
      failure: unknown;
    const r = indexedDB.open(DB_NAME, 2);
    r.onupgradeneeded = (event) => {
      const tx = r.transaction!;
      try {
        if (abandoned || event.oldVersion !== 1 || !originalLayout(tx))
          throw new Error(
            "Expected original v1 schema before prototype upgrade.",
          );
        // No record reads, writes or full-library scan inside versionchange.
        r.result.createObjectStore(STATE);
        const rows = r.result.createObjectStore(ROWS, { keyPath: "keyHash" });
        rows.createIndex(INDEX, "sortKey", { unique: true });
        // Synthetic-only v2 layout revision. Old fixture v2 is rejected,
        // not silently reused with missing ordering indexes.
        rows.createIndex(RECENT_INDEX, "recentKey", { unique: true });
        rows.createIndex(OLDEST_INDEX, "oldestKey", { unique: true });
        r.result.createObjectStore(LOCATORS, { keyPath: "keyHash" });
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    r.onblocked = () => {
      abandoned = true;
      reject(new Error("Close old clients before index upgrade."));
    };
    r.onerror = () => reject(failure ?? r.error);
    r.onsuccess = () => {
      const db = r.result;
      if (abandoned) {
        db.close();
        return;
      }
      try {
        validateLayout(db);
      } catch (error) {
        db.close();
        reject(error);
        return;
      }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

function tokenOf(value: unknown): string | null {
  const v = value as { kind?: unknown; token?: unknown } | undefined;
  return v?.kind === REVISION &&
    typeof v.token === "string" &&
    /^[0-9a-f]{32}$/.test(v.token)
    ? v.token
    : null;
}
function checkpointOf(value: unknown): IndexCheckpoint | null {
  const s = value as IndexCheckpoint | undefined;
  return s?.schema === 4 &&
    typeof s.generation === "string" &&
    typeof s.token === "string" &&
    /^[0-9a-f]{32}$/.test(s.token) &&
    (s.phase === "building" || s.phase === "complete") &&
    (s.after === null || typeof s.after === "string") &&
    [s.scanned, s.accepted, s.step].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) &&
    s.accepted <= s.scanned
    ? s
    : null;
}
async function snapshotFence(tx: IDBTransaction) {
  const [state, revision] = await Promise.all([
    request(tx.objectStore(STATE).get(CHECKPOINT)),
    request(tx.objectStore(SESSIONS).get(REVISION)),
  ]);
  return { checkpoint: checkpointOf(state), revision };
}
async function fence(tx: IDBTransaction) {
  const { checkpoint, revision } = await snapshotFence(tx);
  return checkpoint && tokenOf(revision) === checkpoint.token
    ? checkpoint
    : null;
}
function same(a: IndexCheckpoint | null, b: IndexCheckpoint) {
  return (
    !!a &&
    a.generation === b.generation &&
    a.token === b.token &&
    a.phase === b.phase &&
    a.after === b.after &&
    a.step === b.step &&
    a.scanned === b.scanned &&
    a.accepted === b.accepted
  );
}
function sameFence(a: Fence, b: Fence) {
  return a.generation === b.generation && a.token === b.token;
}
function freshToken() {
  return [...crypto.getRandomValues(new Uint8Array(16))]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
async function hash(s: string) {
  return [
    ...new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
  ]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
function checkedGame(
  raw: SavedGame | undefined,
  key: string,
): SavedGame | null {
  const session = validateSession(raw?.session);
  if (!raw || !session || typeof raw.name !== "string") return null;
  if (raw.id !== key) throw new Error("Legacy game identity mismatch.");
  return { ...raw, session };
}
async function project(
  game: SavedGame,
  ordinal: number,
): Promise<{ row: IndexRow; locator: Locator }> {
  const row = libraryRows([game], [])[0];
  const updatedAt = game.session.updatedAt,
    source = row.source as Source;
  const recent = updatedAt || row.date;
  const [keyHash, recordHash] = await Promise.all([
    hash(game.id),
    hash(JSON.stringify(game)),
  ]);
  return {
    row: {
      keyHash,
      recordHash,
      source,
      ordinal,
      title: row.title,
      players: row.players,
      opening: row.h.ECO || "",
      event: row.h.Event || "",
      result: row.result,
      type: row.type,
      status: row.status,
      control: row.control,
      date: row.date,
      updatedAt,
      collections: [...(game.collections || [])],
      analysisCount: Object.keys(game.session.evaluations).length,
      positionCount: reviewPositionCount(game.session.pgn),
      sortKey: [source, -row.date, -recent, -updatedAt, ordinal],
      recentKey: [source, -recent, -updatedAt, ordinal],
      oldestKey: [source, recent, -updatedAt, ordinal],
      display: {
        white: row.h.White || "White",
        black: row.h.Black || "Black",
        dateLocal: !!game.playedAt,
        dateText: game.playedAt ? null : (row.dateLabel ?? null),
      },
      chessLensId: row.h.ChessLensId || "",
      savedName: game.name,
      pgnBytes: new TextEncoder().encode(game.session.pgn).byteLength,
    },
    // The full legacy key is separate from the list projection. It may be
    // a canonical PGN string; only selected-game lookup reads this record.
    locator: { keyHash, key: game.id },
  };
}

/** Start/restart only derived state. Revision initialization is safe at v2:
 * historical explicit-v1 clients can no longer write after versionchange. */
export async function beginIndexPrototype(
  db: IDBDatabase,
): Promise<IndexCheckpoint> {
  validateLayout(db);
  return transaction(
    db,
    [STATE, ROWS, LOCATORS, SESSIONS],
    "readwrite",
    async (tx) => {
      const sessions = tx.objectStore(SESSIONS);
      const value = await request(sessions.get(REVISION));
      let token = tokenOf(value);
      if (!token) {
        if (value !== undefined)
          throw new Error("Invalid saved-library revision.");
        token = freshToken();
      }
      // Starting a fresh generation no longer needs earlier mutation keys.
      sessions.put({ kind: REVISION, token }, REVISION);
      const state: IndexCheckpoint = {
        schema: 4,
        generation: crypto.randomUUID(),
        token,
        phase: "building",
        after: null,
        scanned: 0,
        accepted: 0,
        step: 0,
      };
      tx.objectStore(ROWS).clear();
      tx.objectStore(LOCATORS).clear();
      tx.objectStore(STATE).put(state, CHECKPOINT);
      return state;
    },
  );
}
export async function currentIndexCheckpoint(db: IDBDatabase) {
  return transaction(db, [STATE, SESSIONS], "readonly", fence);
}

type Raw = { key: string; value: SavedGame };
/** Read one bounded snapshot, then hash/validate outside the transaction.
 * Commit only if the exact source revision AND checkpoint still match. */
export async function stepIndexPrototype(
  db: IDBDatabase,
  expected: IndexCheckpoint,
  limit = PAGE,
) {
  if (!Number.isInteger(limit) || limit < 1 || limit > PAGE)
    throw new Error("Prototype batch must contain 1–30 records.");
  if (expected.phase !== "building")
    return { applied: false, checkpoint: await currentIndexCheckpoint(db) };
  const batch = await transaction(
    db,
    [STATE, SESSIONS, GAMES],
    "readonly",
    async (tx) => {
      if (!same(await fence(tx), expected)) return null;
      return new Promise<{ raw: Raw[]; exhausted: boolean }>(
        (resolve, reject) => {
          const raw: Raw[] = [];
          const r = tx
            .objectStore(GAMES)
            .openCursor(
              expected.after === null
                ? undefined
                : IDBKeyRange.lowerBound(expected.after, true),
            );
          r.onerror = () => reject(r.error);
          r.onsuccess = () => {
            const c = r.result;
            if (!c) {
              resolve({ raw, exhausted: true });
              return;
            }
            if (typeof c.primaryKey !== "string") {
              reject(new Error("Unsupported legacy game key."));
              return;
            }
            raw.push({ key: c.primaryKey, value: c.value });
            if (raw.length === limit) resolve({ raw, exhausted: false });
            else c.continue();
          };
        },
      );
    },
  );
  if (!batch)
    return { applied: false, checkpoint: await currentIndexCheckpoint(db) };
  const records = await Promise.all(
    batch.raw.map(async ({ key, value }, offset) => {
      const game = checkedGame(value, key);
      const ordinal = RANK_START + (expected.scanned + offset) * RANK_STEP;
      if (!Number.isSafeInteger(ordinal))
        throw new Error("Prototype rank space exhausted.");
      return game ? project(game, ordinal) : null;
    }),
  );
  const accepted = records.filter(
    (r): r is NonNullable<typeof r> => r !== null,
  );
  const next: IndexCheckpoint = {
    ...expected,
    step: expected.step + 1,
    after: batch.raw.at(-1)?.key ?? expected.after,
    scanned: expected.scanned + batch.raw.length,
    accepted: expected.accepted + accepted.length,
    phase: batch.exhausted ? "complete" : "building",
  };
  const applied = await transaction(
    db,
    [STATE, SESSIONS, ROWS, LOCATORS],
    "readwrite",
    async (tx) => {
      if (!same(await fence(tx), expected)) return false;
      // add, not put: a duplicate hash/key or conflicting sort identity aborts
      // the entire batch, so collisions cannot overwrite another locator.
      for (const { row, locator } of accepted) {
        tx.objectStore(ROWS).add(row);
        tx.objectStore(LOCATORS).add(locator);
      }
      tx.objectStore(STATE).put(next, CHECKPOINT);
      return true;
    },
  );
  return {
    applied,
    checkpoint: applied ? next : await currentIndexCheckpoint(db),
  };
}

/** Validate the exact compact rank/locator identity before trusting a neighbor
 * or rewriting an existing record. No original PGN value is needed for a
 * neighbor and a malformed or unindexed neighbor fails closed. */
function validRankedRow(
  row: IndexRow | undefined,
  locator: Locator | undefined,
  key: string,
  keyHash: string,
): row is IndexRow {
  if (
    !row ||
    !locator ||
    row.keyHash !== keyHash ||
    locator.keyHash !== keyHash ||
    locator.key !== key ||
    !Number.isSafeInteger(row.ordinal) ||
    row.ordinal <= 0 ||
    !/^[0-9a-f]{64}$/.test(row.recordHash) ||
    !Number.isFinite(row.updatedAt) ||
    !Number.isFinite(row.date) ||
    !["ChessLens", "Chess.com", "PGN import"].includes(row.source) ||
    !joinRowShape(row)
  )
    return false;
  const recent = row.updatedAt || row.date;
  const matches = (actual: unknown, expected: (string | number)[]) =>
    Array.isArray(actual) &&
    actual.length === expected.length &&
    expected.every((value, i) => actual[i] === value);
  return (
    matches(row.sortKey, [
      row.source,
      -row.date,
      -recent,
      -row.updatedAt,
      row.ordinal,
    ]) &&
    matches(row.recentKey, [
      row.source,
      -recent,
      -row.updatedAt,
      row.ordinal,
    ]) &&
    matches(row.oldestKey, [row.source, recent, -row.updatedAt, row.ordinal])
  );
}
type RankGap = { keys: string[]; left: string | null; right: string | null };
/** Seek only primary keys, never cursor.value. Group adjacent journal inserts
 * by their surviving legacy neighbors so each gap is scanned once. */
function nearestRankedKey(
  store: IDBObjectStore,
  key: string,
  dir: "next" | "prev",
  inserted: Set<string>,
) {
  return new Promise<string | null | undefined>((resolve, reject) => {
    const r = store.openKeyCursor(
      dir === "next"
        ? IDBKeyRange.lowerBound(key, true)
        : IDBKeyRange.upperBound(key, true),
      dir,
    );
    r.onerror = () => reject(r.error);
    r.onsuccess = () => {
      const c = r.result;
      if (!c) return resolve(null);
      if (typeof c.primaryKey !== "string") return resolve(undefined);
      if (inserted.has(c.primaryKey)) c.continue();
      else resolve(c.primaryKey);
    };
  });
}
function ranksForGap(
  gap: RankGap,
  known: Map<string, number>,
): number[] | null {
  const n = gap.keys.length;
  const left = gap.left === null ? undefined : known.get(gap.left);
  const right = gap.right === null ? undefined : known.get(gap.right);
  if (
    (gap.left !== null && left === undefined) ||
    (gap.right !== null && right === undefined)
  )
    return null;
  if (left === undefined && right === undefined)
    return gap.keys.map((_, i) => RANK_START + i * RANK_STEP);
  const span = (n + 1) * RANK_STEP;
  const lo = left ?? Math.max(0, right! - span),
    hi = right ?? Math.min(Number.MAX_SAFE_INTEGER, left! + span);
  const spacing = Math.floor((hi - lo) / (n + 1));
  if (spacing < 1) return null;
  const ranks = gap.keys.map((_, i) => lo + (i + 1) * spacing);
  return ranks.every((r) => Number.isSafeInteger(r) && r > lo && r < hi)
    ? ranks
    : null;
}

/** Test-only incremental repair of existing keys and bounded journal inserts.
 * Rank spacing began in fixture format 3; format 4 adds compact display fields. No IndexedDB upgrade.
 * Source/metadata/locator counts and exact revision+checkpoint must still
 * match; ambiguous invalid records, gaps, corruption or unknown writer
 * history require rebuilding derived state. No original writes. */
export async function repairIndexPrototype(db: IDBDatabase) {
  validateLayout(db);
  const stale = {
    applied: false,
    reason: "rebuild-required" as const,
    readRecords: 0,
  };
  const seed = await transaction(
    db,
    [STATE, SESSIONS],
    "readonly",
    snapshotFence,
  );
  const previous = seed.checkpoint;
  const revision = tokenOf(seed.revision);
  if (!previous || previous.phase !== "complete" || !revision) return stale;
  const keys = changedKeys(previous.token, seed.revision);
  if (!keys) return stale;
  if (!keys.length)
    return {
      applied: false,
      reason: "already-current" as const,
      readRecords: 0,
    };
  const hashes = await Promise.all(keys.map(hash));
  if (new Set(hashes).size !== hashes.length) return stale;
  const sameSource = async (tx: IDBTransaction) => {
    const current = await snapshotFence(tx);
    return (
      same(current.checkpoint, previous) &&
      tokenOf(current.revision) === revision &&
      JSON.stringify(changedKeys(previous.token, current.revision)) ===
        JSON.stringify(keys)
    );
  };
  const readCounts = (tx: IDBTransaction) =>
    Promise.all(
      [GAMES, ROWS, LOCATORS].map((s) => request(tx.objectStore(s).count())),
    );
  const countsMatch = (counts: number[], original: number) =>
    counts[0] === original &&
    counts[1] === previous.accepted &&
    counts[2] === previous.accepted;
  const snapshot = await transaction(
    db,
    [STATE, SESSIONS, GAMES, ROWS, LOCATORS],
    "readonly",
    async (tx) => {
      if (!(await sameSource(tx))) return null;
      const counts = await readCounts(tx);
      if (counts[1] !== previous.accepted || counts[2] !== previous.accepted)
        return null;
      const snapshots = await Promise.all(
        keys.map(async (key, i) => {
          const keyHash = hashes[i];
          const [raw, row, locator] = await Promise.all([
            request(tx.objectStore(GAMES).get(key)) as Promise<
              SavedGame | undefined
            >,
            request(tx.objectStore(ROWS).get(keyHash)) as Promise<
              IndexRow | undefined
            >,
            request(tx.objectStore(LOCATORS).get(keyHash)) as Promise<
              Locator | undefined
            >,
          ]);
          return { key, keyHash, raw, row, locator };
        }),
      );
      return { snapshots, counts };
    },
  );
  if (!snapshot) return stale;
  const { snapshots, counts } = snapshot,
    failure = { ...stale, readRecords: snapshots.length };
  const changes: {
    keyHash: string;
    row: IndexRow | null;
    locator?: Locator;
  }[] = [];
  const inserts: { key: string; keyHash: string; game: SavedGame }[] = [];
  let deleted = 0;
  for (const { key, keyHash, raw, row, locator } of snapshots) {
    if (!row && !locator && raw !== undefined) {
      const game = checkedGame(raw, key);
      if (!game) return failure;
      inserts.push({ key, keyHash, game });
      continue;
    }
    // An absent key with no original is ambiguous (insert+delete or formerly
    // corrupt row); never infer a deletion without an exact prior locator.
    if (!validRankedRow(row, locator, key, keyHash)) return failure;
    if (raw === undefined) {
      changes.push({ keyHash, row: null });
      deleted++;
    } else {
      const game = checkedGame(raw, key);
      if (!game) return failure;
      const next = await project(game, row.ordinal);
      if (next.row.keyHash !== keyHash || next.locator.key !== key)
        return failure;
      changes.push({ keyHash, row: next.row });
    }
  }
  const newCount = previous.scanned + inserts.length - deleted;
  if (
    deleted > previous.accepted ||
    !Number.isSafeInteger(newCount) ||
    !countsMatch(counts, newCount)
  )
    return failure;
  if (inserts.length) {
    inserts.sort((a, b) => indexedDB.cmp(a.key, b.key));
    const newKeys = new Set(inserts.map((x) => x.key));
    const gaps = await transaction(
      db,
      [STATE, SESSIONS, GAMES],
      "readonly",
      async (tx) => {
        if (!(await sameSource(tx))) return null;
        const store = tx.objectStore(GAMES),
          groups: RankGap[] = [];
        for (let i = 0; i < inserts.length;) {
          const first = inserts[i].key;
          const [left, right] = await Promise.all([
            nearestRankedKey(store, first, "prev", newKeys),
            nearestRankedKey(store, first, "next", newKeys),
          ]);
          if (left === undefined || right === undefined) return null;
          let j = i + 1;
          while (
            j < inserts.length &&
            (right === null || indexedDB.cmp(inserts[j].key, right) < 0)
          )
            j++;
          groups.push({
            keys: inserts.slice(i, j).map((x) => x.key),
            left,
            right,
          });
          i = j;
        }
        return groups;
      },
    );
    if (!gaps) return failure;
    const neighbors = [
      ...new Set(
        gaps
          .flatMap((g) => [g.left, g.right])
          .filter((k): k is string => k !== null),
      ),
    ];
    const neighborHashes = await Promise.all(neighbors.map(hash));
    if (new Set(neighborHashes).size !== neighborHashes.length) return failure;
    const known = new Map<string, number>();
    for (let i = 0; i < neighbors.length; i += PAGE) {
      const points = await transaction(
        db,
        [STATE, SESSIONS, ROWS, LOCATORS],
        "readonly",
        async (tx) => {
          if (!(await sameSource(tx))) return null;
          return Promise.all(
            neighborHashes.slice(i, i + PAGE).map(async (keyHash) => {
              const [row, locator] = await Promise.all([
                request(tx.objectStore(ROWS).get(keyHash)) as Promise<
                  IndexRow | undefined
                >,
                request(tx.objectStore(LOCATORS).get(keyHash)) as Promise<
                  Locator | undefined
                >,
              ]);
              return { keyHash, row, locator };
            }),
          );
        },
      );
      if (!points) return failure;
      for (let j = 0; j < points.length; j++) {
        const { row, locator, keyHash } = points[j],
          key = neighbors[i + j];
        if (!validRankedRow(row, locator, key, keyHash)) return failure;
        known.set(key, row.ordinal);
      }
    }
    const orderedNeighbors = [...known].sort((a, b) =>
      indexedDB.cmp(a[0], b[0]),
    );
    if (
      orderedNeighbors.some(
        (pair, i) => i > 0 && pair[1] <= orderedNeighbors[i - 1][1],
      )
    )
      return failure;
    const byKey = new Map(inserts.map((x) => [x.key, x]));
    for (const gap of gaps) {
      if (
        gap.left === null &&
        gap.right === null &&
        previous.accepted !== deleted
      )
        return failure;
      const ranks = ranksForGap(gap, known);
      if (!ranks) return failure;
      for (let i = 0; i < gap.keys.length; i++) {
        const insert = byKey.get(gap.keys[i])!;
        const next = await project(insert.game, ranks[i]);
        if (
          next.row.keyHash !== insert.keyHash ||
          next.locator.key !== insert.key
        )
          return failure;
        changes.push({
          keyHash: insert.keyHash,
          row: next.row,
          locator: next.locator,
        });
      }
    }
  }
  const next: IndexCheckpoint = {
    ...previous,
    token: revision,
    generation: crypto.randomUUID(),
    accepted: previous.accepted + inserts.length - deleted,
    scanned: newCount,
    step: previous.step + 1,
  };
  const applied = await transaction(
    db,
    [STATE, SESSIONS, GAMES, ROWS, LOCATORS],
    "readwrite",
    async (tx) => {
      if (
        !(await sameSource(tx)) ||
        !countsMatch(await readCounts(tx), newCount)
      )
        return false;
      for (const change of changes) {
        if (change.row && change.locator) {
          // Add only: an unexpected compact collision aborts the transaction.
          tx.objectStore(ROWS).add(change.row);
          tx.objectStore(LOCATORS).add(change.locator);
        } else if (change.row) tx.objectStore(ROWS).put(change.row);
        else {
          tx.objectStore(ROWS).delete(change.keyHash);
          tx.objectStore(LOCATORS).delete(change.keyHash);
        }
      }
      tx.objectStore(STATE).put(next, CHECKPOINT);
      // Keep the regular page fence small and promptly discard journal keys.
      tx.objectStore(SESSIONS).put(
        { kind: REVISION, token: revision },
        REVISION,
      );
      return true;
    },
  );
  return applied
    ? { applied: true, checkpoint: next, readRecords: snapshots.length }
    : failure;
}

type PageResult =
  | {
      available: false;
      reason: "incomplete-or-stale" | "stale-cursor";
      rows: [];
      cursor: null;
      readRows: 0;
    }
  | {
      available: true;
      fence: Fence;
      rows: ShadowRow[];
      cursor: IndexCursor | null;
      readRows: number;
    };
const unavailable = (
  reason: "incomplete-or-stale" | "stale-cursor",
): PageResult => ({
  available: false,
  reason,
  rows: [],
  cursor: null,
  readRows: 0,
});
/** Snapshot-valid test-only result, not a production page API. Only metadata,
 * state and the original revision record participate in this transaction. */
export async function readIndexPrototypePage(
  db: IDBDatabase,
  source: Source,
  cursor: IndexCursor | null = null,
): Promise<PageResult> {
  return transaction(db, [STATE, SESSIONS, ROWS], "readonly", async (tx) => {
    const state = await fence(tx);
    if (!state || state.phase !== "complete")
      return unavailable("incomplete-or-stale");
    if (cursor && (!sameFence(state, cursor) || cursor.key[0] !== source))
      return unavailable("stale-cursor");
    const identity: Fence = {
      generation: state.generation,
      token: state.token,
    };
    return new Promise<PageResult>((resolve, reject) => {
      const rows: ShadowRow[] = [];
      const r = tx
        .objectStore(ROWS)
        .index(INDEX)
        .openCursor(
          IDBKeyRange.bound(
            cursor?.key ?? [source],
            [source, []],
            !!cursor,
            true,
          ),
        );
      r.onerror = () => reject(r.error);
      r.onsuccess = () => {
        const c = r.result;
        if (c && rows.length < PAGE) {
          rows.push(c.value);
          c.continue();
          return;
        }
        resolve({
          available: true,
          fence: identity,
          rows,
          cursor: c ? { ...identity, key: rows.at(-1)!.sortKey } : null,
          readRows: rows.length + (c ? 1 : 0),
        });
      };
    });
  });
}

/**
 * Saved-only query experiment. The date cutoff is calculated at the caller's
 * local midnight (as in GamesWorkspace), and held constant during traversal.
 * The separate play-session join is deliberately NOT included.
 */
export type IndexPrototypeQuery = {
  source: Source;
  order: "played" | "recent" | "oldest";
  search?: string;
  status?: string;
  type?: string;
  result?: string;
  control?: string;
  dateFrom?: number;
  review?: "all" | "analysed" | "pending";
  collection?: string;
};
type QueryCursor = Fence & { query: string; key: QueryKey };
type QueryBatch =
  | {
      available: false;
      reason: "incomplete-or-stale" | "stale-cursor";
      rows: [];
      cursor: null;
      readRows: 0;
    }
  | {
      available: true;
      fence: Fence;
      rows: ShadowRow[];
      cursor: QueryCursor | null;
      readRows: number;
    };
function queryUnavailable(
  reason: "incomplete-or-stale" | "stale-cursor",
): QueryBatch {
  return { available: false, reason, rows: [], cursor: null, readRows: 0 };
}
function queryIdentity(q: IndexPrototypeQuery) {
  return JSON.stringify([
    q.source,
    q.order,
    (q.search ?? "").trim().toLowerCase(),
    q.status ?? "",
    q.type ?? "",
    q.result ?? "",
    q.control ?? "",
    q.dateFrom ?? null,
    q.review ?? "all",
    q.collection ?? "all",
  ]);
}
function matchesQuery(
  r: Pick<
    ShadowRow,
    | "players"
    | "title"
    | "opening"
    | "event"
    | "status"
    | "type"
    | "result"
    | "control"
    | "date"
    | "analysisCount"
    | "positionCount"
    | "collections"
  >,
  q: IndexPrototypeQuery,
  engine?: string,
) {
  return (
    // Array.join preserves empty intervening fields, including the absent
    // engine name for saved-only rows; do not collapse whitespace.
    [r.players, r.title, r.opening, r.event, engine]
      .join(" ")
      .toLowerCase()
      .includes((q.search ?? "").trim().toLowerCase()) &&
    (!q.status || r.status === q.status) &&
    (!q.type || r.type === q.type) &&
    (!q.result || r.result === q.result) &&
    (!q.control || r.control === q.control) &&
    (q.dateFrom === undefined || r.date >= q.dateFrom) &&
    (!q.review ||
      q.review === "all" ||
      r.analysisCount >= r.positionCount === (q.review === "analysed")) &&
    (q.collection === undefined ||
      q.collection === "all" ||
      r.collections.includes(q.collection))
  );
}

function validateQuery(query: IndexPrototypeQuery) {
  if (
    !["Chess.com", "PGN import", "ChessLens"].includes(query.source) ||
    !["played", "recent", "oldest"].includes(query.order) ||
    (query.dateFrom !== undefined && !Number.isFinite(query.dateFrom)) ||
    (query.review !== undefined &&
      !["all", "analysed", "pending"].includes(query.review))
  )
    throw new Error("Invalid prototype query.");
}
/**
 * One bounded scan step, not a guarantee of 30 matching rows per step.
 * Selective substring predicates may take many steps; the caller can yield
 * or cancel between transactions. Even an empty step may have a continuation.
 * No full records or locators are opened; no count or export is inferred.
 */
export async function readIndexPrototypeQueryBatch(
  db: IDBDatabase,
  query: IndexPrototypeQuery,
  cursor: QueryCursor | null = null,
): Promise<QueryBatch> {
  validateQuery(query);
  // Snapshot the scalar request before any asynchronous IDB work.
  const q = { ...query };
  const identity = queryIdentity(q);
  const index =
    q.order === "played"
      ? INDEX
      : q.order === "recent"
        ? RECENT_INDEX
        : OLDEST_INDEX;
  return transaction(db, [STATE, SESSIONS, ROWS], "readonly", async (tx) => {
    const state = await fence(tx);
    if (!state || state.phase !== "complete")
      return queryUnavailable("incomplete-or-stale");
    if (
      cursor &&
      (!sameFence(state, cursor) ||
        cursor.query !== identity ||
        cursor.key[0] !== q.source ||
        cursor.key.length !== (q.order === "played" ? 5 : 4) ||
        !cursor.key
          .slice(1)
          .every((n) => typeof n === "number" && Number.isFinite(n)))
    )
      return queryUnavailable("stale-cursor");
    const snapshot = { generation: state.generation, token: state.token };
    return new Promise<QueryBatch>((resolve, reject) => {
      const rows: ShadowRow[] = [];
      let readRows = 0;
      const r = tx
        .objectStore(ROWS)
        .index(index)
        .openCursor(
          IDBKeyRange.bound(
            cursor?.key ?? [q.source],
            [q.source, []],
            !!cursor,
            true,
          ),
        );
      r.onerror = () => reject(r.error);
      r.onsuccess = () => {
        const c = r.result;
        if (!c) {
          resolve({
            available: true,
            fence: snapshot,
            rows,
            cursor: null,
            readRows,
          });
          return;
        }
        readRows++;
        const row = c.value as IndexRow;
        if (matchesQuery(row, q)) rows.push(row);
        if (readRows === PAGE) {
          // No hidden lookahead or full-library scan. The next step may
          // return exhausted; a zero-match step is not a verified empty query.
          resolve({
            available: true,
            fence: snapshot,
            rows,
            cursor: { ...snapshot, query: identity, key: c.key as QueryKey },
            readRows,
          });
          return;
        }
        c.continue();
      };
    });
  });
}

/** Selected game only: join the compact hash to the exact legacy key and read
 * original data under the same fence; verify both hashes after the snapshot. */
export async function readIndexPrototypeGame(
  db: IDBDatabase,
  expected: Fence,
  keyHash: string,
): Promise<SavedGame | null> {
  if (!/^[0-9a-f]{64}$/.test(keyHash)) return null;
  const match = await transaction(
    db,
    [STATE, SESSIONS, ROWS, LOCATORS, GAMES],
    "readonly",
    async (tx) => {
      const state = await fence(tx);
      if (!state || state.phase !== "complete" || !sameFence(state, expected))
        return null;
      const [row, locator] = await Promise.all([
        request(tx.objectStore(ROWS).get(keyHash)) as Promise<
          ShadowRow | undefined
        >,
        request(tx.objectStore(LOCATORS).get(keyHash)) as Promise<
          Locator | undefined
        >,
      ]);
      if (
        !row ||
        !locator ||
        row.keyHash !== keyHash ||
        locator.keyHash !== keyHash ||
        typeof locator.key !== "string"
      )
        return null;
      const raw = (await request(tx.objectStore(GAMES).get(locator.key))) as
        SavedGame | undefined;
      return { row, locator, raw };
    },
  );
  if (!match) return null;
  const { row, locator, raw } = match;
  const game = checkedGame(raw, locator.key);
  if (
    !game ||
    (await hash(locator.key)) !== keyHash ||
    (await hash(JSON.stringify(game))) !== row.recordHash
  )
    return null;
  return game;
}

// Saved-only operations used by synthetic v2 fixtures. None is wired to the
// actual GamesWorkspace yet. Explicit selection uses the legacy unsorted
// allRows order (last update descending, primary-key order for ties).
export const INDEX_SELECTION_LIMIT = 25_000;
export const INDEX_EXPORT_BYTES = 128 * 1024 * 1024;
type OperationFailure = {
  available: false;
  reason:
    | "incomplete-or-stale"
    | "selection-limit"
    | "export-limit"
    | "invalid-selection"
    | "play-limit";
};
const operationFailure = (
  reason: OperationFailure["reason"],
): OperationFailure => ({ available: false, reason });
async function currentFence(db: IDBDatabase, expected: Fence) {
  const state = await currentIndexCheckpoint(db);
  return !!state && state.phase === "complete" && sameFence(state, expected);
}
async function yieldIndexOperation(signal: AbortSignal) {
  signal.throwIfAborted();
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  signal.throwIfAborted();
}
async function sourceTotal(db: IDBDatabase, source: Source) {
  return transaction(db, [STATE, SESSIONS, ROWS], "readonly", async (tx) => {
    const state = await fence(tx);
    if (!state || state.phase !== "complete") return null;
    const count = await request(
      tx
        .objectStore(ROWS)
        .index(INDEX)
        .count(IDBKeyRange.bound([source], [source, []], false, true)),
    );
    return {
      total: count,
      fence: { generation: state.generation, token: state.token },
    };
  });
}
function isUnfiltered(q: IndexPrototypeQuery) {
  return (
    !(q.search ?? "").trim() &&
    !q.status &&
    !q.type &&
    !q.result &&
    !q.control &&
    q.dateFrom === undefined &&
    (!q.review || q.review === "all") &&
    (q.collection === undefined || q.collection === "all")
  );
}
/** Walker never publishes partial results. The only row-bearing requests
 * are existing ≤30 physical metadata deliveries per transaction. */
async function walkQuery(
  db: IDBDatabase,
  q: IndexPrototypeQuery,
  expected: Fence,
  signal: AbortSignal,
  visit: (
    rows: ShadowRow[],
  ) => Promise<OperationFailure | null> | OperationFailure | null,
) {
  let cursor: QueryCursor | null = null,
    readRows = 0,
    steps = 0;
  do {
    signal.throwIfAborted();
    const page = await readIndexPrototypeQueryBatch(db, q, cursor);
    if (!page.available || !sameFence(page.fence, expected))
      return operationFailure("incomplete-or-stale");
    readRows += page.readRows;
    steps++;
    const failure = await visit(page.rows);
    if (failure) return failure;
    cursor = page.cursor;
    if (cursor) await yieldIndexOperation(signal);
  } while (cursor);
  signal.throwIfAborted();
  if (!(await currentFence(db, expected)))
    return operationFailure("incomplete-or-stale");
  signal.throwIfAborted();
  return { available: true as const, readRows, steps };
}

/** Source count uses native index.count, filtered count scans only metadata.
 * No success before exhausting sparse matches. When asked, retain only a
 * bounded list of compact hashes for Select All Matching. */
export async function summarizeIndexPrototypeQuery(
  db: IDBDatabase,
  query: IndexPrototypeQuery,
  signal: AbortSignal,
  collectSelection = false,
) {
  const q = { ...query };
  validateQuery(q);
  signal.throwIfAborted();
  const initial = await sourceTotal(db, q.source);
  if (!initial) return operationFailure("incomplete-or-stale");
  const keys: string[] = [];
  let matched = 0;
  if (!collectSelection && isUnfiltered(q)) {
    signal.throwIfAborted();
    if (!(await currentFence(db, initial.fence)))
      return operationFailure("incomplete-or-stale");
    signal.throwIfAborted();
    return {
      available: true as const,
      ...initial,
      matched: initial.total,
      readRows: 0,
      steps: 0,
    };
  }
  const walked = await walkQuery(db, q, initial.fence, signal, (rows) => {
    matched += rows.length;
    if (collectSelection) {
      if (keys.length + rows.length > INDEX_SELECTION_LIMIT)
        return operationFailure("selection-limit");
      keys.push(...rows.map((r) => r.keyHash));
    }
    return null;
  });
  if (!walked.available) return walked;
  return {
    ...walked,
    ...initial,
    matched,
    ...(collectSelection ? { keys } : {}),
  };
}

/** Validate explicit compact selection under the current source and exact
 * generation. Selection survives filter/sort changes, not silent missing,
 * cross-source or stale identities. No original data or locator reads. */
export async function orderIndexPrototypeSelection(
  db: IDBDatabase,
  source: Source,
  expected: Fence,
  selected: readonly string[],
  signal: AbortSignal,
) {
  expected = { ...expected };
  signal.throwIfAborted();
  if (selected.length > INDEX_SELECTION_LIMIT)
    return operationFailure("selection-limit");
  if (
    !["PGN import", "Chess.com", "ChessLens"].includes(source) ||
    ![...selected].every(
      (key) => typeof key === "string" && /^[0-9a-f]{64}$/.test(key),
    )
  )
    return operationFailure("invalid-selection");
  const keys = [...new Set(selected)];
  const compact: { key: string; updatedAt: number; ordinal: number }[] = [];
  for (let i = 0; i < keys.length; i += PAGE) {
    signal.throwIfAborted();
    const batch = await transaction(
      db,
      [STATE, SESSIONS, ROWS],
      "readonly",
      async (tx) => {
        const state = await fence(tx);
        if (!state || state.phase !== "complete" || !sameFence(state, expected))
          return null;
        return Promise.all(
          keys
            .slice(i, i + PAGE)
            .map(
              (key) =>
                request(tx.objectStore(ROWS).get(key)) as Promise<
                  IndexRow | undefined
                >,
            ),
        );
      },
    );
    if (!batch) return operationFailure("incomplete-or-stale");
    for (let j = 0; j < batch.length; j++) {
      const row = batch[j],
        key = keys[i + j];
      if (
        !row ||
        row.keyHash !== key ||
        row.source !== source ||
        !Number.isFinite(row.updatedAt) ||
        !Number.isSafeInteger(row.ordinal) ||
        row.ordinal < 0
      )
        return operationFailure("invalid-selection");
      compact.push({ key, updatedAt: row.updatedAt, ordinal: row.ordinal });
    }
    if (i + PAGE < keys.length) await yieldIndexOperation(signal);
  }
  signal.throwIfAborted();
  if (!(await currentFence(db, expected)))
    return operationFailure("incomplete-or-stale");
  signal.throwIfAborted();
  compact.sort((a, b) => b.updatedAt - a.updatedAt || a.ordinal - b.ordinal);
  return {
    available: true as const,
    fence: expected,
    keys: compact.map((r) => r.key),
    count: compact.length,
  };
}
export type IndexPrototypeExport =
  | { mode: "filtered"; query: IndexPrototypeQuery; fence: Fence }
  | { mode: "selected"; source: Source; keys: readonly string[]; fence: Fence };
/** Explicit local PGN preparation, not an automatic save/download. One
 * original record at a time; retain only Blob parts (not session/evaluation
 * arrays), with a trial byte cap. No partial Blob on stale/cancel/limit. */
export async function prepareIndexPrototypePgn(
  db: IDBDatabase,
  selection: IndexPrototypeExport,
  signal: AbortSignal,
  maxBytes = INDEX_EXPORT_BYTES,
) {
  if (
    !Number.isSafeInteger(maxBytes) ||
    maxBytes < 0 ||
    maxBytes > INDEX_EXPORT_BYTES
  )
    throw new Error("Invalid export byte budget.");
  const expected = { ...selection.fence };
  signal.throwIfAborted();
  const parts: Blob[] = [];
  let size = 0,
    count = 0;
  const append = async (key: string): Promise<OperationFailure | null> => {
    signal.throwIfAborted();
    const game = await readIndexPrototypeGame(db, expected, key);
    signal.throwIfAborted();
    if (!game) return operationFailure("incomplete-or-stale");
    const part = new Blob([count ? "\n\n" : "", game.session.pgn]);
    if (size + part.size > maxBytes) return operationFailure("export-limit");
    parts.push(part);
    size += part.size;
    count++;
    return null;
  };
  if (selection.mode === "filtered") {
    const query = { ...selection.query };
    validateQuery(query);
    const result = await walkQuery(
      db,
      query,
      expected,
      signal,
      async (rows) => {
        for (const row of rows) {
          const failed = await append(row.keyHash);
          if (failed) return failed;
        }
        return null;
      },
    );
    if (!result.available) return result;
  } else {
    const ordered = await orderIndexPrototypeSelection(
      db,
      selection.source,
      expected,
      selection.keys,
      signal,
    );
    if (!ordered.available) return ordered;
    for (let i = 0; i < ordered.keys.length; i++) {
      const failed = await append(ordered.keys[i]);
      if (failed) return failed;
      if (i % PAGE === PAGE - 1 && i + 1 < ordered.keys.length)
        await yieldIndexOperation(signal);
    }
  }
  signal.throwIfAborted();
  if (!(await currentFence(db, expected)))
    return operationFailure("incomplete-or-stale");
  signal.throwIfAborted();
  return {
    available: true as const,
    fence: expected,
    count,
    blob: new Blob(parts, { type: "application/x-chess-pgn" }),
  };
}

/** Test-only joined reader. Play remains in its original database and is not
 * scalable yet: two validated play snapshots bracket each bounded saved page.
 * No cross-database transaction/linearizability is claimed. No Play writes. */
type JoinedRow = Omit<ShadowRow, "sortKey" | "keyHash" | "recordHash"> & {
  identity: string;
  display: DisplayFields;
  playId?: string;
  hasMoves?: boolean;
  savedKeyHash?: string;
  savedRecordHash?: string;
  engine?: string;
};
type JoinedCursor = Fence & {
  query: string;
  playDigest: string;
  now: number;
  playOffset: number;
  savedAfter: QueryCursor | null;
  savedDone: boolean;
};
const JOIN_PLAY_LIMIT = 1000;

function joinedSaved(row: IndexRow): JoinedRow {
  return {
    identity: row.keyHash,
    display: row.display,
    savedKeyHash: row.keyHash,
    savedRecordHash: row.recordHash,
    source: row.source,
    ordinal: row.ordinal,
    title: row.title,
    players: row.players,
    opening: row.opening,
    event: row.event,
    result: row.result,
    type: row.type,
    status: row.status,
    control: row.control,
    date: row.date,
    updatedAt: row.updatedAt,
    collections: row.collections,
    analysisCount: row.analysisCount,
    positionCount: row.positionCount,
  };
}
type JoinedOrder = Pick<
  JoinedRow,
  "identity" | "playId" | "date" | "updatedAt" | "ordinal"
>;
function joinedCompare(a: JoinedOrder, b: JoinedOrder, q: IndexPrototypeQuery) {
  const ar = a.updatedAt || a.date,
    br = b.updatedAt || b.date;
  return (
    (q.order === "played"
      ? b.date - a.date || br - ar
      : q.order === "oldest"
        ? ar - br
        : br - ar) ||
    // Legacy allRows begins with play records (in raw updatedAt/key order),
    // then saved rows (raw updatedAt descending, primary-key order).
    Number(!!b.playId) - Number(!!a.playId) ||
    (!a.playId && !b.playId ? b.updatedAt - a.updatedAt : 0) ||
    a.ordinal - b.ordinal
  );
}
function joinRowShape(row: IndexRow) {
  return (
    typeof row.chessLensId === "string" &&
    typeof row.savedName === "string" &&
    typeof row.title === "string" &&
    typeof row.players === "string" &&
    typeof row.control === "string" &&
    typeof row.status === "string" &&
    typeof row.result === "string" &&
    Number.isFinite(row.date) &&
    Number.isFinite(row.updatedAt) &&
    Number.isSafeInteger(row.analysisCount) &&
    row.analysisCount >= 0 &&
    Number.isSafeInteger(row.positionCount) &&
    row.positionCount >= 1 &&
    Array.isArray(row.collections) &&
    row.collections.every((c) => typeof c === "string") &&
    !!row.display &&
    typeof row.display.white === "string" &&
    typeof row.display.black === "string" &&
    typeof row.display.dateLocal === "boolean" &&
    (row.display.dateText === null || typeof row.display.dateText === "string")
  );
}
function rowCursor(
  row: IndexRow,
  f: Fence,
  q: IndexPrototypeQuery,
): QueryCursor {
  return {
    ...f,
    query: queryIdentity(q),
    key:
      q.order === "played"
        ? row.sortKey
        : q.order === "recent"
          ? row.recentKey
          : row.oldestKey,
  };
}
async function playSnapshot() {
  const played = await readPlaySessionSnapshot(JOIN_PLAY_LIMIT);
  if (!played) return null;
  return { played, digest: await hash(JSON.stringify(played)) };
}

/** Shared immutable join overlay, prepared only once per operation. */
export type JoinedSnapshot = Fence & { now: number; playDigest: string };
async function prepareJoin(
  db: IDBDatabase,
  now: number,
  expected: JoinedSnapshot | null,
  signal: AbortSignal,
) {
  if (!Number.isFinite(now)) throw new Error("Invalid join clock instant.");
  const stale = () => operationFailure("incomplete-or-stale");
  signal.throwIfAborted();
  const state = await currentIndexCheckpoint(db);
  if (!state || state.phase !== "complete") return stale();
  const f = { generation: state.generation, token: state.token };
  const before = await playSnapshot();
  if (!before)
    return { available: false as const, reason: "play-limit" as const };
  if (
    expected &&
    (!sameFence(f, expected) ||
      expected.now !== now ||
      expected.playDigest !== before.digest)
  )
    return stale();
  const allPlayRows = libraryRows([], before.played, now);
  const playIds = new Set(before.played.map((p) => p.id));
  const playKeys = await Promise.all(allPlayRows.map((r) => hash(r.pgn)));
  const uniqueKeys = [...new Set(playKeys)];
  const matches = new Map<string, IndexRow>();
  let pointReads = 0;
  for (let i = 0; i < uniqueKeys.length; i += PAGE) {
    signal.throwIfAborted();
    const batch = await transaction(
      db,
      [STATE, SESSIONS, ROWS],
      "readonly",
      async (tx) => {
        const s = await fence(tx);
        if (!s || s.phase !== "complete" || !sameFence(s, f)) return null;
        return Promise.all(
          uniqueKeys
            .slice(i, i + PAGE)
            .map(
              (key) =>
                request(tx.objectStore(ROWS).get(key)) as Promise<
                  IndexRow | undefined
                >,
            ),
        );
      },
    );
    if (!batch) return stale();
    pointReads += batch.length;
    for (let j = 0; j < batch.length; j++) {
      const row = batch[j];
      if (!row) continue;
      if (!joinRowShape(row) || row.keyHash !== uniqueKeys[i + j])
        return stale();
      matches.set(row.keyHash, row);
    }
    if (i + PAGE < uniqueKeys.length) await yieldIndexOperation(signal);
  }
  const playRows: JoinedRow[] = allPlayRows.map((r, ordinal): JoinedRow => {
    const saved = matches.get(playKeys[ordinal]);
    return {
      identity: r.id,
      display: {
        white: r.h.White || "White",
        black: r.h.Black || "Black",
        dateLocal: true,
        dateText: null,
      },
      playId: r.play!.id,
      hasMoves: r.play!.moves.length > 0,
      ...(saved
        ? {
            savedKeyHash: saved.keyHash,
            savedRecordHash: saved.recordHash,
          }
        : {}),
      engine: r.play!.options.engine.name,
      source: "ChessLens",
      ordinal,
      title: r.play!.title || saved?.savedName || r.title,
      players: r.players,
      opening: r.h.ECO || "",
      event: r.h.Event || "",
      result: r.result,
      type: r.type,
      status: r.status,
      control: r.control,
      date: r.date,
      updatedAt: saved?.updatedAt || 0,
      collections: saved?.collections ?? [],
      analysisCount: saved?.analysisCount ?? 0,
      positionCount: saved?.positionCount ?? 1,
    };
  });
  return {
    available: true as const,
    f,
    before,
    playIds,
    matches,
    playRows,
    allPlayRows,
    pointReads,
    snapshot: { ...f, now, playDigest: before.digest },
  };
}
type JoinContext = Extract<
  Awaited<ReturnType<typeof prepareJoin>>,
  { available: true }
>;
function suppressed(ctx: JoinContext, row: IndexRow) {
  return ctx.matches.has(row.keyHash) || ctx.playIds.has(row.chessLensId);
}
async function joinStillCurrent(
  db: IDBDatabase,
  ctx: JoinContext,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const after = await playSnapshot();
  const current =
    !!after &&
    after.digest === ctx.before.digest &&
    (await currentFence(db, ctx.f));
  signal.throwIfAborted();
  return current;
}

/** Merge two ordered streams. Each saved read is at most 30 metadata rows or
 * point lookups; do not load original PGNs or analysis for the Saved list.
 * Cursor binds exact query, fixed clock instant, Saved generation and
 * validated Play snapshot. A sparse query may need multiple short batches. */
export async function readJoinedIndexPrototypePage(
  db: IDBDatabase,
  query: IndexPrototypeQuery,
  now: number,
  cursor: JoinedCursor | null,
  signal: AbortSignal,
  currentHash?: string,
) {
  validateQuery(query);
  if (!Number.isFinite(now)) throw new Error("Invalid join clock instant.");
  const q = { ...query },
    identity = queryIdentity(q);
  const stale = () => ({
    available: false as const,
    reason: "incomplete-or-stale" as const,
  });
  signal.throwIfAborted();
  if (
    cursor &&
    (cursor.query !== identity ||
      !Number.isSafeInteger(cursor.playOffset) ||
      cursor.playOffset < 0 ||
      typeof cursor.savedDone !== "boolean")
  )
    return stale();
  const ctx = await prepareJoin(db, now, cursor, signal);
  if (!ctx.available) return ctx;
  const { f, before, pointReads } = ctx;
  // A current-review probe is only for staged non-Play sources.
  // Active clocks remain ineligible even though their Saved rows are suppressed.
  if (
    currentHash !== undefined &&
    ((q.source !== "PGN import" && q.source !== "Chess.com") ||
      !/^[0-9a-f]{64}$/.test(currentHash) ||
      before.played.some(
        (p) =>
          p.status === "in-progress" && p.clock && p.clock.startedAt !== null,
      ))
  )
    return stale();
  const playRows = ctx.playRows
    .filter((r) => r.source === q.source && matchesQuery(r, q, r.engine))
    .sort((a, b) => joinedCompare(a, b, q));
  let scanRows = 0;
  let playOffset = cursor?.playOffset ?? 0;
  if (playOffset > playRows.length) return stale();
  let savedAfter = cursor?.savedAfter ?? null,
    savedDone = cursor?.savedDone ?? false;
  if (
    savedAfter &&
    (!sameFence(f, savedAfter) || savedAfter.query !== identity)
  )
    return stale();
  let buffer: IndexRow[] = [],
    tail: QueryCursor | null = null;
  const rows: JoinedRow[] = [];
  // At most one saved batch in memory, even when every row is suppressed.
  while (rows.length < PAGE) {
    signal.throwIfAborted();
    if (!buffer.length && !savedDone) {
      const batch = await readIndexPrototypeQueryBatch(db, q, savedAfter);
      if (!batch.available || !sameFence(batch.fence, f)) return stale();
      scanRows += batch.readRows;
      buffer = batch.rows as IndexRow[];
      tail = batch.cursor;
      if (buffer.some((row) => !joinRowShape(row))) return stale();
      if (!buffer.length) {
        savedAfter = tail;
        savedDone = !tail;
        if (!savedDone) await yieldIndexOperation(signal);
        continue;
      }
    }
    const candidate = buffer[0];
    // Even a saved review under another source disappears if either its
    // original identity matches a play PGN or its header references Play.
    if (candidate && suppressed(ctx, candidate)) {
      buffer.shift();
      savedAfter = rowCursor(candidate, f, q);
    } else {
      const play = playRows[playOffset];
      const saved = candidate && joinedSaved(candidate);
      if (play && (!saved || joinedCompare(play, saved, q) <= 0)) {
        rows.push(play);
        playOffset++;
      } else if (saved) {
        rows.push(saved);
        buffer.shift();
        savedAfter = rowCursor(candidate, f, q);
      } else break;
    }
    if (candidate && !buffer.length) {
      savedDone = !tail;
      if (tail) savedAfter = tail;
      if (!savedDone && rows.length < PAGE) await yieldIndexOperation(signal);
    }
  }
  let currentSaved = false,
    currentMatches = false;
  if (currentHash !== undefined) {
    if (rows.some((r) => r.identity === currentHash)) {
      currentSaved = currentMatches = true;
    } else {
      const result = await transaction(
        db,
        [STATE, SESSIONS, ROWS],
        "readonly",
        async (tx) => {
          const state = await fence(tx);
          if (!state || state.phase !== "complete" || !sameFence(state, f))
            return null;
          return {
            row: (await request(tx.objectStore(ROWS).get(currentHash))) as
              IndexRow | undefined,
          };
        },
      );
      if (!result) return stale();
      const row = result.row;
      if (row && (row.keyHash !== currentHash || !joinRowShape(row)))
        return stale();
      currentSaved = !!row;
      currentMatches =
        !!row &&
        row.source === q.source &&
        !suppressed(ctx, row) &&
        matchesQuery(row, q);
    }
  }
  // Compare normalized Play (including valid clock checkpoint) again after
  // all Saved operations. A third-party writer can change one database
  // independently; reject observed mismatch, not a promise of atomicity.
  if (!(await joinStillCurrent(db, ctx, signal))) return stale();
  return {
    available: true as const,
    rows,
    fence: f,
    snapshot: ctx.snapshot,
    currentSaved,
    currentMatches,
    cursor:
      savedDone && playOffset === playRows.length
        ? null
        : {
            ...f,
            query: identity,
            now,
            playDigest: before.digest,
            playOffset,
            savedAfter,
            savedDone,
          },
    pointReads,
    scanRows,
  };
}

/** One bounded metadata traversal computes the unfiltered source totals and
 * filtered matches together. Only explicit Select All retains compact keys. */
export async function summarizeJoinedIndexPrototypeQuery(
  db: IDBDatabase,
  query: IndexPrototypeQuery,
  now: number,
  signal: AbortSignal,
  collectSelection = false,
  expected: JoinedSnapshot | null = null,
) {
  const q = { ...query };
  validateQuery(q);
  const ctx = await prepareJoin(db, now, expected, signal);
  if (!ctx.available) return ctx;
  const controls = new Set<string>();
  const compact: JoinedOrder[] = [];
  // The legacy download manager counts original Saved records, including
  // cross-source membership and rows suppressed by the Play overlay.
  // Do not derive collection totals from the filtered/displayed card list.
  const collectionTotals = new Map<
    string,
    { id: string; games: number; analysed: number; pgnBytes: number }
  >();
  const visitCollection = (raw: IndexRow): OperationFailure | null => {
    if (q.source !== "Chess.com" || !raw.collections.length) return null;
    const bytes = raw.pgnBytes;
    if (bytes === undefined || !Number.isSafeInteger(bytes) || bytes < 0)
      return operationFailure("incomplete-or-stale");
    for (const id of new Set(raw.collections)) {
      if (
        !collectionTotals.has(id) &&
        collectionTotals.size >= INDEX_SELECTION_LIMIT
      )
        return operationFailure("selection-limit");
      const entry = collectionTotals.get(id) ?? {
        id,
        games: 0,
        analysed: 0,
        pgnBytes: 0,
      };
      entry.games++;
      if (raw.analysisCount >= raw.positionCount) entry.analysed++;
      entry.pgnBytes += bytes;
      if (!Number.isSafeInteger(entry.pgnBytes))
        return operationFailure("selection-limit");
      collectionTotals.set(id, entry);
    }
    return null;
  };
  let total = 0,
    reviewed = 0,
    matched = 0;
  const visit = (row: JoinedRow): OperationFailure | null => {
    total++;
    controls.add(row.control);
    if (row.analysisCount >= row.positionCount) reviewed++;
    if (matchesQuery(row, q, row.engine)) {
      matched++;
      if (collectSelection) {
        if (compact.length >= INDEX_SELECTION_LIMIT)
          return operationFailure("selection-limit");
        const { identity, playId, date, updatedAt, ordinal } = row;
        compact.push({ identity, playId, date, updatedAt, ordinal });
      }
    }
    return null;
  };
  for (const row of ctx.playRows) {
    if (row.source !== q.source) continue;
    const failure = visit(row);
    if (failure) return failure;
  }
  const scan = await walkQuery(
    db,
    { source: q.source, order: "played" },
    ctx.f,
    signal,
    (rows) => {
      for (const raw of rows as IndexRow[]) {
        if (!joinRowShape(raw)) return operationFailure("incomplete-or-stale");
        const collectionFailure = visitCollection(raw);
        if (collectionFailure) return collectionFailure;
        if (suppressed(ctx, raw)) continue;
        const failure = visit(joinedSaved(raw));
        if (failure) return failure;
      }
      return null;
    },
  );
  if (!scan.available) return scan;
  let readRows = scan.readRows,
    steps = scan.steps;
  if (q.source === "Chess.com") {
    for (const source of ["PGN import", "ChessLens"] as const) {
      const extra = await walkQuery(
        db,
        { source, order: "played" },
        ctx.f,
        signal,
        (rows) => {
          for (const raw of rows as IndexRow[]) {
            if (!joinRowShape(raw))
              return operationFailure("incomplete-or-stale");
            const failure = visitCollection(raw);
            if (failure) return failure;
          }
          return null;
        },
      );
      if (!extra.available) return extra;
      readRows += extra.readRows;
      steps += extra.steps;
    }
  }
  if (!(await joinStillCurrent(db, ctx, signal)))
    return operationFailure("incomplete-or-stale");
  compact.sort((a, b) => joinedCompare(a, b, q));
  return {
    ...scan,
    readRows,
    steps,
    ...(q.source === "Chess.com"
      ? { collectionTotals: [...collectionTotals.values()] }
      : {}),
    snapshot: ctx.snapshot,
    total,
    reviewed,
    matched,
    controls: [...controls].sort(),
    pointReads: ctx.pointReads,
    ...(collectSelection ? { keys: compact.map((r) => r.identity) } : {}),
  };
}

function validSource(source: Source) {
  return ["PGN import", "Chess.com", "ChessLens"].includes(source);
}
function validJoinedSelection(source: Source, keys: readonly string[]) {
  return (
    validSource(source) &&
    keys.every(
      (k) =>
        typeof k === "string" &&
        (/^[0-9a-f]{64}$/.test(k) || (k.startsWith("play:") && k.length > 5)),
    )
  );
}

/** Explicit selection is independent of current query/order. Read only the
 * requested compact Saved keys; Play IDs use the same prepared overlay. */
async function joinedSelection(
  db: IDBDatabase,
  ctx: JoinContext,
  source: Source,
  selected: readonly string[],
  signal: AbortSignal,
) {
  if (selected.length > INDEX_SELECTION_LIMIT)
    return operationFailure("selection-limit");
  if (!validJoinedSelection(source, selected))
    return operationFailure("invalid-selection");
  const unique = [...new Set(selected)],
    playKeys = new Set(unique.filter((k) => k.startsWith("play:")));
  const savedKeys = unique.filter((k) => !k.startsWith("play:"));
  const compact: JoinedOrder[] = [];
  for (const row of ctx.playRows)
    if (playKeys.has(row.identity) && row.source === source) {
      const { identity, playId, date, updatedAt, ordinal } = row;
      compact.push({ identity, playId, date, updatedAt, ordinal });
      playKeys.delete(row.identity);
    }
  if (playKeys.size) return operationFailure("invalid-selection");
  for (let i = 0; i < savedKeys.length; i += PAGE) {
    signal.throwIfAborted();
    const keys = savedKeys.slice(i, i + PAGE);
    const rows = await transaction(
      db,
      [STATE, SESSIONS, ROWS],
      "readonly",
      async (tx) => {
        const state = await fence(tx);
        if (!state || state.phase !== "complete" || !sameFence(state, ctx.f))
          return null;
        return Promise.all(
          keys.map(
            (key) =>
              request(tx.objectStore(ROWS).get(key)) as Promise<
                IndexRow | undefined
              >,
          ),
        );
      },
    );
    if (!rows) return operationFailure("incomplete-or-stale");
    for (let j = 0; j < rows.length; j++) {
      const r = rows[j];
      if (
        !r ||
        r.keyHash !== keys[j] ||
        r.source !== source ||
        !joinRowShape(r) ||
        suppressed(ctx, r) ||
        !Number.isFinite(r.updatedAt) ||
        !Number.isSafeInteger(r.ordinal) ||
        r.ordinal < 0
      )
        return operationFailure("invalid-selection");
      compact.push({
        identity: r.keyHash,
        date: r.date,
        updatedAt: r.updatedAt,
        ordinal: r.ordinal,
      });
    }
    if (i + PAGE < savedKeys.length) await yieldIndexOperation(signal);
  }
  compact.sort(
    (a, b) =>
      Number(!!b.playId) - Number(!!a.playId) ||
      (!a.playId && !b.playId ? b.updatedAt - a.updatedAt : 0) ||
      a.ordinal - b.ordinal,
  );
  return {
    available: true as const,
    keys: compact.map((r) => r.identity),
    count: compact.length,
  };
}
export async function orderJoinedIndexPrototypeSelection(
  db: IDBDatabase,
  snapshot: JoinedSnapshot,
  source: Source,
  selected: readonly string[],
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  if (selected.length > INDEX_SELECTION_LIMIT)
    return operationFailure("selection-limit");
  const keys = [...selected],
    expected = { ...snapshot };
  if (!validJoinedSelection(source, keys))
    return operationFailure("invalid-selection");
  const ctx = await prepareJoin(db, expected.now, expected, signal);
  if (!ctx.available) return ctx;
  const ordered = await joinedSelection(db, ctx, source, keys, signal);
  if (!ordered.available) return ordered;
  if (!(await joinStillCurrent(db, ctx, signal)))
    return operationFailure("incomplete-or-stale");
  return { ...ordered, snapshot: ctx.snapshot };
}

type JoinedExport =
  | { mode: "filtered"; query: IndexPrototypeQuery; snapshot: JoinedSnapshot }
  | {
      mode: "selected";
      source: Source;
      keys: readonly string[];
      snapshot: JoinedSnapshot;
    };

/** Preserve settled Play PGN rather than substituting its linked Saved
 * review. For Saved-only entries read one verified original at a time.
 * Never publish partial output on cancellation, staleness or byte cap. */
export async function prepareJoinedIndexPrototypePgn(
  db: IDBDatabase,
  selection: JoinedExport,
  signal: AbortSignal,
  maxBytes = INDEX_EXPORT_BYTES,
) {
  if (
    !Number.isSafeInteger(maxBytes) ||
    maxBytes < 0 ||
    maxBytes > INDEX_EXPORT_BYTES
  )
    throw new Error("Invalid export byte budget.");
  signal.throwIfAborted();
  if (
    selection.mode === "selected" &&
    selection.keys.length > INDEX_SELECTION_LIMIT
  )
    return operationFailure("selection-limit");
  const expected = { ...selection.snapshot },
    requestSelection =
      selection.mode === "filtered"
        ? { mode: "filtered" as const, query: { ...selection.query } }
        : {
            mode: "selected" as const,
            source: selection.source,
            keys: [...selection.keys],
          };
  if (requestSelection.mode === "filtered")
    validateQuery(requestSelection.query);
  else if (
    !validJoinedSelection(requestSelection.source, requestSelection.keys)
  )
    return operationFailure("invalid-selection");
  const ctx = await prepareJoin(db, expected.now, expected, signal);
  if (!ctx.available) return ctx;
  const playPgns = new Map(ctx.allPlayRows.map((r) => [r.id, r.pgn]));
  const parts: Blob[] = [];
  let size = 0,
    count = 0;
  const append = async (key: string): Promise<OperationFailure | null> => {
    signal.throwIfAborted();
    const pgn = key.startsWith("play:")
      ? playPgns.get(key)
      : (await readIndexPrototypeGame(db, ctx.f, key))?.session.pgn;
    signal.throwIfAborted();
    if (pgn === undefined) return operationFailure("incomplete-or-stale");
    const part = new Blob([count ? "\n\n" : "", pgn]);
    if (size + part.size > maxBytes) return operationFailure("export-limit");
    parts.push(part);
    size += part.size;
    count++;
    return null;
  };
  if (requestSelection.mode === "selected") {
    const ordered = await joinedSelection(
      db,
      ctx,
      requestSelection.source,
      requestSelection.keys,
      signal,
    );
    if (!ordered.available) return ordered;
    for (let i = 0; i < ordered.keys.length; i++) {
      const failure = await append(ordered.keys[i]);
      if (failure) return failure;
      if (i % PAGE === PAGE - 1 && i + 1 < ordered.keys.length)
        await yieldIndexOperation(signal);
    }
  } else {
    const q = requestSelection.query;
    const play = ctx.playRows
      .filter((r) => r.source === q.source && matchesQuery(r, q, r.engine))
      .sort((a, b) => joinedCompare(a, b, q));
    let i = 0;
    const scan = await walkQuery(db, q, ctx.f, signal, async (rows) => {
      for (const raw of rows as IndexRow[]) {
        if (!joinRowShape(raw)) return operationFailure("incomplete-or-stale");
        if (suppressed(ctx, raw)) continue;
        const saved = joinedSaved(raw);
        while (i < play.length && joinedCompare(play[i], saved, q) <= 0) {
          const failure = await append(play[i++].identity);
          if (failure) return failure;
        }
        const failure = await append(saved.identity);
        if (failure) return failure;
      }
      return null;
    });
    if (!scan.available) return scan;
    while (i < play.length) {
      const failure = await append(play[i++].identity);
      if (failure) return failure;
      if (i % PAGE === 0 && i < play.length) await yieldIndexOperation(signal);
    }
  }
  if (!(await joinStillCurrent(db, ctx, signal)))
    return operationFailure("incomplete-or-stale");
  return {
    available: true as const,
    snapshot: ctx.snapshot,
    count,
    blob: new Blob(parts, { type: "application/x-chess-pgn" }),
  };
}

/** Open exactly one selected identity, with its validated linked review if
 * present. Unlike exporting a Play PGN, opening may need the linked original.
 * This remains a fixture operation, not a live Review handoff. */
export async function readJoinedIndexPrototypeGame(
  db: IDBDatabase,
  snapshot: JoinedSnapshot,
  source: Source,
  identity: string,
  signal: AbortSignal,
) {
  const expected = { ...snapshot };
  if (!validJoinedSelection(source, [identity]))
    return operationFailure("invalid-selection");
  const ctx = await prepareJoin(db, expected.now, expected, signal);
  if (!ctx.available) return ctx;
  const permitted = await joinedSelection(db, ctx, source, [identity], signal);
  if (!permitted.available) return permitted;
  const play = ctx.allPlayRows.find((r) => r.id === identity);
  const linked = ctx.playRows.find((r) => r.identity === identity);
  const key = play ? linked?.savedKeyHash : identity;
  const saved = key ? await readIndexPrototypeGame(db, ctx.f, key) : undefined;
  if (
    key &&
    (!saved ||
      (linked &&
        (await hash(JSON.stringify(saved))) !== linked.savedRecordHash))
  )
    return operationFailure("incomplete-or-stale");
  if (!(await joinStillCurrent(db, ctx, signal)))
    return operationFailure("incomplete-or-stale");
  return {
    available: true as const,
    snapshot: ctx.snapshot,
    identity,
    pgn: play?.pgn ?? saved!.session.pgn,
    play: play?.play,
    saved: saved ?? undefined,
  };
}

/** Fixture-only saved-source page from a previously verified compact ordered
 * selection. The real Games view needs no original value/locator for display.
 * Do not accept arbitrary IDs from outside the same joined snapshot. */
export async function readStagedJoinedDisplayPage(
  db: IDBDatabase,
  query: IndexPrototypeQuery,
  snapshot: JoinedSnapshot,
  identities: readonly string[],
  currentHash: string,
  signal: AbortSignal,
) {
  const q = { ...query },
    expected = { ...snapshot },
    keys = [...identities];
  validateQuery(q);
  if (
    !validSource(q.source) ||
    keys.length > PAGE ||
    new Set(keys).size !== keys.length ||
    !validJoinedSelection(q.source, keys) ||
    (q.source !== "ChessLens" && keys.some((k) => k.startsWith("play:"))) ||
    !/^[0-9a-f]{64}$/.test(currentHash)
  )
    return operationFailure("invalid-selection");
  const ctx = await prepareJoin(db, expected.now, expected, signal);
  if (!ctx.available) return ctx;
  // Staged reads must not freeze an advancing live Play clock.
  if (
    ctx.before.played.some(
      (p) =>
        p.status === "in-progress" && p.clock && p.clock.startedAt !== null,
    )
  )
    return operationFailure("incomplete-or-stale");
  const readPoints = (ids: string[]) =>
    transaction(db, [STATE, SESSIONS, ROWS], "readonly", async (tx) => {
      const state = await fence(tx);
      if (!state || state.phase !== "complete" || !sameFence(state, ctx.f))
        return null;
      return Promise.all(
        ids.map(
          (id) =>
            request(tx.objectStore(ROWS).get(id)) as Promise<
              IndexRow | undefined
            >,
        ),
      );
    });
  const savedKeys = keys.filter((key) => !key.startsWith("play:"));
  const batch = await readPoints(savedKeys);
  if (!batch) return operationFailure("incomplete-or-stale");
  const byKey = new Map(savedKeys.map((key, i) => [key, batch[i]]));
  const playByKey = new Map(ctx.playRows.map((row) => [row.identity, row]));
  const rows: JoinedRow[] = [];
  for (const key of keys) {
    if (key.startsWith("play:")) {
      const row = playByKey.get(key);
      if (!row || row.source !== q.source || !matchesQuery(row, q, row.engine))
        return operationFailure("incomplete-or-stale");
      rows.push(row);
      continue;
    }
    const row = byKey.get(key);
    if (
      !row ||
      row.keyHash !== key ||
      row.source !== q.source ||
      !joinRowShape(row) ||
      suppressed(ctx, row) ||
      !matchesQuery(row, q)
    )
      return operationFailure("incomplete-or-stale");
    rows.push(joinedSaved(row));
  }
  const point = byKey.has(currentHash)
    ? [byKey.get(currentHash)]
    : await readPoints([currentHash]);
  if (!point) return operationFailure("incomplete-or-stale");
  const current = point[0];
  // Read the current key independently even for an empty filtered result.
  // Final fence rejects a failed revision transaction rather than declaring
  // an unknown current review unsaved.
  if (current && (current.keyHash !== currentHash || !joinRowShape(current)))
    return operationFailure("incomplete-or-stale");
  if (!(await joinStillCurrent(db, ctx, signal)))
    return operationFailure("incomplete-or-stale");
  return {
    available: true as const,
    rows,
    currentSaved: !!current,
    currentIdentities: current
      ? [
          ...ctx.playRows
            .filter(
              (r) => r.source === q.source && r.savedKeyHash === currentHash,
            )
            .map((r) => r.identity),
          ...(current.source === q.source && !suppressed(ctx, current)
            ? [currentHash]
            : []),
        ]
      : [],
    snapshot: ctx.snapshot,
  };
}
