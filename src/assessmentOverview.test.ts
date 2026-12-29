import { describe, expect, it } from "vitest";
import { assessmentOverview } from "./assessmentOverviewModel";
import { questionsForTrack, type ScorecardTrack } from "./scorecardTracks";
import {
  retentionQuestions,
  RETENTION_DELAY_MS,
} from "./checkEvasionRetention";
import { conversionForms, newConversion } from "./conversionAssessment";
import type { ScorecardAttempt } from "./scorecardAttempts";

const duration = 90_000;
const start = 1000;
const now = start + RETENTION_DELAY_MS + 1_000_000;
function row(
  q: { id: string; accepted: readonly string[] },
  i: number,
  base = start,
): ScorecardAttempt {
  const startedAt = base + i * duration;
  return {
    positionId: q.id,
    startedAt,
    deadlineAt: startedAt + duration,
    result: { kind: "move", uci: q.accepted[0], elapsedMs: 1000 },
  };
}
const check = (track: ScorecardTrack) =>
  questionsForTrack(track).map((q, i) => row(q, i));
describe("assessment overview", () => {
  it("starts empty and shows no scores or aggregate rating", () => {
    const summary = assessmentOverview([], [null, null], now);
    expect(summary.rows.map((r) => r.text)).toEqual([
      "Not started",
      "Not started",
      "Not started",
      "Not started",
    ]);
    expect(summary.next).toBe("rook-v1");
  });
  it("gives status, not partial scores; prioritizes an already started check", () => {
    const rows = check("check-evasion-v1").slice(0, 3);
    const partial = assessmentOverview(rows, [null, null], now);
    expect(partial.rows[1].text).toBe("Second check due");
    expect(partial.next).toBe("check-evasion-v1");
    rows.push({ ...check("check-evasion-v1")[3], result: null });
    const active = assessmentOverview(rows, [null, null], now);
    expect(active.rows[1].text).toBe("Second check in progress · 0/3 answered");
    expect(active.next).toBe("check-evasion-v1");
  });
  it("reports completed objectives and delayed status separately", () => {
    const rows = check("check-evasion-v1");
    rows[0].result = { kind: "timeout", elapsedMs: duration };
    const completedAt = rows[5].startedAt + 1000;
    const waiting = assessmentOverview(rows, [null, null], completedAt + 1);
    expect(waiting.rows[1]).toMatchObject({
      text: "Before 2/3 · After 3/3",
      delayed: "waiting",
      availableAt: completedAt + RETENTION_DELAY_MS,
    });
    const ready = assessmentOverview(
      rows,
      [null, null],
      completedAt + RETENTION_DELAY_MS,
    );
    expect(ready.rows[1].delayed).toBe("due");
    expect(ready.next).toBe("check-evasion-v1");
    const delayed = retentionQuestions.map((q, i) =>
      row(q, i, completedAt + RETENTION_DELAY_MS),
    );
    const done = assessmentOverview([...rows, ...delayed], [null, null], now);
    expect(done.rows[1]).toMatchObject({
      delayed: "complete",
      delayedScore: "3/3",
    });
  });
  it("does not certify invalid saved records", () => {
    const rows = check("rook-v1");
    for (const damaged of [
      rows.slice(1),
      [{ ...rows[0], deadlineAt: rows[0].deadlineAt + 1 }, ...rows.slice(1)],
      [
        {
          ...rows[0],
          result: { kind: "move" as const, uci: "a1a8", elapsedMs: 1000 },
        },
        ...rows.slice(1),
      ],
      [
        rows[0],
        {
          ...rows[1],
          startedAt: rows[0].startedAt,
          deadlineAt: rows[0].deadlineAt,
        },
        ...rows.slice(2),
      ],
      [...rows, rows[0]],
    ]) {
      expect(assessmentOverview(damaged, [null, null], now).rows[0].text).toBe(
        "History unavailable",
      );
    }
  });
  it("preserves separate conversion outcomes without scoring flag wins as conversion", () => {
    const before = {
      ...newConversion(conversionForms[0]),
      status: "completed" as const,
      result: "1-0" as const,
      endedBy: "timeout" as const,
      createdAt: start,
      updatedAt: start + 1000,
    };
    const after = {
      ...newConversion(conversionForms[1]),
      createdAt: start + 2000,
      updatedAt: start + 2000,
    };
    expect(assessmentOverview([], [before, after], now).rows[2].text).toContain(
      "Opponent flagged · not converted",
    );
    expect(assessmentOverview([], [null, after], now).rows[2].text).toBe(
      "History unavailable",
    );
  });
});
