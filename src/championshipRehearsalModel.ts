import { Chess } from "chess.js";
import { isScorecardTime, isScorecardUci } from "./scorecardAttempts";
import positions from "./rehearsalPositions.json";

export const rehearsalProgressKey = "chesslens-championship-rehearsal-v1";
export type RehearsalPackId = keyof typeof positions;
export type DecisionDuration = 90_000 | 180_000;
export type RehearsalAnswer = {
  checkpointId: string;
  startedAt: number;
  elapsedMs: number;
  uci: string | null;
};
export type RehearsalRun = {
  duration: DecisionDuration;
  answers: RehearsalAnswer[];
  startedAt: number | null;
};
export type RehearsalRecord = {
  active: RehearsalRun | null;
  last: RehearsalRun | null;
};
type RehearsalProgress = Partial<Record<RehearsalPackId, RehearsalRecord>>;
export const emptyRehearsal = (): RehearsalRecord => ({
  active: null,
  last: null,
});
export const isRehearsalPack = (id: string): id is RehearsalPackId =>
  Object.prototype.hasOwnProperty.call(positions, id);
export const rehearsalPositions = (id: RehearsalPackId) => positions[id];

const validDuration = (v: unknown): v is DecisionDuration =>
  v === 90_000 || v === 180_000;
const validStart = (v: unknown, duration: DecisionDuration): v is number =>
  isScorecardTime(v) && isScorecardTime(v + duration);
function legal(fen: string, uci: unknown): uci is string {
  if (!isScorecardUci(uci)) return false;
  try {
    new Chess(fen).move(uci);
    return true;
  } catch {
    return false;
  }
}
const endOf = (answer?: RehearsalAnswer) =>
  answer ? answer.startedAt + answer.elapsedMs : 0;

const exactKeys = (value: object, keys: readonly string[]) =>
  Object.keys(value).length === keys.length &&
  keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));

function validRun(
  pack: RehearsalPackId,
  value: unknown,
  complete: boolean,
): value is RehearsalRun {
  const run = value as Partial<RehearsalRun> | null;
  const points = positions[pack];
  if (
    !run ||
    !exactKeys(run, ["duration", "answers", "startedAt"]) ||
    !validDuration(run.duration) ||
    !Array.isArray(run.answers) ||
    (complete
      ? run.answers.length !== points.length || run.startedAt !== null
      : run.answers.length >= points.length)
  )
    return false;
  let previous = 0;
  for (let i = 0; i < run.answers.length; i++) {
    const answer = run.answers[i];
    if (
      !answer ||
      !exactKeys(answer, ["checkpointId", "startedAt", "elapsedMs", "uci"]) ||
      answer.checkpointId !== points[i].id ||
      !validStart(answer.startedAt, run.duration) ||
      answer.startedAt < previous ||
      !Number.isSafeInteger(answer.elapsedMs) ||
      answer.elapsedMs < 0 ||
      (answer.uci === null
        ? answer.elapsedMs !== run.duration
        : answer.elapsedMs >= run.duration || !legal(points[i].fen, answer.uci))
    )
      return false;
    previous = endOf(answer);
  }
  return (
    run.startedAt === null ||
    (validStart(run.startedAt, run.duration) && run.startedAt >= previous)
  );
}

export function isRehearsalProgress(
  value: unknown,
): value is RehearsalProgress {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.entries(value).every(([id, raw]) => {
    if (!isRehearsalPack(id) || !raw || typeof raw !== "object") return false;
    const record = raw as RehearsalRecord;
    if (
      !exactKeys(record, ["active", "last"]) ||
      (record.active !== null && !validRun(id, record.active, false)) ||
      (record.last !== null && !validRun(id, record.last, true))
    )
      return false;
    const newStart =
      record.active?.answers[0]?.startedAt ?? record.active?.startedAt;
    return newStart == null || newStart >= endOf(record.last?.answers.at(-1));
  });
}

export function beginRehearsal(
  record: RehearsalRecord,
  duration: DecisionDuration,
): RehearsalRecord {
  if (record.active || !validDuration(duration))
    throw Error("Finish or discard the active rehearsal first.");
  return { ...record, active: { duration, answers: [], startedAt: null } };
}
export function startRehearsalDecision(
  record: RehearsalRecord,
  now: number,
): RehearsalRecord {
  const active = record.active;
  if (
    !active ||
    active.startedAt !== null ||
    !validStart(now, active.duration) ||
    now < endOf(active.answers.at(-1)) ||
    now < endOf(record.last?.answers.at(-1))
  )
    throw Error("Cannot start this decision.");
  return { ...record, active: { ...active, startedAt: now } };
}

export function commitRehearsalDecision(
  pack: RehearsalPackId,
  record: RehearsalRecord,
  now: number,
  uci: string | null,
): RehearsalRecord {
  const active = record.active;
  if (!active || active.startedAt === null || !isScorecardTime(now))
    throw Error("No active decision.");
  const point = positions[pack][active.answers.length];
  const elapsed = now - active.startedAt;
  if (!point || elapsed < 0) throw Error("Invalid decision time.");
  const expired = elapsed >= active.duration;
  if (!expired && !legal(point.fen, uci)) throw Error("Choose a legal move.");
  const next: RehearsalRun = {
    ...active,
    startedAt: null,
    answers: [
      ...active.answers,
      {
        checkpointId: point.id,
        startedAt: active.startedAt,
        elapsedMs: expired ? active.duration : elapsed,
        uci: expired ? null : uci,
      },
    ],
  };
  return next.answers.length === positions[pack].length
    ? { active: null, last: next }
    : { ...record, active: next };
}

export function rehearsalSummary(pack: RehearsalPackId, run: RehearsalRun) {
  if (!validRun(pack, run, true)) throw Error("Incomplete rehearsal.");
  const answers = run.answers.map((answer, i) => {
    const point = positions[pack][i];
    const outcome =
      answer.uci === null
        ? "timeout"
        : answer.uci === point.uci
          ? "match"
          : "different";
    const san = answer.uci ? new Chess(point.fen).move(answer.uci).san : null;
    return { ...answer, outcome, san };
  });
  return {
    answers,
    matches: answers.filter((a) => a.outcome === "match").length,
    different: answers.filter((a) => a.outcome === "different").length,
    timeouts: answers.filter((a) => a.outcome === "timeout").length,
  };
}

// A malformed record is an error, not an invitation to erase saved training.
// Preserve another pack's record, and reject observed same-pack concurrent edits.
function readProgress(storage: Pick<Storage, "getItem">): RehearsalProgress {
  const raw = storage.getItem(rehearsalProgressKey);
  const value: unknown = raw === null ? {} : JSON.parse(raw);
  if (!isRehearsalProgress(value)) throw Error("Invalid rehearsal history.");
  return value;
}
export function loadRehearsal(
  storage: Pick<Storage, "getItem">,
  pack: RehearsalPackId,
) {
  return readProgress(storage)[pack] ?? emptyRehearsal();
}
export function saveRehearsal(
  storage: Pick<Storage, "getItem" | "setItem">,
  pack: RehearsalPackId,
  expected: RehearsalRecord,
  next: RehearsalRecord,
) {
  const progress = readProgress(storage);
  if (
    JSON.stringify(progress[pack] ?? emptyRehearsal()) !==
    JSON.stringify(expected)
  )
    throw Error("Rehearsal changed elsewhere. Reopen to load saved progress.");
  const updated = { ...progress, [pack]: next };
  if (!isRehearsalProgress(updated)) throw Error("Invalid rehearsal update.");
  storage.setItem(rehearsalProgressKey, JSON.stringify(updated));
  return next;
}

// Learning evidence follows the same local-first restore policy as scorecards.
// Import missing packs even if appearance/settings restoration is disabled.
export function mergeRehearsalForRestore(
  storage: Pick<Storage, "getItem" | "setItem">,
  incomingRaw: string,
) {
  const incoming: unknown = JSON.parse(incomingRaw);
  if (!isRehearsalProgress(incoming)) throw Error("Invalid rehearsal backup.");
  const local = readProgress(storage);
  for (const [id, record] of Object.entries(incoming)) {
    if (!isRehearsalPack(id) || !record) continue;
    const existing = local[id];
    if (!existing?.active && !existing?.last) local[id] = record;
  }
  storage.setItem(rehearsalProgressKey, JSON.stringify(local));
}
