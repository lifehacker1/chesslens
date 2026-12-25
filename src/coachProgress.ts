import { isScorecardTime, type ScorecardAttempt } from "./scorecardAttempts";

/** Separate from endgame completion and first-decision assessment records. */
export type CoachOutcome = "solved" | "assisted" | "revealed";
export interface CoachCompletion {
  id: string;
  pointId: string;
  completedAt: number;
  outcome: CoachOutcome;
}
export const COACH_COMPLETION_LIMIT = 10000;
const eventIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const pointIdPattern =
  /^master-v[1-9]\d{0,3}:[a-z0-9][a-z0-9-]{0,99}:(0|[1-9]\d{0,3})$/;

export const coachPointId = (gameId: string, ply: number) =>
  `master-v1:${gameId}:${ply}`;

export function validateCoachCompletions(value: unknown): CoachCompletion[] {
  if (!Array.isArray(value) || value.length > COACH_COMPLETION_LIMIT)
    throw new Error("Invalid coach completion list.");
  const ids = new Set<string>();
  return value.map((raw: unknown) => {
    const entry = raw as Partial<CoachCompletion> | null;
    if (
      !entry ||
      typeof entry.id !== "string" ||
      !eventIdPattern.test(entry.id) ||
      ids.has(entry.id) ||
      typeof entry.pointId !== "string" ||
      !pointIdPattern.test(entry.pointId) ||
      !isScorecardTime(entry.completedAt) ||
      !["solved", "assisted", "revealed"].includes(entry.outcome ?? "")
    )
      throw new Error("Invalid or duplicate coach completion.");
    ids.add(entry.id);
    return {
      id: entry.id,
      pointId: entry.pointId,
      completedAt: entry.completedAt,
      outcome: entry.outcome as CoachOutcome,
    };
  });
}

/** Idempotent restore; local event is never replaced by a conflicting import. */
export function mergeCoachCompletions(
  existing: CoachCompletion[],
  incoming: CoachCompletion[],
) {
  const merged = new Map(
    validateCoachCompletions(existing).map((e) => [e.id, e]),
  );
  for (const event of validateCoachCompletions(incoming))
    if (!merged.has(event.id)) merged.set(event.id, event);
  return validateCoachCompletions([...merged.values()]);
}

/** A coached retake requires actual solves after the completed baseline and
 * before the first retake starts. Visiting a lesson or revealing alone is
 * not a solve. Assisted solves are distinguished, not first-decision scores. */
export function coachPracticeWindow(
  completions: CoachCompletion[],
  baseline: ScorecardAttempt[],
  after: ScorecardAttempt[],
  requiredPoints: readonly string[],
) {
  const baselineComplete =
    baseline.length > 0 && baseline.every((a) => a.result);
  const from = baselineComplete
    ? Math.max(...baseline.map((a) => a.startedAt + a.result!.elapsedMs))
    : Infinity;
  const until = after.length
    ? Math.min(...after.map((a) => a.startedAt))
    : Infinity;
  return requiredPoints.map((pointId) => {
    const events = completions.filter(
      (e) =>
        e.pointId === pointId && e.completedAt > from && e.completedAt < until,
    );
    return {
      pointId,
      solved: events.some((e) => e.outcome !== "revealed"),
      unassisted: events.some((e) => e.outcome === "solved"),
      revealed: events.some((e) => e.outcome === "revealed"),
    };
  });
}
