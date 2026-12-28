// PERF-27: read-only RAW IndexedDB history proof, not complete Play backup.
// LocalStorage clock checkpoints are deliberately neither read nor certified.
import { Chess } from "chess.js";
import { backupTextFits } from "./backupSize";
import {
  PLAY_HISTORY_META,
  PLAY_HISTORY_REVISION,
  validatePlay,
  type PlaySession,
} from "./playStorage";

const maxRecordBytes = 4 * 1024 * 1024;
const maxRecords = 25000;
const maxSourceBytes = 2 * 1024 * 1024 * 1024;
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw Error("Raw Play backup source: " + message);
}
function plain(v: unknown): v is Record<string, unknown> {
  return (
    !!v &&
    typeof v === "object" &&
    Object.getPrototypeOf(v) === Object.prototype
  );
}
function keys(
  v: unknown,
  allowed: string,
): asserts v is Record<string, unknown> {
  check(
    plain(v) && Object.keys(v).every((k) => allowed.split(" ").includes(k)),
    "unsupported record fields",
  );
}
function boundedText(value: unknown, limit: number) {
  let lower = 0;
  function add(n: number) {
    lower += n;
    check(lower <= limit, "record byte limit");
  }
  function visit(v: unknown, depth: number) {
    check(depth <= 32, "record nesting");
    if (typeof v === "string") {
      add(v.length + 2);
      return;
    }
    if (typeof v === "number") {
      check(Number.isFinite(v) && !Object.is(v, -0), "non-JSON number");
      add(String(v).length);
      return;
    }
    if (v === null || typeof v === "boolean") {
      add(v === false ? 5 : 4);
      return;
    }
    if (Array.isArray(v)) {
      add(v.length + 1);
      check(Object.keys(v).length === v.length, "sparse or decorated array");
      for (let i = 0; i < v.length; i++) {
        check(Object.hasOwn(v, i), "sparse array");
        visit(v[i], depth + 1);
      }
      return;
    }
    check(plain(v), "non-JSON record value");
    add(2);
    for (const k of Object.keys(v)) {
      if (v[k] === undefined) continue; // Actual writer's optional properties.
      add(k.length + 3);
      visit(v[k], depth + 1);
    }
  }
  visit(value, 0);
  const text = JSON.stringify(value);
  check(backupTextFits(text, limit), "record byte limit");
  return text;
}
function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => sameJson(v, b[i]))
    );
  if (!plain(a) || !plain(b)) return false;
  const ks = Object.keys(a);
  return (
    ks.length === Object.keys(b).length &&
    ks.every((k) => Object.hasOwn(b, k) && sameJson(a[k], b[k]))
  );
}
function validatePgnSource(src: Record<string, unknown>) {
  check(
    typeof src.pgn === "string" &&
      src.pgn.length > 0 &&
      src.pgn.length <= 1_000_000 &&
      Number.isInteger(src.ply) &&
      (src.ply as number) >= 0,
    "invalid source PGN",
  );
  const board = new Chess();
  board.loadPgn(src.pgn);
  check(
    (src.ply as number) <= board.history().length,
    "source ply outside PGN",
  );
}

const practiceFields: Record<string, string> = {
  review: "pgn ply branch betterMovesOpen alternativeCursor",
  opening: "openingId mode ply side deviationUci hint",
  coach: "pgn ply comparing line step fromReview",
  puzzle: "puzzleId fen",
  "master-game": "gameId pointIdx replayPly origin solved revealed hintShown",
  championship: "packId checkpointId",
  middlegame: "lessonId fen",
  endgame: "lessonId fen",
};
function validateShape(raw: unknown) {
  keys(
    raw,
    "version id revision strengthId targetElo title taggedPgn sessionType startingFen moves side options status result createdAt updatedAt source practiceSource priorFen priorMoves clock elapsedClock endedBy",
  );
  keys(raw.options, "engine depth movetime hash multiPV useCache cpuMode");
  keys(raw.options.engine, "id name url");
  if (raw.clock !== undefined) {
    keys(raw.clock, "initialMs incrementMs remaining startedAt");
    keys(raw.clock.remaining, "w b");
  }
  if (raw.elapsedClock !== undefined) {
    keys(raw.elapsedClock, "spent startedAt");
    keys(raw.elapsedClock.spent, "w b");
  }
  if (raw.source !== undefined) {
    keys(raw.source, "pgn ply");
    validatePgnSource(raw.source);
  }
  if (raw.practiceSource !== undefined) {
    const v = raw.practiceSource;
    check(
      plain(v) &&
        typeof v.kind === "string" &&
        Object.hasOwn(practiceFields, v.kind),
      "unsupported practice source",
    );
    keys(v, "kind label " + practiceFields[v.kind]);
    if (v.kind === "review" || v.kind === "coach") validatePgnSource(v);
    if (v.kind === "review" && v.alternativeCursor !== undefined)
      keys(v.alternativeCursor, "best step");
  }
}

export function validateRawPlaySourceRecord(
  key: string,
  raw: unknown,
  limit = maxRecordBytes,
) {
  check(
    Number.isInteger(limit) && limit > 0 && limit <= maxRecordBytes,
    "invalid byte limit",
  );
  const text = boundedText(raw, limit);
  validateShape(raw);
  const value = JSON.parse(text);
  check(
    plain(value) && typeof key === "string" && value.id === key,
    "record identity",
  );
  const validated = validatePlay(value);
  // Missing legacy session type / single CPU / disabled cache are known
  // defaults. Validate them, but emit the actual JSON projection unmodified.
  // No running-clock pause or overlay here; a later effective source owns that.
  check(plain(value.options), "options");
  const expected = {
    ...value,
    sessionType:
      value.sessionType === undefined
        ? validated.sessionType
        : value.sessionType,
    options: {
      ...value.options,
      cpuMode:
        value.options.cpuMode === undefined ? "single" : value.options.cpuMode,
      useCache:
        value.options.useCache === undefined ? false : value.options.useCache,
    },
  };
  check(
    sameJson(expected, JSON.parse(JSON.stringify(validated))),
    "unsupported or lossy Play normalization",
  );
  return {
    game: value as unknown as PlaySession,
    bytes: new Blob([text]).size,
  };
}

type Step = { revision: string; row: { key: string; raw: unknown } | null };
function readStep(
  db: IDBDatabase,
  after: string | null,
  expected: string | null,
): Promise<Step> {
  return new Promise((resolve, reject) => {
    check(
      db.name === "chesslens-play" &&
        db.version === 2 &&
        db.objectStoreNames.length === 2 &&
        db.objectStoreNames.contains("sessions") &&
        db.objectStoreNames.contains(PLAY_HISTORY_META),
      "unsupported database layout",
    );
    const tx = db.transaction(["sessions", PLAY_HISTORY_META], "readonly");
    const sessions = tx.objectStore("sessions"),
      meta = tx.objectStore(PLAY_HISTORY_META);
    let result: Step | undefined, failure: unknown;
    const fail = (e: unknown) => {
      failure = e;
      tx.abort();
    };
    tx.onabort = () =>
      reject(
        failure ??
          tx.error ??
          Error("Raw Play backup source: read interrupted"),
      );
    tx.oncomplete = () =>
      result
        ? resolve(result)
        : reject(Error("Raw Play backup source: incomplete read"));
    if (
      sessions.keyPath !== "id" ||
      sessions.autoIncrement ||
      meta.keyPath !== null ||
      meta.autoIncrement
    ) {
      fail(Error("Raw Play backup source: incompatible layout"));
      return;
    }
    const marker = meta.get(PLAY_HISTORY_REVISION);
    marker.onsuccess = () => {
      try {
        const m = marker.result;
        check(
          plain(m) &&
            m.kind === PLAY_HISTORY_REVISION &&
            typeof m.token === "string" &&
            /^[0-9a-f]{32}$/.test(m.token) &&
            (expected === null || m.token === expected),
          "missing or changed revision",
        );
        const revision = m.token;
        const request = sessions.openCursor(
          after === null ? undefined : IDBKeyRange.lowerBound(after, true),
        );
        request.onsuccess = () => {
          try {
            const cursor = request.result;
            check(
              !cursor ||
                (typeof cursor.primaryKey === "string" &&
                  (after === null || cursor.primaryKey > after)),
              "invalid cursor key",
            );
            result = {
              revision,
              row: cursor
                ? { key: cursor.primaryKey as string, raw: cursor.value }
                : null,
            };
          } catch (e) {
            fail(e);
          }
        };
      } catch (e) {
        fail(e);
      }
    };
  });
}

/** Provisional raw rows only. The output is NOT the effective clock state
 * and is never a restore authorization. Current participating writers only. */
export async function captureRawPlaySource(
  db: IDBDatabase,
  consume: (game: PlaySession, bytes: number) => Promise<void>,
  options: {
    signal?: AbortSignal;
    limit?: number;
    recordLimit?: number;
    sourceLimit?: number;
  } = {},
) {
  const limit = options.limit ?? maxRecordBytes,
    recordLimit = options.recordLimit ?? maxRecords,
    sourceLimit = options.sourceLimit ?? maxSourceBytes;
  check(
    Number.isInteger(limit) && limit > 0 && limit <= maxRecordBytes,
    "invalid byte limit",
  );
  check(
    Number.isInteger(recordLimit) &&
      recordLimit >= 0 &&
      recordLimit <= maxRecords,
    "invalid record limit",
  );
  check(
    Number.isInteger(sourceLimit) &&
      sourceLimit >= 0 &&
      sourceLimit <= maxSourceBytes,
    "invalid source limit",
  );
  let revision: string | null = null,
    after: string | null = null,
    count = 0,
    totalBytes = 0,
    maxBytes = 0;
  for (;;) {
    options.signal?.throwIfAborted();
    const step = await readStep(db, after, revision);
    options.signal?.throwIfAborted();
    revision = step.revision;
    if (!step.row)
      return {
        scope: "raw-idb-play" as const,
        revision,
        lastKey: after,
        count,
        totalBytes,
        maxBytes,
      };
    check(count < recordLimit, "record count limit");
    const { game, bytes } = validateRawPlaySourceRecord(
      step.row.key,
      step.row.raw,
      limit,
    );
    check(bytes <= sourceLimit - totalBytes, "source byte limit");
    options.signal?.throwIfAborted();
    await consume(game, bytes);
    options.signal?.throwIfAborted();
    count++;
    totalBytes += bytes;
    maxBytes = Math.max(maxBytes, bytes);
    after = step.row.key;
  }
}
export async function verifyRawPlaySourceEnd(
  db: IDBDatabase,
  revision: string,
  lastKey: string | null,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
  const step = await readStep(db, lastKey, revision);
  signal?.throwIfAborted();
  check(!step.row, "source changed at end");
}
