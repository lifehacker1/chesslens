export interface ScorecardAttempt {
  positionId: string;
  startedAt: number;
  deadlineAt: number;
  result:
    | { kind: "move"; uci: string; elapsedMs: number }
    | { kind: "timeout"; elapsedMs: number }
    | null;
}

export const SCORECARD_ATTEMPT_LIMIT = 512;
export const MAX_SCORECARD_DURATION_MS = 3_600_000;
const positionIdPattern =
  /^[a-z][a-z0-9-]{0,31}-v[1-9]\d{0,3}:(before|after)-[1-9]\d{0,2}$/;
export const isScorecardPositionId = (value: unknown): value is string =>
  typeof value === "string" && positionIdPattern.test(value);
export const isScorecardTime = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= 0 &&
  value <= 8_640_000_000_000_000;
export const isScorecardUci = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(value) &&
  value.slice(0, 2) !== value.slice(2, 4) &&
  (value.length === 4 || value[3] === "1" || value[3] === "8");

export function validateScorecardAttempts(value: unknown): ScorecardAttempt[] {
  if (!Array.isArray(value) || value.length > SCORECARD_ATTEMPT_LIMIT)
    throw new Error("Invalid scorecard attempt list.");
  const ids = new Set<string>();
  return value.map((raw: unknown) => {
    const a = raw as Partial<ScorecardAttempt> | null;
    if (
      !a ||
      !isScorecardPositionId(a.positionId) ||
      ids.has(a.positionId) ||
      !isScorecardTime(a.startedAt) ||
      !isScorecardTime(a.deadlineAt)
    )
      throw new Error("Invalid or duplicate scorecard attempt.");
    const duration = a.deadlineAt - a.startedAt;
    if (duration <= 0 || duration > MAX_SCORECARD_DURATION_MS)
      throw new Error("Invalid scorecard attempt duration.");
    ids.add(a.positionId);
    const base = {
      positionId: a.positionId,
      startedAt: a.startedAt,
      deadlineAt: a.deadlineAt,
    };
    if (a.result === null) return { ...base, result: null };
    if (
      !a.result ||
      !Number.isSafeInteger(a.result.elapsedMs) ||
      a.result.elapsedMs < 0 ||
      (a.result.kind === "move"
        ? a.result.elapsedMs >= duration || !isScorecardUci(a.result.uci)
        : a.result.kind !== "timeout" || a.result.elapsedMs !== duration)
    )
      throw new Error("Invalid scorecard attempt result.");
    return {
      ...base,
      result:
        a.result.kind === "move"
          ? { kind: "move", uci: a.result.uci, elapsedMs: a.result.elapsedMs }
          : { kind: "timeout", elapsedMs: a.result.elapsedMs },
    };
  });
}

/** Local records win even when pending; backups only add unknown positions. */
export function mergeScorecardAttempts(
  local: ScorecardAttempt[],
  incoming: ScorecardAttempt[],
): ScorecardAttempt[] {
  const merged = new Map(
    validateScorecardAttempts(local).map((a) => [a.positionId, a]),
  );
  for (const record of validateScorecardAttempts(incoming))
    if (!merged.has(record.positionId)) merged.set(record.positionId, record);
  return validateScorecardAttempts([...merged.values()]);
}

export function resolveScorecardAttempt(
  attempt: ScorecardAttempt,
  move: string | null,
  now: number,
): ScorecardAttempt {
  if (attempt.result) return attempt;
  const elapsedMs = Math.max(0, now - attempt.startedAt);
  if (now >= attempt.deadlineAt)
    return {
      ...attempt,
      result: {
        kind: "timeout",
        elapsedMs: attempt.deadlineAt - attempt.startedAt,
      },
    };
  return move === null
    ? attempt
    : { ...attempt, result: { kind: "move", uci: move, elapsedMs } };
}
