import { describe, expect, it } from "vitest";
import { assessmentOverview } from "./assessmentOverviewModel";
import { nextPathwayAssessment, trainingStages } from "./trainingPathwayModel";
import { questionsForTrack } from "./scorecardTracks";
import {
  RETENTION_DELAY_MS,
  retentionQuestions,
} from "./checkEvasionRetention";
import type { ScorecardAttempt } from "./scorecardAttempts";

const duration = 90_000;
const start = 1000;
const now = start + RETENTION_DELAY_MS + 1_000_000;
const q = questionsForTrack("check-evasion-v1");
const answered = (
  position: { id: string; accepted: readonly string[] },
  i: number,
  base = start,
): ScorecardAttempt => ({
  positionId: position.id,
  startedAt: base + i * duration,
  deadlineAt: base + i * duration + duration,
  result: { kind: "move", uci: position.accepted[0], elapsedMs: 1000 },
});
const snapshot = (rows: ScorecardAttempt[], at = now) =>
  assessmentOverview(rows, [null, null], at);
describe("training pathway", () => {
  it("starts with check evasion in Club, with all four stages accessible", () => {
    expect(trainingStages.map((s) => s.id)).toEqual([
      "club",
      "advanced",
      "tournament",
      "master",
    ]);
    expect(trainingStages.flatMap((s) => s.tracks)).toEqual([
      "check-evasion-v1",
      "rook-v1",
      "conversion",
      "defence",
    ]);
    expect(nextPathwayAssessment(snapshot([]))).toBe("check-evasion-v1");
  });
  it("continues an already started Advanced check before a new Club check", () => {
    const rook = questionsForTrack("rook-v1");
    expect(nextPathwayAssessment(snapshot([answered(rook[0], 0)]))).toBe(
      "rook-v1",
    );
  });
  it("continues the second check without displaying partial results", () => {
    const s = snapshot(q.slice(0, 3).map((v, i) => answered(v, i)));
    expect(nextPathwayAssessment(s)).toBe("check-evasion-v1");
    expect(s.rows[1].text).toBe("Second check due");
  });
  it("does not block other practice while seven-day follow-up waits, but prioritizes it when due", () => {
    const attempts = q.map((v, i) => answered(v, i));
    const end = attempts[5].startedAt + 1000;
    expect(nextPathwayAssessment(snapshot(attempts, end + 1))).toBe("rook-v1");
    expect(
      nextPathwayAssessment(snapshot(attempts, end + RETENTION_DELAY_MS)),
    ).toBe("check-evasion-v1");
    expect(
      nextPathwayAssessment(
        snapshot([
          ...attempts,
          ...retentionQuestions.map((v, i) =>
            answered(v, i, end + RETENTION_DELAY_MS),
          ),
        ]),
      ),
    ).toBe("rook-v1");
  });
  it("does not treat corrupt records as achievements or choose them over usable evidence", () => {
    const s = snapshot([answered(q[1], 0)]);
    expect(s.rows[1].text).toBe("History unavailable");
    expect(nextPathwayAssessment(s)).toBe("rook-v1");
  });
});
