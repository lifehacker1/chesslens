import { LIBRARY_REVISION, nextRevision } from "./libraryRevisionJournal";
import { Chess } from "chess.js";
import { parseGame, type Evaluation } from "./game";
import { defaultOptions, type AnalysisOptions } from "./engine";
import type { MobileView } from "./MobileShell";
import type { CaptureLedger } from "./material";

const SETTINGS = "chesslens-analysis-v1";
const CHECKPOINT = "chesslens-review-checkpoint-v1";

export const REVIEW_VERSION = 1;
export interface ReviewSession {
  version: 1;
  pgn: string;
  ply: number;
  flipped: boolean;
  view: MobileView;
  source: "pgn" | "chesscom";
  options: AnalysisOptions;
  evaluations: Record<number, Evaluation>;
  running: boolean;
  updatedAt: number;
  branch: string | null;
  branchMove: { from: string; to: string } | null;
  branchCaptures: CaptureLedger | null;
  betterMovesOpen: boolean;
  alternativeCursor?: { best: string; step: number };
  filters?: { speed: string; result: string; search: string };
  sessionType?: "new-game" | "position-practice";
  practiceSourceLabel?: string;
}
export interface SavedGame {
  id: string;
  name: string;
  collections?: string[];
  sourceUrl?: string;
  playedAt?: number;
  timeClass?: string;
  downloadOnly?: boolean;
  session: ReviewSession;
}
export function validOptions(value: unknown): AnalysisOptions {
  const v = value as AnalysisOptions | null;
  if (
    !v ||
    ![v.depth, v.movetime, v.hash, v.multiPV].every(Number.isFinite) ||
    v.depth < 1 ||
    v.depth > 64 ||
    v.movetime < 1 ||
    v.movetime > 120000 ||
    v.hash < 1 ||
    v.hash > 1024 ||
    v.multiPV < 1 ||
    v.multiPV > 10 ||
    typeof v.engine?.id !== "string" ||
    typeof v.engine?.name !== "string" ||
    typeof v.engine?.url !== "string"
  )
    return defaultOptions;
  return {
    ...v,
    cpuMode:
      v.cpuMode === "balanced" || v.cpuMode === "maximum"
        ? v.cpuMode
        : "single",
  };
}
export function sameOptions(a: AnalysisOptions, b: AnalysisOptions) {
  return (
    a.engine.id === b.engine.id &&
    a.engine.url === b.engine.url &&
    a.depth === b.depth &&
    a.movetime === b.movetime &&
    a.hash === b.hash &&
    a.multiPV === b.multiPV
  );
}
export function readAnalysisSettings() {
  try {
    return validOptions(JSON.parse(localStorage.getItem(SETTINGS) || "null"));
  } catch {
    return defaultOptions;
  }
}
export function writeAnalysisSettings(options: AnalysisOptions) {
  localStorage.setItem(SETTINGS, JSON.stringify(options));
}
export function canonicalPgn(pgn: string) {
  const chess = new Chess();
  chess.loadPgn(pgn);
  return chess.pgn();
}
// Cache only immutable PGN metadata, never mutable or unvalidated session data.
const gameShapes = new Map<string, { positions: number; moves: number }>();
let shapeCharacters = 0;
function sessionGameShape(pgn: string) {
  const cached = gameShapes.get(pgn);
  if (cached) return cached;
  const game = parseGame(pgn),
    shape = { positions: game.fens.length, moves: game.moves.length };
  if (pgn.length <= 1_000_000) {
    while (
      gameShapes.size &&
      (gameShapes.size >= 2000 || shapeCharacters + pgn.length > 1_000_000)
    ) {
      const oldest = gameShapes.keys().next().value!;
      shapeCharacters -= oldest.length;
      gameShapes.delete(oldest);
    }
    gameShapes.set(pgn, shape);
    shapeCharacters += pgn.length;
  }
  return shape;
}
export const reviewPositionCount = (pgn: string) =>
  sessionGameShape(pgn).positions;
export function validateSession(value: unknown): ReviewSession | null {
  try {
    const s = value as ReviewSession;
    if (
      !s ||
      s.version !== REVIEW_VERSION ||
      typeof s.pgn !== "string" ||
      s.pgn.length > 1000000
    )
      return null;
    const game = sessionGameShape(s.pgn);
    const options = validOptions(s.options);
    const evaluations: Record<number, Evaluation> = {};
    const validLine = (e: Evaluation) =>
      e &&
      Number.isFinite(e.cp) &&
      Number.isFinite(e.depth) &&
      typeof e.best === "string" &&
      (e.mate === undefined || Number.isFinite(e.mate)) &&
      (e.pv === undefined ||
        (Array.isArray(e.pv) && e.pv.every((m) => typeof m === "string")));
    for (const [key, e] of Object.entries(s.evaluations || {})) {
      const i = Number(key);
      if (
        Number.isInteger(i) &&
        i >= 0 &&
        i < game.positions &&
        validLine(e) &&
        (e.lines === undefined ||
          (Array.isArray(e.lines) && e.lines.every(validLine)))
      )
        evaluations[i] = e;
    }
    let branch: string | null = null;
    if (s.branch) {
      try {
        branch = new Chess(s.branch).fen();
      } catch {}
    }
    const {
      sessionType: rawSessionType,
      practiceSourceLabel: rawPracticeLabel,
      ...rest
    } = s;
    return {
      ...rest,
      ...(rawSessionType === "new-game" ||
      rawSessionType === "position-practice"
        ? { sessionType: rawSessionType }
        : {}),
      ...(typeof rawPracticeLabel === "string" &&
      rawPracticeLabel.trim().length > 0 &&
      rawPracticeLabel.length <= 240
        ? { practiceSourceLabel: rawPracticeLabel }
        : {}),
      filters: {
        speed: typeof s.filters?.speed === "string" ? s.filters.speed : "all",
        result:
          typeof s.filters?.result === "string" ? s.filters.result : "all",
        search: typeof s.filters?.search === "string" ? s.filters.search : "",
      },
      options,
      evaluations,
      ply: Number.isInteger(s.ply)
        ? Math.max(0, Math.min(s.ply, game.moves))
        : 0,
      flipped: s.flipped === true,
      running: s.running === true,
      view: [
        "review",
        "games",
        "insights",
        "patterns",
        "learn",
        "settings",
        "play",
        "more",
      ].includes(s.view)
        ? s.view
        : "review",
      source: s.source === "chesscom" ? "chesscom" : "pgn",
      updatedAt: Number.isFinite(s.updatedAt) ? s.updatedAt : 0,
      branch,
      branchMove:
        branch &&
        /^[a-h][1-8]$/.test(s.branchMove?.from || "") &&
        /^[a-h][1-8]$/.test(s.branchMove?.to || "")
          ? s.branchMove
          : null,
      branchCaptures:
        branch &&
        s.branchCaptures &&
        [s.branchCaptures.w, s.branchCaptures.b].every(
          (pieces) =>
            Array.isArray(pieces) &&
            pieces.every((p) => ["p", "n", "b", "r", "q"].includes(p)),
        )
          ? s.branchCaptures
          : null,
      betterMovesOpen: s.betterMovesOpen === true,
      alternativeCursor:
        typeof s.alternativeCursor?.best === "string" &&
        Number.isInteger(s.alternativeCursor.step) &&
        s.alternativeCursor.step >= 0
          ? s.alternativeCursor
          : undefined,
    };
  } catch {
    return null;
  }
}
// The original stores must remain readable during an additive migration.
// This release creates v1 only in a fresh browser; it never upgrades an
// existing database. Version 2 is reserved for a compatible additive
// layout. Unreviewed newer versions or incompatible store shapes fail
// closed, rather than guessing how to write to them.
let database: Promise<IDBDatabase> | undefined;
function db(): Promise<IDBDatabase> {
  if (database) return database;
  let abandoned = false;
  const pending = new Promise<IDBDatabase>((resolve, reject) => {
    // Omitting the version opens the existing version (or creates v1).
    const request = indexedDB.open("chesslens-reviews");
    request.onupgradeneeded = (event) => {
      if (abandoned || event.oldVersion !== 0) {
        request.transaction?.abort();
        return;
      }
      request.result.createObjectStore("sessions");
      request.result.createObjectStore("games", { keyPath: "id" });
    };
    request.onsuccess = () => {
      const connection = request.result;
      if (abandoned) {
        connection.close();
        return;
      }
      const forget = () => {
        // A late event from an obsolete connection cannot clear a new one.
        if (database === pending) database = undefined;
      };
      connection.onversionchange = () => {
        connection.close();
        forget();
      };
      connection.onclose = forget;
      try {
        if (connection.version !== 1 && connection.version !== 2)
          throw new Error("Unsupported review storage version.");
        // No records are fetched or changed by this compatibility probe.
        const probe = connection.transaction(["sessions", "games"], "readonly");
        const sessions = probe.objectStore("sessions");
        const games = probe.objectStore("games");
        if (
          sessions.keyPath !== null ||
          sessions.autoIncrement ||
          games.keyPath !== "id" ||
          games.autoIncrement
        )
          throw new Error("Incompatible review storage layout.");
        resolve(connection);
      } catch (error) {
        connection.close();
        reject(error);
      }
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      abandoned = true;
      reject(new Error("Close other ChessLens tabs to enable saved reviews."));
    };
  });
  database = pending;
  // Opening can fail transiently (including a synchronous security error).
  // The next explicit user/app read can retry; never replay a write whose
  // transaction may have started.
  void pending.catch(() => {
    if (database === pending) database = undefined;
  });
  return pending;
}
/**
 * One private opaque token per committed library change, atomically with
 * the game mutation. A future same-DB index can reject a stale generation;
 * a missing or corrupt token means it cannot certify freshness.
 * This single sessions record is neither a review nor an analysis cache.
 */
function markLibraryRevision(tx: IDBTransaction, key?: string) {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const sessions = tx.objectStore("sessions");
  // Explicit experimental layout only. Legacy v1 and other additive
  // layouts keep their exact old marker and do not read a journal.
  if (
    key !== undefined &&
    tx.db.version === 2 &&
    [
      "library-index-state",
      "library-index-metadata",
      "library-index-locators",
    ].every((name) => tx.db.objectStoreNames.contains(name))
  ) {
    const prior = sessions.get(LIBRARY_REVISION);
    prior.onsuccess = () => {
      try {
        sessions.put(nextRevision(prior.result, token, key), LIBRARY_REVISION);
      } catch {
        tx.abort();
      }
    };
  } else {
    sessions.put({ kind: LIBRARY_REVISION, token }, LIBRARY_REVISION);
  }
}
export async function readLibraryRevision(): Promise<string | null> {
  const value = await transact("sessions", "readonly", (store) =>
    store.get(LIBRARY_REVISION),
  );
  return value?.kind === LIBRARY_REVISION &&
    typeof value.token === "string" &&
    /^[0-9a-f]{32}$/.test(value.token)
    ? value.token
    : null;
}
async function transact<T>(
  store: string,
  mode: IDBTransactionMode,
  operation: (s: IDBObjectStore) => IDBRequest<T>,
  pointKey?: string,
): Promise<T> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const libraryWrite = store === "games" && mode === "readwrite";
    const tx = database.transaction(
      libraryWrite ? ["games", "sessions"] : store,
      mode,
    );
    let request: IDBRequest<T>;
    try {
      request = operation(tx.objectStore(store));
      if (libraryWrite) markLibraryRevision(tx, pointKey);
    } catch (error) {
      tx.abort();
      reject(error);
      return;
    }
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
export function checkpoint(session: ReviewSession) {
  // A synchronous, small recovery record survives page termination. Analysis lives in IndexedDB.
  const prior = localStorage.getItem(CHECKPOINT);
  if (prior) {
    try {
      if (JSON.parse(prior).updatedAt > session.updatedAt) return;
    } catch {}
  }
  localStorage.setItem(
    CHECKPOINT,
    JSON.stringify({ ...session, evaluations: {} }),
  );
}
export async function persistReview(session: ReviewSession) {
  const database = await db();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction("sessions", "readwrite");
    const store = tx.objectStore("sessions");
    const get = store.get("active");
    get.onsuccess = () => {
      const previous = validateSession(get.result);
      if (previous && previous.updatedAt > session.updatedAt) return;
      if (previous && previous.pgn !== session.pgn)
        store.put(previous, "previous");
      store.put(session, "active");
    };
    tx.oncomplete = () => {
      resolve();
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
export async function loadReview(): Promise<{
  session: ReviewSession | null;
  warning: string;
}> {
  let session: ReviewSession | null = null;
  let warning = "";
  try {
    const raw = await transact("sessions", "readonly", (store) =>
      store.get("active"),
    );
    session = validateSession(raw);
    if (raw && !session) {
      session = validateSession(
        await transact("sessions", "readonly", (store) =>
          store.get("previous"),
        ),
      );
      warning = session
        ? "Recovered your previous review because the latest record could not be read."
        : "The saved review could not be read. Your saved games have not been deleted.";
    }
  } catch {
    warning =
      "Review storage is unavailable. This browser may not retain analysis or saved games.";
  }
  try {
    const raw = localStorage.getItem(CHECKPOINT);
    const latest = validateSession(raw ? JSON.parse(raw) : null);
    if (latest && (!session || latest.updatedAt > session.updatedAt)) {
      if (
        session &&
        canonicalPgn(session.pgn) === canonicalPgn(latest.pgn) &&
        sameOptions(session.options, latest.options)
      )
        latest.evaluations = session.evaluations;
      session = latest;
    }
  } catch {
    warning ||= "The recovery checkpoint could not be read.";
  }
  if (session) {
    try {
      const saved = await loadGameAnalysis(session.pgn, session.options);
      session.evaluations = { ...saved, ...session.evaluations };
    } catch {
      /* Existing review remains available when the cache cannot be read. */
    }
  }
  return { session, warning };
}
/** Read the latest record before opening a card whose display may be debounced. */
export async function getSavedGame(id: string): Promise<SavedGame | null> {
  const game = (await transact("games", "readonly", (store) =>
    store.get(id),
  )) as SavedGame | undefined;
  const session = game && validateSession(game.session);
  return game && session && typeof game.name === "string"
    ? { ...game, session }
    : null;
}
/** Latest-sync lookup with the legacy list ordering, without retaining the
 * library or replaying unrelated PGNs. One readonly cursor still visits all
 * raw values (there is no URL index in v1); ties keep the first primary key. */
export async function findLatestSavedGame(
  id: string,
  sourceUrl: string,
  signal: AbortSignal,
): Promise<SavedGame | null> {
  signal.throwIfAborted();
  const database = await db();
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const tx = database.transaction("games", "readonly");
    let best: SavedGame | null = null;
    const cancel = () => {
      try {
        tx.abort();
      } catch {
        // A transaction already completing cannot be aborted.
      }
    };
    const cleanup = () => signal.removeEventListener("abort", cancel);
    tx.oncomplete = () => {
      cleanup();
      if (signal.aborted) reject(signal.reason);
      else resolve(best);
    };
    tx.onabort = () => {
      cleanup();
      reject(signal.aborted ? signal.reason : tx.error);
    };
    signal.addEventListener("abort", cancel, { once: true });
    try {
      const request = tx.objectStore("games").openCursor();
      request.onsuccess = () => {
        try {
          signal.throwIfAborted();
          const cursor = request.result;
          if (!cursor) return;
          const game = cursor.value as SavedGame;
          if (
            (game.sourceUrl === sourceUrl || game.id === id) &&
            typeof game.name === "string"
          ) {
            const session = validateSession(game.session);
            if (
              session &&
              (!best || session.updatedAt > best.session.updatedAt)
            )
              best = { ...game, session };
          }
          signal.throwIfAborted();
          cursor.continue();
        } catch (error) {
          cleanup();
          cancel();
          reject(error);
        }
      };
    } catch (error) {
      cleanup();
      cancel();
      reject(error);
    }
  });
}
/** Snapshot only the valid members of one collection, in legacy newest-first
 * order. The v1 cursor still visits raw values; no PGNs/evaluations escape
 * the cursor except the canonical PGN keys of matching games. */
export async function listCollectionGameIds(
  collection: string,
  signal: AbortSignal,
): Promise<string[]> {
  signal.throwIfAborted();
  const database = await db();
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const tx = database.transaction("games", "readonly");
    const members: { id: string; updatedAt: number }[] = [];
    const cancel = () => {
      try {
        tx.abort();
      } catch {
        // Already completing.
      }
    };
    const cleanup = () => signal.removeEventListener("abort", cancel);
    tx.oncomplete = () => {
      cleanup();
      if (signal.aborted) reject(signal.reason);
      else
        resolve(
          members.sort((a, b) => b.updatedAt - a.updatedAt).map((g) => g.id),
        );
    };
    tx.onabort = () => {
      cleanup();
      reject(signal.aborted ? signal.reason : tx.error);
    };
    signal.addEventListener("abort", cancel, { once: true });
    try {
      const request = tx.objectStore("games").openCursor();
      request.onsuccess = () => {
        try {
          signal.throwIfAborted();
          const cursor = request.result;
          if (!cursor) return;
          const game = cursor.value as SavedGame;
          if (
            typeof game?.name === "string" &&
            typeof game.id === "string" &&
            Array.isArray(game.collections) &&
            game.collections.includes(collection)
          ) {
            const session = validateSession(game.session);
            if (session)
              members.push({ id: game.id, updatedAt: session.updatedAt });
          }
          cursor.continue();
        } catch (error) {
          cleanup();
          cancel();
          reject(error);
        }
      };
    } catch (error) {
      cleanup();
      cancel();
      reject(error);
    }
  });
}
/** Snapshot URL candidates without holding their PGNs/evaluations. The old
 * newest-first list overwrote duplicate URLs with the oldest valid record;
 * on timestamp ties the last primary key won. Keep all candidate keys in
 * that order so an unreadable candidate can be skipped when it is selected.
 * Only the selected records need session validation. */
export async function listArchiveUrlLocators(
  signal: AbortSignal,
): Promise<Map<string, string[]>> {
  signal.throwIfAborted();
  const database = await db();
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const tx = database.transaction("games", "readonly");
    const candidates = new Map<string, { id: string; updatedAt: number }[]>();
    const cancel = () => {
      try {
        tx.abort();
      } catch {
        // Already completing.
      }
    };
    const cleanup = () => signal.removeEventListener("abort", cancel);
    tx.oncomplete = () => {
      cleanup();
      if (signal.aborted) {
        reject(signal.reason);
        return;
      }
      resolve(
        new Map(
          Array.from(candidates, ([url, rows]) => [
            url,
            rows
              .reverse()
              .sort((a, b) => a.updatedAt - b.updatedAt)
              .map((row) => row.id),
          ]),
        ),
      );
    };
    tx.onabort = () => {
      cleanup();
      reject(signal.aborted ? signal.reason : tx.error);
    };
    signal.addEventListener("abort", cancel, { once: true });
    try {
      const request = tx.objectStore("games").openCursor();
      request.onsuccess = () => {
        try {
          signal.throwIfAborted();
          const cursor = request.result;
          if (!cursor) return;
          const game = cursor.value as SavedGame;
          if (
            typeof game?.sourceUrl === "string" &&
            game.sourceUrl &&
            typeof game.name === "string" &&
            typeof game.id === "string" &&
            game.id === cursor.primaryKey
          ) {
            const rows = candidates.get(game.sourceUrl) || [];
            const updatedAt = game.session?.updatedAt;
            rows.push({
              id: game.id,
              updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0,
            });
            candidates.set(game.sourceUrl, rows);
          }
          cursor.continue();
        } catch (error) {
          cleanup();
          cancel();
          reject(error);
        }
      };
    } catch (error) {
      cleanup();
      cancel();
      reject(error);
    }
  });
}
/** Storage accounting only: counts raw records, including any unreadable
 * records, without materializing PGNs, evaluations or keys. The Games library
 * still validates sessions using its own reader. */
export async function countSavedGameRecords(): Promise<number> {
  return transact("games", "readonly", (store) => store.count());
}
export async function listSavedGames(): Promise<SavedGame[]> {
  const games = (await transact("games", "readonly", (s) =>
    s.getAll(),
  )) as SavedGame[];
  const valid: SavedGame[] = [];
  for (let i = 0; i < games.length; i++) {
    const g = games[i];
    const session = validateSession(g.session);
    if (session && typeof g.name === "string") valid.push({ ...g, session });
    if (i % 25 === 24) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return valid.sort((a, b) => b.session.updatedAt - a.session.updatedAt);
}
/**
 * Experimental shadow-index input: read at most 30 legacy records per
 * transaction, in primary-key order. This does not change v1 or the
 * authoritative library reader. Invalid records consume a cursor position.
 */
export async function readLegacyGameBatch(after: string | null, limit = 30) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 30)
    throw new Error("Legacy scan batch must contain 1–30 records.");
  const database = await db();
  const raw: { key: string; value: SavedGame }[] = [];
  let exhausted = false;
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction("games", "readonly");
    const request = tx
      .objectStore("games")
      .openCursor(
        after === null ? undefined : IDBKeyRange.lowerBound(after, true),
      );
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        exhausted = true;
        return;
      }
      // The old schema uses canonical PGN strings. Never silently index an
      // unsupported key as a different identity.
      if (typeof cursor.primaryKey !== "string") {
        reject(new Error("Unsupported legacy game key."));
        tx.abort();
        return;
      }
      raw.push({ key: cursor.primaryKey, value: cursor.value });
      if (raw.length < limit) cursor.continue();
    };
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () =>
      reject(tx.error || new Error("Legacy scan interrupted."));
  });
  const games: { offset: number; game: SavedGame }[] = [];
  for (const [offset, entry] of raw.entries()) {
    const g = entry.value;
    const session = validateSession(g?.session);
    if (session && typeof g.name === "string") {
      if (g.id !== entry.key) throw new Error("Legacy game key mismatch.");
      games.push({ offset, game: { ...g, session } });
    }
  }
  return {
    games,
    scanned: raw.length,
    after: raw.at(-1)?.key ?? after,
    exhausted,
  };
}
/** Read, merge and write in one transaction, including across browser tabs. */
async function mutateSavedGame(
  id: string,
  update: (existing: SavedGame | undefined) => SavedGame | null | undefined,
) {
  const database = await db();
  let changed = false;
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(["games", "sessions"], "readwrite");
    const store = tx.objectStore("games");
    const request = store.get(id);
    request.onsuccess = () => {
      try {
        const next = update(request.result);
        if (next === undefined) return;
        if (next === null) store.delete(id);
        else store.put(next);
        // Only the explicit experimental v2 layout retains point keys.
        // Its ranked repair can now prove new insertions; v1 still writes
        // exactly the compact token without reading or retaining the journal.
        markLibraryRevision(tx, id);
        changed = true;
      } catch (error) {
        tx.abort();
        reject(error);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () =>
      reject(tx.error || new Error("Saving the game was interrupted."));
  });
  if (changed) libraryChanged();
}
export async function saveGame(
  session: ReviewSession,
  name?: string,
  metadata?: Partial<Omit<SavedGame, "id" | "session" | "name">>,
) {
  const id = canonicalPgn(session.pgn);
  const headers = parseGame(session.pgn).headers;
  await mutateSavedGame(id, (existing) => ({
    ...existing,
    ...metadata,
    id,
    collections: [
      ...new Set([
        ...(existing?.collections || []),
        ...(metadata?.collections || []),
      ]),
    ],
    // Automatic checkpoints cannot undo a user's decision to keep a game.
    downloadOnly:
      existing?.downloadOnly === false || !metadata
        ? false
        : (metadata.downloadOnly ?? existing?.downloadOnly ?? false),
    name:
      name ||
      existing?.name ||
      [headers.White || "White", "vs", headers.Black || "Black"].join(" "),
    session: existing ? mergeSavedAnalysis(existing.session, session) : session,
  }));
}
/** Resolve a download's selected URL locator, or upsert its exact canonical
 * PGN. A stale/invalid URL candidate is a no-op, not permission to recreate
 * that record. Validate and recheck in the same original-store transaction;
 * the archive only changes metadata, never an existing review session. */
export async function saveArchiveDownload(
  incoming: ReviewSession,
  metadata: Pick<
    SavedGame,
    "collections" | "sourceUrl" | "playedAt" | "timeClass"
  >,
  signal: AbortSignal,
  locator?: { id: string; expectedUrl: string },
): Promise<string | null> {
  const id = locator?.id ?? canonicalPgn(incoming.pgn);
  let written = false;
  signal.throwIfAborted();
  await mutateSavedGame(id, (existing) => {
    signal.throwIfAborted();
    if (locator && (!existing || existing.sourceUrl !== locator.expectedUrl))
      return undefined;
    const current = existing && validateSession(existing.session);
    if (
      existing &&
      (!current ||
        typeof existing.name !== "string" ||
        canonicalPgn(current.pgn) !== id)
    ) {
      if (locator) return undefined;
      // A corrupt record at the canonical key requires explicit recovery;
      // do not replace it merely because an archive was downloaded again.
      throw new Error(
        "A saved game with this identity needs recovery before downloading.",
      );
    }
    const session = existing?.session ?? incoming;
    const headers = parseGame(session.pgn).headers;
    written = true;
    return {
      ...existing,
      ...metadata,
      id,
      name:
        existing?.name ||
        [headers.White || "White", "vs", headers.Black || "Black"].join(" "),
      collections: [
        ...new Set([
          ...(existing?.collections || []),
          ...(metadata.collections || []),
        ]),
      ],
      downloadOnly: existing ? existing.downloadOnly === true : true,
      session,
    };
  });
  return written ? id : null;
}
let libraryChannel: BroadcastChannel | undefined;
try {
  if (
    typeof window !== "undefined" &&
    typeof BroadcastChannel !== "undefined"
  ) {
    libraryChannel = new BroadcastChannel("chesslens-library-v1");
    libraryChannel.onmessage = () =>
      window.dispatchEvent(new Event("chesslens-library-changed"));
  }
} catch {
  /* Same-tab storage still works without cross-tab messaging. */
}
export function libraryChanged() {
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event("chesslens-library-changed"));
  libraryChannel?.postMessage("changed");
}
export async function removeGameCollection(id: string, collection: string) {
  await mutateSavedGame(id, (existing) => {
    if (!existing || !existing.collections?.includes(collection)) return;
    const collections = existing.collections.filter((c) => c !== collection);
    return existing.downloadOnly && !collections.length
      ? null
      : { ...existing, collections };
  });
}
export async function replaceSavedGame(game: SavedGame) {
  await mutateSavedGame(game.id, (existing) =>
    existing
      ? {
          ...game,
          ...existing,
          collections: [
            ...new Set([
              ...(game.collections || []),
              ...(existing.collections || []),
            ]),
          ],
          session: mergeSavedAnalysis(existing.session, game.session),
        }
      : game,
  );
}
export function mergeSavedAnalysis(
  previous: ReviewSession,
  incoming: ReviewSession,
): ReviewSession {
  const latest = previous.updatedAt > incoming.updatedAt ? previous : incoming;
  const sessionType =
    latest.sessionType ?? previous.sessionType ?? incoming.sessionType;
  const practiceSourceLabel =
    latest.practiceSourceLabel ??
    previous.practiceSourceLabel ??
    incoming.practiceSourceLabel;
  const provenance = {
    ...(sessionType ? { sessionType } : {}),
    ...(practiceSourceLabel ? { practiceSourceLabel } : {}),
  };
  if (!sameOptions(previous.options, incoming.options))
    return { ...latest, ...provenance };
  const evaluations = { ...previous.evaluations };
  for (const [key, value] of Object.entries(incoming.evaluations)) {
    const i = Number(key);
    if (
      !evaluations[i] ||
      value.depth > evaluations[i].depth ||
      (value.depth === evaluations[i].depth &&
        incoming.updatedAt >= previous.updatedAt)
    )
      evaluations[i] = value;
  }
  return { ...latest, ...provenance, evaluations };
}
/** An in-flight collection analysis must never recreate a removed game or
 * put it back in a collection. Keep the current card and board state; merge
 * only the analysis from this checkpoint in the same guarded transaction. */
export async function saveCollectionAnalysis(
  id: string,
  collection: string,
  session: ReviewSession,
): Promise<boolean> {
  if (canonicalPgn(session.pgn) !== id)
    throw new Error("Collection game identity changed.");
  let saved = false;
  await mutateSavedGame(id, (existing) => {
    if (!existing?.collections?.includes(collection)) return undefined;
    const current = validateSession(existing.session);
    if (!current || canonicalPgn(current.pgn) !== id) return undefined;
    saved = true;
    return {
      ...existing,
      session: mergeSavedAnalysis(current, {
        ...current,
        options: session.options,
        evaluations: session.evaluations,
        running: false,
        updatedAt: session.updatedAt,
      }),
    };
  });
  return saved;
}
export async function updateSavedGame(session: ReviewSession) {
  await mutateSavedGame(canonicalPgn(session.pgn), (existing) =>
    existing
      ? {
          ...existing,
          session: mergeSavedAnalysis(existing.session, session),
        }
      : undefined,
  );
}
export async function deleteSavedGame(id: string) {
  await transact("games", "readwrite", (s) => s.delete(id), id);
  libraryChanged();
}
export function exportPgn(session: ReviewSession) {
  const url = URL.createObjectURL(
    new Blob([session.pgn], { type: "application/x-chess-pgn" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "chesslens-game.pgn";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function clearSavedGames() {
  await transact("games", "readwrite", (s) => s.clear());
  libraryChanged();
}

export function analysisKey(pgn: string, options: AnalysisOptions) {
  return (
    "analysis-v1:" +
    JSON.stringify([
      parseGame(pgn).fens,
      options.engine.id,
      options.engine.url,
      options.depth,
      options.movetime,
      options.hash,
      options.multiPV,
    ])
  );
}
export async function loadGameAnalysis(
  pgn: string,
  options: AnalysisOptions,
): Promise<Record<number, Evaluation>> {
  const cached = validateSession(
    await transact("sessions", "readonly", (s) =>
      s.get(analysisKey(pgn, options)),
    ),
  );
  if (cached && sameOptions(cached.options, options)) return cached.evaluations;
  for (const key of ["active", "previous"]) {
    const recent = validateSession(
      await transact("sessions", "readonly", (s) => s.get(key)),
    );
    if (
      recent &&
      sameOptions(recent.options, options) &&
      analysisKey(recent.pgn, options) === analysisKey(pgn, options) &&
      Object.keys(recent.evaluations).length
    )
      return recent.evaluations;
  }
  const saved = (await transact("games", "readonly", (s) =>
    s.get(canonicalPgn(pgn)),
  )) as SavedGame | undefined;
  const session = validateSession(saved?.session);
  return session && sameOptions(session.options, options)
    ? session.evaluations
    : {};
}
/** Cache is keyed by positions and engine settings, not game metadata. Keep
 * stronger per-ply evaluations, using the same equal-depth timestamp rule as
 * Saved reviews. Importing an older review must not make the entry older. */
export function mergeCachedAnalysis(
  previous: ReviewSession | null | undefined,
  incoming: ReviewSession,
) {
  const compatible =
    previous &&
    sameOptions(previous.options, incoming.options) &&
    analysisKey(previous.pgn, previous.options) ===
      analysisKey(incoming.pgn, incoming.options)
      ? previous
      : undefined;
  return {
    ...incoming,
    analysisCache: true as const,
    updatedAt: compatible
      ? Math.max(compatible.updatedAt, incoming.updatedAt)
      : incoming.updatedAt,
    evaluations: compatible
      ? mergeSavedAnalysis(compatible, incoming).evaluations
      : incoming.evaluations,
  };
}

// Existing cache retention order: most recent first, equal timestamps in
// ascending IndexedDB key order. Keep only top limit key/time metadata and
// release each cursor value before the next; never collect entire sessions.
// A malformed or mismatched cache key is left alone (fail safe).
function trimAnalysisCacheStore(
  store: IDBObjectStore,
  limit: number,
  fail: (error: unknown) => void,
) {
  const keep: { key: string; updatedAt: number }[] = [];
  const prefix = "analysis-v1:";
  const scan = store.openCursor(IDBKeyRange.bound(prefix, prefix + "\uffff"));
  scan.onerror = () => fail(scan.error);
  scan.onsuccess = () => {
    try {
      const cursor = scan.result;
      if (!cursor) return;
      const key = cursor.primaryKey,
        value = cursor.value;
      if (typeof key === "string" && value?.analysisCache === true) {
        let valid = false;
        try {
          valid =
            Number.isFinite(value.updatedAt) &&
            analysisKey(value.pgn, value.options) === key;
        } catch {
          /* Unknown cache row: preserve it. */
        }
        if (valid) {
          const index = keep.findIndex(
            (row) => row.updatedAt < value.updatedAt,
          );
          // Cursor order already resolves timestamp ties by ascending key.
          if (index === -1 && keep.length >= limit) cursor.delete();
          else {
            keep.splice(index === -1 ? keep.length : index, 0, {
              key,
              updatedAt: value.updatedAt,
            });
            if (keep.length > limit) {
              const expired = keep.pop()!;
              store.delete(expired.key);
            }
          }
        }
      }
      cursor.continue();
    } catch (error) {
      fail(error);
    }
  };
}
export async function cacheGameAnalysis(session: ReviewSession) {
  if (!Object.keys(session.evaluations).length) return;
  const key = analysisKey(session.pgn, session.options);
  const database = await db();
  const limit = analysisRetention();
  return new Promise<void>((resolve, reject) => {
    const tx = database.transaction("sessions", "readwrite");
    const store = tx.objectStore("sessions");
    let failure: unknown;
    const fail = (error: unknown) => {
      failure = error;
      try {
        tx.abort();
      } catch {
        reject(error);
      }
    };
    const get = store.get(key);
    get.onsuccess = () => {
      try {
        const previous = validateSession(get.result);
        store.put(mergeCachedAnalysis(previous, session), key);
        trimAnalysisCacheStore(store, limit, fail);
      } catch (error) {
        fail(error);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(failure ?? tx.error);
    tx.onabort = () =>
      reject(failure ?? tx.error ?? Error("Analysis cache write interrupted"));
  });
}

/** Recent cached configurations are exported separately from saved-game snapshots. */
export async function listAnalysisBackups(): Promise<ReviewSession[]> {
  const values = await transact("sessions", "readonly", (store) =>
    store.getAll(),
  );
  return values.flatMap((value) => {
    const session = validateSession(value);
    return session ? [session] : [];
  });
}

export function analysisRetention(): number {
  try {
    const v = JSON.parse(
      localStorage.getItem("chesslens-cache-retention-v1") || "20",
    );
    return Number.isInteger(v) && v >= 0 && v <= 20 ? v : 20;
  } catch {
    return 20;
  }
}
export async function retainAnalysisCaches(limit: number) {
  if (!Number.isInteger(limit) || limit < 0 || limit > 20)
    throw new Error("Invalid cache retention");
  const database = await db();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction("sessions", "readwrite");
    let failure: unknown;
    const fail = (error: unknown) => {
      failure = error;
      try {
        tx.abort();
      } catch {
        reject(error);
      }
    };
    try {
      trimAnalysisCacheStore(tx.objectStore("sessions"), limit, fail);
    } catch (error) {
      fail(error);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(failure ?? tx.error);
    tx.onabort = () =>
      reject(failure ?? tx.error ?? Error("Analysis cache trim interrupted"));
  });
}
