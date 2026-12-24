import { expect, it } from "vitest";
import { Chess } from "chess.js";
import { assessDecision } from "./championshipDecision";
const score = (cp: number, best: string) => ({ best, cp, depth: 12 });
it("uses a comparable candidate first and assesses Black from Black’s perspective", () => {
  const board = new Chess();
  const root = { ...score(10, "d2d4"), lines: [score(-9, "e2e4")] };
  expect(
    assessDecision(board.fen(), "e2e4", root, score(-250, "e7e5")).accepted,
  ).toBe(true);
  expect(
    assessDecision(
      board.fen(),
      "e2e4",
      { ...root, lines: [score(-12, "e2e4")] },
      score(5, "e7e5"),
    ).accepted,
  ).toBe(false);
  board.move("e4");
  expect(
    assessDecision(board.fen(), "e7e5", score(-10, "c7c5"), score(200, "g1f3")),
  ).toMatchObject({ accepted: false, reply: "Nf3" });
  expect(
    assessDecision(board.fen(), "e7e5", score(-10, "c7c5"), score(5, "g1f3"))
      .accepted,
  ).toBe(true);
});
