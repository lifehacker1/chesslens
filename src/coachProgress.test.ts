import { describe, expect, it } from "vitest";
import {
  coachPointId,
  coachPracticeWindow,
  mergeCoachCompletions,
  validateCoachCompletions,
  type CoachCompletion,
} from "./coachProgress";
import type { ScorecardAttempt } from "./scorecardAttempts";
const pointA = coachPointId("anand-nie-blitz-2026", 42);
const pointB = coachPointId("erigaisi-anand-blitz-2026", 31);
const event = (
  n: number,
  pointId: string,
  completedAt: number,
  outcome: CoachCompletion["outcome"] = "solved",
): CoachCompletion => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  pointId,
  completedAt,
  outcome,
});
describe("master coach event ledger", () => {
  it("preserves local records and merges repeat solves across tabs or backups idempotently", () => {
    const first = event(1, pointA, 1000);
    const second = event(2, pointA, 2000, "assisted");
    const conflict = { ...first, outcome: "revealed" as const };
    const merged = mergeCoachCompletions([first], [second, conflict]);
    expect(merged).toEqual([first, second]);
    expect(mergeCoachCompletions(merged, [first, second])).toEqual(merged);
  });
  it("rejects malformed, duplicate, unversioned and fabricated outcomes", () => {
    const first = event(1, pointA, 1000);
    for (const corrupt of [
      null,
      [first, first],
      [{ ...first, pointId: "anand" }],
      [{ ...first, completedAt: -1 }],
      [{ ...first, outcome: "visited" }],
      [{ ...first, id: "x" }],
    ])
      expect(() => validateCoachCompletions(corrupt)).toThrow(
        "coach completion",
      );
  });
  it("distinguishes reveal, assisted solve, and unassisted solve between baseline and retake", () => {
    const baseline: ScorecardAttempt[] = [
      {
        positionId: "check-evasion-v1:before-1",
        startedAt: 100,
        deadlineAt: 500,
        result: { kind: "move", uci: "a1a2", elapsedMs: 50 },
      },
    ];
    const after: ScorecardAttempt[] = [
      {
        positionId: "check-evasion-v1:after-1",
        startedAt: 400,
        deadlineAt: 800,
        result: null,
      },
    ];
    const events = [
      event(1, pointA, 149),
      event(2, pointA, 200, "revealed"),
      event(3, pointA, 300, "assisted"),
      event(4, pointB, 400),
      event(5, pointB, 401),
    ];
    expect(
      coachPracticeWindow(events, baseline, after, [pointA, pointB]),
    ).toEqual([
      { pointId: pointA, solved: true, unassisted: false, revealed: true },
      { pointId: pointB, solved: false, unassisted: false, revealed: false },
    ]);
    expect(
      coachPracticeWindow([...events, event(6, pointB, 399)], baseline, after, [
        pointA,
        pointB,
      ])[1].unassisted,
    ).toBe(true);
    expect(
      coachPracticeWindow(events, [{ ...baseline[0], result: null }], after, [
        pointA,
      ])[0].solved,
    ).toBe(false);
  });
});
