import { describe, expect, it } from "vitest";
import {
  mergeScorecardAttempts,
  resolveScorecardAttempt,
  validateScorecardAttempts,
  type ScorecardAttempt,
} from "./scorecardAttempts";

const initial: ScorecardAttempt = {
  positionId: "rook-v1:before-1",
  startedAt: 1000,
  deadlineAt: 31000,
  result: null,
};

describe("scorecard first attempts", () => {
  it("captures one move and keeps a committed attempt immutable", () => {
    const submitted = resolveScorecardAttempt(initial, "e2e4", 2600);
    expect(submitted.result).toEqual({
      kind: "move",
      uci: "e2e4",
      elapsedMs: 1600,
    });
    expect(resolveScorecardAttempt(submitted, "d2d4", 2800)).toBe(submitted);
    expect(resolveScorecardAttempt(submitted, null, 40000)).toBe(submitted);
  });

  it("keeps early timer callbacks pending and times out at the original deadline", () => {
    expect(resolveScorecardAttempt(initial, null, 30999)).toBe(initial);
    const timeout = { kind: "timeout", elapsedMs: 30000 };
    expect(resolveScorecardAttempt(initial, "e2e4", 31000).result).toEqual(
      timeout,
    );
    expect(resolveScorecardAttempt(initial, null, 190000).result).toEqual(
      timeout,
    );
  });

  it("restores only distinct positions and never replaces a local attempt", () => {
    const other = { ...initial, positionId: "rook-v1:after-1" };
    const archived = resolveScorecardAttempt(initial, "e2e4", 3000);
    const restored = mergeScorecardAttempts([initial], [archived, other]);
    expect(restored).toEqual([initial, other]);
    expect(mergeScorecardAttempts(restored, [archived, other])).toEqual(
      restored,
    );
  });

  it("rejects duplicate IDs, invalid positions and impossible first-attempt data", () => {
    const bad = [
      [{ ...initial, positionId: "rook:before-1" }],
      [{ ...initial, startedAt: -1 }],
      [{ ...initial, deadlineAt: initial.startedAt + 3_600_001 }],
      [{ ...initial, result: { kind: "move", uci: "e2e2", elapsedMs: 10 } }],
      [{ ...initial, result: { kind: "move", uci: "e2e4q", elapsedMs: 10 } }],
      [{ ...initial, result: { kind: "move", uci: "e2e4", elapsedMs: 30000 } }],
      [{ ...initial, result: { kind: "timeout", elapsedMs: 29999 } }],
      [initial, initial],
      Array(513).fill(initial),
    ];
    for (const records of bad)
      expect(() => validateScorecardAttempts(records)).toThrow("scorecard");
  });
});
