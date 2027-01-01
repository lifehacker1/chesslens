import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  defenceForms,
  defenceOutcome,
  newDefence,
  timedAssessmentTrack,
} from "./conversionAssessment";
import { advancePlay, settlePlayTimeout, validatePlay } from "./playStorage";
import { assessmentOverview } from "./assessmentOverviewModel";
describe("timed rook defence", () => {
  it("uses distinct legal five-piece draw roots with the same fixed opponent", () => {
    const [a, b] = defenceForms.map(newDefence);
    expect(a.startingFen).not.toBe(b.startingFen);
    expect(a.options).toEqual(b.options);
    const recordedLegal = [
      "b6b2 b6b3 b6b4 b6b5 b6a6 b6f6 b6g6 d8c7 d8d7 d8e7 d8c8 d8e8 b6b7 b6b8 b6h6 b6b1 b6c6 b6e6 b6d6",
      "c6c2 c6c3 c6c4 c6c5 c6a6 c6b6 c6g6 e8d7 e8e7 e8f7 e8d8 e8f8 c6c7 c6c8 c6h6 c6c1 c6d6 c6f6 c6e6",
    ];
    for (const [i, s] of [a, b].entries()) {
      expect(s.side).toBe("b");
      expect(s.clock?.initialMs).toBe(300000);
      expect(s.clock?.startedAt).toBeNull();
      const board = new Chess(s.startingFen);
      expect(board.turn()).toBe("b");
      expect(
        board
          .moves({ verbose: true })
          .map((m) => m.from + m.to + (m.promotion ?? ""))
          .sort(),
      ).toEqual(recordedLegal[i].split(" ").sort());
      expect(timedAssessmentTrack(s.practiceSource)).toBe("defence");
      expect(validatePlay(s)).toMatchObject({
        startingFen: s.startingFen,
        practiceSource: s.practiceSource,
      });
    }
  });
  it("does not count a saved clock draw as held board defence", () => {
    const form = defenceForms[0];
    let s = newDefence(form);
    let now = s.createdAt;
    for (const move of ["b6h6", "h1h6", "d8d7"])
      s = advancePlay(s, move, ++now);
    const draw = validatePlay({
      ...settlePlayTimeout(s, now + s.clock!.remaining.w),
      result: "1/2-1/2",
    });
    expect(defenceOutcome(form, draw)).toBe("Clock draw · not held");
  });
  it("requires a genuine board result and never counts flags or agreed draws", () => {
    const form = defenceForms[0],
      base = newDefence(form);
    const moves = [
      "b6a6",
      "h1h2",
      "a6b6",
      "h2h1",
      "b6a6",
      "h1h2",
      "a6b6",
      "h2h1",
    ];
    const board = new Chess(form.fen);
    for (const m of moves) board.move(m);
    expect(board.isThreefoldRepetition()).toBe(true);
    const completed = validatePlay({
      ...base,
      moves,
      status: "completed",
      result: "1/2-1/2",
    });
    expect(defenceOutcome(form, completed)).toBe("Held · board draw");
    expect(
      defenceOutcome(form, { ...completed, moves: moves.slice(0, 4) }),
    ).toBe("Invalid assessment record");
    expect(
      defenceOutcome(form, {
        ...base,
        status: "completed",
        result: "1/2-1/2",
        endedBy: "draw",
      }),
    ).toBe("Draw agreed · not held");
    expect(
      defenceOutcome(form, {
        ...base,
        status: "completed",
        result: "0-1",
        endedBy: "timeout",
      }),
    ).toBe("Opponent flagged · not held");
    expect(
      defenceOutcome(form, {
        ...base,
        status: "completed",
        result: "1-0",
        endedBy: "timeout",
      }),
    ).toBe("Time expired");
    expect(
      defenceOutcome(form, {
        ...base,
        status: "completed",
        result: "1-0",
        endedBy: "resign",
      }),
    ).toBe("Resigned");
    expect(defenceOutcome(form, { ...base, side: "w" })).toBe(
      "Invalid assessment record",
    );
    expect(defenceOutcome(form, { ...base, priorMoves: ["e2e4"] })).toBe(
      "Invalid assessment record",
    );
    expect(defenceOutcome(form, newDefence(defenceForms[1]))).toBe(
      "Invalid assessment record",
    );
    expect(
      assessmentOverview([], [null, null], Date.now(), [completed, null])
        .rows[3],
    ).toMatchObject({
      track: "defence",
      text: "Before: Held · board draw · After: Not started",
      priority: 2,
    });
  });
});
