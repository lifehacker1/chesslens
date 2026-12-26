/**
 * Isolated v2 experiment. No production app entry point imports this file.
 * Only synthetic browser fixtures call explicitUpgradeForIndexPrototype().
 * Do not activate it on real users until rollout/rollback and parity gates.
 */
import { libraryRows } from "./gameLibrary";
import {
  reviewPositionCount,
  validateSession,
  type SavedGame,
} from "./reviewStorage";
import type { ShadowRow } from "./libraryShadow";

const DB_NAME = "chesslens-reviews";
const GAMES = "games";
const SESSIONS = "sessions";
const REVISION = "library-revision-v1";
const STATE = "library-index-state";
const ROWS = "library-index-metadata";
const LOCATORS = "library-index-locators";
const INDEX = "sourcePlayed";
const CHECKPOINT = "checkpoint";
const PAGE = 30;
type Source = ShadowRow["source"];
type SortKey = ShadowRow["sortKey"];
type Fence = { generation: string; token: string };
export type IndexCheckpoint = Fence & {
  schema: 1;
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
    index.multiEntry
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
  return s?.schema === 1 &&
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
async function fence(tx: IDBTransaction) {
  const [state, revision] = await Promise.all([
    request(tx.objectStore(STATE).get(CHECKPOINT)),
    request(tx.objectStore(SESSIONS).get(REVISION)),
  ]);
  const checkpoint = checkpointOf(state);
  const token = tokenOf(revision);
  return checkpoint && token === checkpoint.token ? checkpoint : null;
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
): Promise<{ row: ShadowRow; locator: Locator }> {
  const row = libraryRows([game], [])[0];
  const updatedAt = game.session.updatedAt,
    source = row.source as Source;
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
      sortKey: [
        source,
        -row.date,
        -(updatedAt || row.date),
        -updatedAt,
        ordinal,
      ],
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
        sessions.put({ kind: REVISION, token }, REVISION);
      }
      const state: IndexCheckpoint = {
        schema: 1,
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
      return game ? project(game, expected.scanned + offset) : null;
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
