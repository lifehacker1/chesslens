/**
 * Diagnostic metadata-only shadow. No app route or legacy writer imports
 * this module. Every read is explicitly NON-authoritative, including after
 * a scan or comparison. An old v1 writer can change records in another DB.
 */
import { libraryRows } from "./gameLibrary";
import {
  readLegacyGameBatch,
  reviewPositionCount,
  type SavedGame,
} from "./reviewStorage";

const DATABASE = "chesslens-library-shadow-v1";
const STATE = "state";
const ROWS = "metadata";
const CHECKPOINT = "checkpoint";
const INDEX = "sourcePlayed";
const PAGE_SIZE = 30;

export type ShadowCheckpoint = {
  schema: 1;
  generation: string;
  revision: number;
  phase: "building" | "scanned" | "dirty";
  after: string | null;
  scanned: number;
  accepted: number;
};

type Source = "Chess.com" | "PGN import" | "ChessLens";
type SortKey = [Source, number, number, number, number];
export type ShadowRow = {
  keyHash: string;
  recordHash: string;
  source: Source;
  ordinal: number;
  title: string;
  players: string;
  opening: string;
  event: string;
  result: string;
  type: string;
  status: string;
  control: string;
  date: number;
  updatedAt: number;
  collections: string[];
  analysisCount: number;
  positionCount: number;
  sortKey: SortKey;
};

export type ShadowCursor = {
  generation: string;
  revision: number;
  key: SortKey;
};

// Reuse one connection per document. Opening/closing per cursor page adds
// avoidable overhead during the opt-in stress scan.
let connection: Promise<IDBDatabase> | undefined;
function open(): Promise<IDBDatabase> {
  if (connection) return connection;
  let abandoned = false;
  const pending = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (abandoned) {
        request.transaction?.abort();
        return;
      }
      const database = request.result;
      database.createObjectStore(STATE);
      const rows = database.createObjectStore(ROWS, { keyPath: "keyHash" });
      rows.createIndex(INDEX, "sortKey", { unique: true });
    };
    request.onsuccess = () => {
      const database = request.result;
      if (abandoned) {
        database.close();
        return;
      }
      const forget = () => {
        if (connection === pending) connection = undefined;
      };
      database.onversionchange = () => {
        database.close();
        forget();
      };
      database.onclose = forget;
      resolve(database);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      abandoned = true;
      reject(new Error("Shadow storage is blocked."));
    };
  });
  connection = pending;
  void pending.catch(() => {
    if (connection === pending) connection = undefined;
  });
  return pending;
}
function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () =>
      reject(tx.error || new Error("Shadow transaction interrupted."));
  });
}
function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function withDatabase<T>(
  operation: (database: IDBDatabase) => Promise<T>,
): Promise<T> {
  // One connection does not extend transaction lifetime. Each batch/page
  // still owns a distinct short transaction, and reload ends the document.
  return operation(await open());
}
function sameCheckpoint(a: ShadowCheckpoint | undefined, b: ShadowCheckpoint) {
  return (
    a?.schema === b.schema &&
    a.generation === b.generation &&
    a.revision === b.revision &&
    a.phase === b.phase &&
    a.after === b.after &&
    a.scanned === b.scanned &&
    a.accepted === b.accepted
  );
}
async function hash(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
async function project(game: SavedGame, ordinal: number): Promise<ShadowRow> {
  // Reuse the legacy saved-only row semantics. Play-session joins are not
  // part of this diagnostic; there is deliberately no visible replacement.
  const row = libraryRows([game], [])[0];
  const updatedAt = game.session.updatedAt;
  const date = row.date;
  const source = row.source as Source;
  const [keyHash, recordHash] = await Promise.all([
    hash(game.id),
    hash(JSON.stringify(game)),
  ]);
  return {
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
    date,
    updatedAt,
    collections: [...(game.collections || [])],
    analysisCount: Object.keys(game.session.evaluations).length,
    positionCount: reviewPositionCount(game.session.pgn),
    // Legacy order: played date, recent update (or date), stable list order
    // by updatedAt, then old primary-key position. No full PGN stored here.
    sortKey: [source, -date, -(updatedAt || date), -updatedAt, ordinal],
  };
}

export async function getShadowCheckpoint(): Promise<ShadowCheckpoint | null> {
  return withDatabase(async (database) => {
    const tx = database.transaction(STATE, "readonly");
    const done = transactionDone(tx);
    const [checkpoint] = await Promise.all([
      result(tx.objectStore(STATE).get(CHECKPOINT)),
      done,
    ]);
    return checkpoint?.schema === 1 ? checkpoint : null;
  });
}

/** Starts a new generation. Clears ONLY the disposable derived store. */
export async function beginShadowBuild(): Promise<ShadowCheckpoint> {
  const checkpoint: ShadowCheckpoint = {
    schema: 1,
    generation: crypto.randomUUID(),
    revision: 0,
    phase: "building",
    after: null,
    scanned: 0,
    accepted: 0,
  };
  await withDatabase(async (database) => {
    const tx = database.transaction([STATE, ROWS], "readwrite");
    const done = transactionDone(tx);
    try {
      tx.objectStore(ROWS).clear();
      tx.objectStore(STATE).put(checkpoint, CHECKPOINT);
    } catch (error) {
      tx.abort();
      await done.catch(() => {});
      throw error;
    }
    await done;
  });
  return checkpoint;
}

// The generation/checkpoint comparison and writes are one transaction in
// the shadow DB. An old in-flight worker cannot commit over a restart.
async function commitBatch(
  expected: ShadowCheckpoint,
  next: ShadowCheckpoint,
  rows: ShadowRow[],
) {
  return withDatabase(async (database) => {
    const tx = database.transaction([STATE, ROWS], "readwrite");
    const state = tx.objectStore(STATE);
    let applied = false;
    let failure: unknown;
    const read = state.get(CHECKPOINT);
    read.onsuccess = () => {
      if (!sameCheckpoint(read.result, expected)) return;
      try {
        const store = tx.objectStore(ROWS);
        for (const row of rows) store.add(row);
        state.put(next, CHECKPOINT);
        applied = true;
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    try {
      await transactionDone(tx);
    } catch (error) {
      throw failure ?? error;
    }
    return applied;
  });
}

/** One bounded explicit step. No timer, automatic startup, or legacy writes. */
export async function stepShadowBuild(
  checkpoint: ShadowCheckpoint,
  limit = 30,
) {
  if (checkpoint.phase !== "building") return { applied: false, checkpoint };
  // Avoid reading legacy for an already superseded caller where possible.
  const current = await getShadowCheckpoint();
  if (!current || !sameCheckpoint(current, checkpoint))
    return { applied: false, checkpoint: current };
  const batch = await readLegacyGameBatch(checkpoint.after, limit);
  const rows = await Promise.all(
    batch.games.map(({ game, offset }) =>
      project(game, checkpoint.scanned + offset),
    ),
  );
  const next: ShadowCheckpoint = {
    ...checkpoint,
    revision: checkpoint.revision + 1,
    phase: batch.exhausted ? "scanned" : "building",
    after: batch.after,
    scanned: checkpoint.scanned + batch.scanned,
    accepted: checkpoint.accepted + rows.length,
  };
  const applied = await commitBatch(checkpoint, next, rows);
  return { applied, checkpoint: applied ? next : await getShadowCheckpoint() };
}

/**
 * Explicit coordinator invalidation. Not wired into old writers: they can
 * still bypass it. A failure to mark dirty never grants authoritative use.
 */
export async function invalidateShadow() {
  const prior = await getShadowCheckpoint();
  if (!prior) return false;
  return commitBatch(
    prior,
    { ...prior, revision: prior.revision + 1, phase: "dirty" },
    [],
  );
}

type Preview =
  | {
      authoritative: false;
      available: false;
      reason: "not-scanned" | "stale-cursor";
      rows: [];
      cursor: null;
      readRows: 0;
    }
  | {
      authoritative: false;
      available: true;
      rows: ShadowRow[];
      cursor: ShadowCursor | null;
      readRows: number;
    };

/** Diagnostic indexed page: at most 30 summaries plus one lookahead row. */
export async function readShadowPreview(
  source: Source,
  cursor: ShadowCursor | null = null,
): Promise<Preview> {
  return withDatabase(
    (database) =>
      new Promise((resolve, reject) => {
        const tx = database.transaction([STATE, ROWS], "readonly");
        const state = tx.objectStore(STATE).get(CHECKPOINT);
        let output: Preview = {
          authoritative: false,
          available: false,
          reason: "not-scanned",
          rows: [],
          cursor: null,
          readRows: 0,
        };
        state.onsuccess = () => {
          const checkpoint = state.result as ShadowCheckpoint | undefined;
          if (checkpoint?.schema !== 1 || checkpoint.phase !== "scanned")
            return;
          if (
            cursor &&
            (cursor.generation !== checkpoint.generation ||
              cursor.revision !== checkpoint.revision ||
              cursor.key[0] !== source)
          ) {
            output = {
              authoritative: false,
              available: false,
              reason: "stale-cursor",
              rows: [],
              cursor: null,
              readRows: 0,
            };
            return;
          }
          const rows: ShadowRow[] = [];
          const range = IDBKeyRange.bound(
            cursor?.key ?? [source],
            [source, []],
            !!cursor,
            true,
          );
          const request = tx.objectStore(ROWS).index(INDEX).openCursor(range);
          request.onsuccess = () => {
            const entry = request.result;
            if (entry && rows.length < PAGE_SIZE) {
              rows.push(entry.value);
              entry.continue();
              return;
            }
            output = {
              authoritative: false,
              available: true,
              rows,
              cursor: entry
                ? {
                    generation: checkpoint.generation,
                    revision: checkpoint.revision,
                    key: rows.at(-1)!.sortKey,
                  }
                : null,
              readRows: rows.length + (entry ? 1 : 0),
            };
          };
        };
        tx.oncomplete = () => resolve(output);
        tx.onerror = tx.onabort = () =>
          reject(tx.error || new Error("Shadow read interrupted."));
      }),
  );
}

/** Observational comparison only; never certifies freshness across DBs. */
export async function compareShadowToLegacy() {
  const expected = await getShadowCheckpoint();
  if (!expected || expected.phase !== "scanned")
    return { matched: false, authoritative: false as const, compared: 0 };
  let after: string | null = null,
    scanned = 0,
    compared = 0;
  let matched = true;
  do {
    const batch = await readLegacyGameBatch(after);
    const rows = await Promise.all(
      batch.games.map(({ game, offset }) => project(game, scanned + offset)),
    );
    const equal = await withDatabase(async (database) => {
      const tx = database.transaction([STATE, ROWS], "readonly");
      const done = transactionDone(tx);
      const state = result(tx.objectStore(STATE).get(CHECKPOINT));
      const store = tx.objectStore(ROWS);
      const count = result(store.count());
      const actual = Promise.all(
        rows.map((row) => result(store.get(row.keyHash))),
      );
      const [checkpoint, size, values] = await Promise.all([
        state,
        count,
        actual,
        done,
      ]);
      return (
        sameCheckpoint(checkpoint, expected) &&
        size === expected.accepted &&
        rows.every(
          (row, i) => JSON.stringify(row) === JSON.stringify(values[i]),
        )
      );
    });
    scanned += batch.scanned;
    compared += rows.length;
    after = batch.after;
    if (!equal) {
      matched = false;
      break;
    }
    if (batch.exhausted) break;
  } while (true);
  const current = await getShadowCheckpoint();
  matched =
    matched &&
    !!current &&
    sameCheckpoint(current, expected) &&
    scanned === expected.scanned &&
    compared === expected.accepted;
  if (!matched)
    await commitBatch(
      expected,
      { ...expected, revision: expected.revision + 1, phase: "dirty" },
      [],
    );
  return { matched, authoritative: false as const, compared };
}
