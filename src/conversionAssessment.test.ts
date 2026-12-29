import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  conversionForms,
  conversionOutcome,
  newConversion,
} from "./conversionAssessment";
describe("versioned conversion assessment", () => {
  it("requires a legal checkmate rather than promotion", () => {
    const form = conversionForms[0],
      start = newConversion(form);
    const moves = [
      "g1g7",
      "f7f6",
      "d8c7",
      "a2a1",
      "d7d8q",
      "f6f5",
      "d8g5",
      "f5e6",
      "g7e7",
    ];
    const board = new Chess(form.fen);
    for (const move of moves) board.move(move);
    expect(board.isCheckmate()).toBe(true);
    expect(
      conversionOutcome(form, {
        ...start,
        moves,
        status: "completed",
        result: "1-0",
      }),
    ).toBe("Converted");
    expect(
      conversionOutcome(form, {
        ...start,
        moves: moves.slice(0, 5),
        status: "completed",
        result: "1-0",
      }),
    ).toBe("Not converted");
  });
  it("uses two distinct legal roots and identical settings", () => {
    const [a, b] = conversionForms.map(newConversion);
    expect(a.startingFen).not.toEqual(b.startingFen);
    expect(a.options).toEqual(b.options);
    for (const r of [a, b]) {
      expect(new Chess(r.startingFen).turn()).toBe("w");
      expect(r.clock?.initialMs).toBe(300000);
      expect(r.clock?.startedAt).toBeNull();
    }
    expect(conversionOutcome(conversionForms[0], a)).toBe("In progress");
    expect(conversionOutcome(conversionForms[0], b)).toBe(
      "Invalid assessment record",
    );
  });
  it("distinguishes winning on time from conversion", () => {
    const form = conversionForms[0],
      base = newConversion(form);
    expect(
      conversionOutcome(form, {
        ...base,
        status: "completed",
        endedBy: "timeout",
        result: "1-0",
      }),
    ).toBe("Opponent flagged · not converted");
    expect(
      conversionOutcome(form, {
        ...base,
        status: "completed",
        endedBy: "timeout",
        result: "0-1",
      }),
    ).toBe("Time expired");
    expect(
      conversionOutcome(form, {
        ...base,
        status: "completed",
        endedBy: "resign",
        result: "0-1",
      }),
    ).toBe("Resigned");
    expect(
      conversionOutcome(form, {
        ...base,
        status: "completed",
        endedBy: "draw",
        result: "1/2-1/2",
      }),
    ).toBe("Draw");
    expect(
      conversionOutcome(form, { ...base, status: "completed", result: "1-0" }),
    ).toBe("Not converted");
    expect(
      conversionOutcome(form, {
        ...base,
        options: { ...base.options, depth: 4 },
      }),
    ).toBe("Invalid assessment record");
  });
});
