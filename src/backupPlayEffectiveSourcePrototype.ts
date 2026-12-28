// PERF-28: test-only observation of the existing effective Play reader.
// This is NOT a portable backup certificate or cross-store atomic snapshot.
import {
  captureRawPlaySource,
  validateRawPlaySourceRecord,
  verifyRawPlaySourceEnd,
} from "./backupPlaySourcePrototype";
import {
  clockCheckpointKey,
  resolveSavedPlayCheckpoint,
  type PlaySession,
} from "./playStorage";
import { backupTextFits } from "./backupSize";

const maxCheckpointBytes = 4096;
const maxObservationBytes = 8 * 1024 * 1024;
const maxEffectiveBytes = 2 * 1024 * 1024 * 1024;
function check(value: unknown, message: string): asserts value {
  if (!value) throw Error("Effective Play observation: " + message);
}
function object(
  value: unknown,
  keys: string,
): asserts value is Record<string, unknown> {
  check(
    !!value &&
      typeof value === "object" &&
      Object.getPrototypeOf(value) === Object.prototype &&
      Object.keys(value).every((k) => keys.split(" ").includes(k)),
    "invalid checkpoint fields",
  );
}
function amount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
function sideAmounts(value: unknown) {
  object(value, "w b");
  check(amount(value.w) && amount(value.b), "invalid clock amount");
}
function checkpointValue(raw: string) {
  check(backupTextFits(raw, maxCheckpointBytes), "checkpoint size limit");
  const v = JSON.parse(raw);
  object(v, "revision token clock elapsedClock");
  check(
    Number.isSafeInteger(v.revision) &&
      (v.revision as number) >= 0 &&
      typeof v.token === "string" &&
      /^[0-9a-f]{32}$/.test(v.token),
    "unknown checkpoint token or revision",
  );
  check(
    (v.clock !== undefined) !== (v.elapsedClock !== undefined),
    "invalid clock variant",
  );
  if (v.clock !== undefined) {
    object(v.clock, "initialMs incrementMs remaining startedAt");
    check(
      amount(v.clock.initialMs) &&
        v.clock.initialMs > 0 &&
        (v.clock.incrementMs === undefined || amount(v.clock.incrementMs)) &&
        v.clock.startedAt === null,
      "invalid paused clock",
    );
    sideAmounts(v.clock.remaining);
  } else {
    object(v.elapsedClock, "spent startedAt");
    check(v.elapsedClock.startedAt === null, "invalid paused elapsed clock");
    sideAmounts(v.elapsedClock.spent);
  }
  return v;
}

/** An exact per-key read, fixed maximum bytes, never silently treats a
 * denied read or tokenless legacy value as a verified absence. Legacy live
 * reader continues accepting those values (this adapter does not write). */
export function observePlayClock(
  game: PlaySession,
  storage: Pick<Storage, "getItem">,
) {
  if (game.status !== "in-progress") {
    return {
      ...resolveSavedPlayCheckpoint(game, null),
      kind: "finished" as const,
      raw: null,
    };
  }
  const raw = storage.getItem(clockCheckpointKey(game.id));
  if (raw === null)
    return {
      ...resolveSavedPlayCheckpoint(game, null),
      kind: "absent" as const,
      raw,
    };
  const checkpoint = checkpointValue(raw);
  const result = resolveSavedPlayCheckpoint(game, raw);
  if (checkpoint.revision === game.revision) {
    check(result.applied, "matching checkpoint rejected by live reader");
    return { ...result, kind: "applied" as const, raw };
  }
  check(!result.applied, "unexpected checkpoint application");
  return { ...result, kind: "stale" as const, raw };
}

/** Read only one row at a time and keep bounded *small* per-key observation
 * metadata, not decoded games. Output remains provisional even if this
 * double check succeeds. Unparticipating writers, localStorage ABA involving
 * absence/deletion, and previously queued removeItem after an ID is reused
 * are not certified. No user-store writes, no production import. */
export async function observeEffectivePlaySource(
  db: IDBDatabase,
  storage: Pick<Storage, "getItem">,
  consume: (game: PlaySession, bytes: number) => Promise<void>,
  options: {
    signal?: AbortSignal;
    observationLimit?: number;
    effectiveLimit?: number;
    flush?: () => Promise<void>;
  } = {},
) {
  const observationLimit = options.observationLimit ?? maxObservationBytes;
  const effectiveLimit = options.effectiveLimit ?? maxEffectiveBytes;
  check(
    Number.isInteger(observationLimit) &&
      observationLimit >= 0 &&
      observationLimit <= maxObservationBytes,
    "invalid observation limit",
  );
  check(
    Number.isInteger(effectiveLimit) &&
      effectiveLimit >= 0 &&
      effectiveLimit <= maxEffectiveBytes,
    "invalid effective limit",
  );
  const observations = new Map<string, string | null>();
  const counts = { finished: 0, absent: 0, applied: 0, stale: 0 };
  let observationBytes = 0,
    totalBytes = 0,
    maxBytes = 0;
  const rawProof = await captureRawPlaySource(
    db,
    async (game) => {
      options.signal?.throwIfAborted();
      const observed = observePlayClock(game, storage);
      counts[observed.kind]++;
      if (observed.kind !== "finished") {
        const key = clockCheckpointKey(game.id);
        // Include identity and checkpoint bytes in the retained logical budget.
        const bytes = new Blob([key, observed.raw ?? "", "null"]).size;
        check(
          bytes <= observationLimit - observationBytes,
          "observation byte limit",
        );
        observationBytes += bytes;
        observations.set(key, observed.raw);
      }
      const effective = validateRawPlaySourceRecord(game.id, observed.session);
      check(
        effective.bytes <= effectiveLimit - totalBytes,
        "effective source byte limit",
      );
      totalBytes += effective.bytes;
      maxBytes = Math.max(maxBytes, effective.bytes);
      options.signal?.throwIfAborted();
      await consume(effective.game, effective.bytes);
    },
    { signal: options.signal },
  );
  options.signal?.throwIfAborted();
  await options.flush?.();
  await verifyRawPlaySourceEnd(
    db,
    rawProof.revision,
    rawProof.lastKey,
    options.signal,
  );
  // Synchronous pass: no voluntary same-tab yield between observations.
  // Other tabs may write; compare exact strings, not merely the token.
  for (const [key, raw] of observations) {
    options.signal?.throwIfAborted();
    check(storage.getItem(key) === raw, "checkpoint changed during capture");
  }
  await verifyRawPlaySourceEnd(
    db,
    rawProof.revision,
    rawProof.lastKey,
    options.signal,
  );
  return {
    scope: "effective-play-observation" as const,
    portable: false as const,
    rawProof,
    counts,
    totalBytes,
    maxBytes,
    observationBytes,
    checkpointReads: observations.size * 2,
  };
}
