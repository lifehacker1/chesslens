// PERF-23 read-only source proof. Not imported by the application or wire codec.
import { parseBackup } from "./backup";
import { backupTextFits } from "./backupSize";
import { LIBRARY_REVISION, revisionToken } from "./libraryRevisionJournal";
import type { SavedGame } from "./reviewStorage";

const maxRecordBytes = 4 * 1024 * 1024;
const maxRecords = 25000;
const maxSourceBytes = 2 * 1024 * 1024 * 1024;
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw Error("Saved backup source: " + message);
}
function plain(v: unknown): v is Record<string, unknown> {
  return (
    !!v &&
    typeof v === "object" &&
    Object.getPrototypeOf(v) === Object.prototype
  );
}

// Structured clone supports values that JSON cannot faithfully represent.
// Reject rather than silently serialize Date/Map/nonfinite/cyclic values.
// Bound the lower estimate before allocating the record's exact JSON text.
function boundedText(value: unknown, limit: number): string {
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
      check(Number.isFinite(v), "nonfinite number");
      add(String(v).length);
      return;
    }
    if (v === null || typeof v === "boolean") {
      add(4);
      return;
    }
    if (Array.isArray(v)) {
      add(v.length + 1);
      for (const child of v) visit(child, depth + 1);
      return;
    }
    check(plain(v), "non-JSON record value");
    add(2);
    for (const k of Object.keys(v)) {
      if (v[k] === undefined) continue; // Existing optional fields.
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
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => Object.hasOwn(b, k) && sameJson(a[k], b[k]))
  );
}

// Reuse the v1 validated import semantics per logical record, not a whole
// library. Reject even v1-accepted lossy normalization, except explicit
// absent legacy defaults and pausing the running flag. This is conservative:
// other old records remain unsupported until a lossless adapter is defined.
export function validateSavedSourceRecord(
  key: string,
  raw: unknown,
  limit = maxRecordBytes,
) {
  check(
    Number.isInteger(limit) && limit > 0 && limit <= maxRecordBytes,
    "invalid byte limit",
  );
  const text = boundedText(raw, limit);
  const value = JSON.parse(text);
  check(
    plain(value) && value.id === key && plain(value.session),
    "record identity",
  );
  const s = value.session;
  check(typeof s.running === "boolean" && plain(s.options), "review state");
  // Validate all actual fields through the existing V1 parser; no writes.
  const parsed = parseBackup(
    '{"format":"chesslens-backup","version":1,"games":[' +
      text +
      '],"analyses":[],"collections":[],"learning":{"version":1,"puzzles":[],"completed":[]},"preferences":{}}',
  ).games[0];
  check(parsed.id === key, "noncanonical game identity");
  const expected = {
    ...value,
    collections: value.collections === undefined ? [] : value.collections,
    downloadOnly: value.downloadOnly === undefined ? false : value.downloadOnly,
    session: {
      ...s,
      running: false,
      filters:
        s.filters === undefined
          ? { speed: "all", result: "all", search: "" }
          : s.filters,
      options: {
        ...s.options,
        cpuMode: s.options.cpuMode === undefined ? "single" : s.options.cpuMode,
      },
    },
  };
  const normalized = JSON.parse(JSON.stringify(parsed));
  check(
    sameJson(expected, normalized),
    "unsupported or lossy review normalization",
  );
  const output = boundedText(normalized, limit);
  return { game: parsed, bytes: new Blob([output]).size };
}

type Step = { revision: string; row: { key: string; raw: unknown } | null };

// Read exactly one raw record at a time, with the existing writer's revision
// marker from the same readonly transaction. The caller supplies a database
// from a test fixture; this module never opens, upgrades or writes a store.
function readStep(
  db: IDBDatabase,
  after: string | null,
  expected: string | null,
): Promise<Step> {
  return new Promise((resolve, reject) => {
    check(db.version === 1 || db.version === 2, "unsupported database version");
    const tx = db.transaction(["sessions", "games"], "readonly");
    const sessions = tx.objectStore("sessions"),
      games = tx.objectStore("games");
    let result: Step | undefined;
    let failure: unknown;
    const fail = (e: unknown) => {
      failure = e;
      tx.abort();
    };
    tx.onabort = tx.onerror = () =>
      reject(
        failure ?? tx.error ?? Error("Saved backup source: read interrupted"),
      );
    tx.oncomplete = () =>
      result
        ? resolve(result)
        : reject(Error("Saved backup source: incomplete read"));
    if (
      sessions.keyPath !== null ||
      sessions.autoIncrement ||
      games.keyPath !== "id" ||
      games.autoIncrement
    ) {
      fail(Error("Saved backup source: incompatible layout"));
      return;
    }
    const marker = sessions.get(LIBRARY_REVISION);
    marker.onsuccess = () => {
      try {
        const revision = revisionToken(marker.result);
        check(
          revision && (expected === null || revision === expected),
          "missing or changed revision",
        );
        const request = games.openCursor(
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

// Emitted records are provisional: the consumer must NOT publish a manifest,
// recovery authorization, or restore until this function completes and the
// eventual complete export checks all participating sources. Older writers
// that bypass the marker are not proved safe by this prototype.
export async function captureSavedSource(
  db: IDBDatabase,
  consume: (game: SavedGame, bytes: number) => Promise<void>,
  options: { signal?: AbortSignal; limit?: number } = {},
) {
  if (options.limit !== undefined)
    check(
      Number.isInteger(options.limit) &&
        options.limit > 0 &&
        options.limit <= maxRecordBytes,
      "invalid byte limit",
    );
  let revision: string | null = null,
    after: string | null = null;
  let count = 0,
    totalBytes = 0,
    maxBytes = 0;
  for (;;) {
    options.signal?.throwIfAborted();
    const step = await readStep(db, after, revision);
    options.signal?.throwIfAborted();
    revision = step.revision;
    if (!step.row) return { revision, count, totalBytes, maxBytes };
    check(count < maxRecords, "record count limit");
    const { game, bytes } = validateSavedSourceRecord(
      step.row.key,
      step.row.raw,
      options.limit,
    );
    options.signal?.throwIfAborted();
    check(bytes <= maxSourceBytes - totalBytes, "source byte limit");
    await consume(game, bytes);
    options.signal?.throwIfAborted();
    count++;
    totalBytes += bytes;
    maxBytes = Math.max(maxBytes, bytes);
    after = step.row.key;
  }
}

// Recheck the same participating writer generation after a final provisional
// consumer flush. This is still a point-in-time fence, not a database lock.
export async function verifySavedSourceEnd(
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
