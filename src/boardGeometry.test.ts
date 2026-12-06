import { expect, it } from "vitest";
import { Chess, type Square } from "chess.js";
import { isDarkSquare } from "./boardGeometry";
it("matches chess rules for all 64 square colours regardless of orientation", () => {
  const chess = new Chess();
  const squares = Array.from(
    { length: 64 },
    (_, i) => `${"abcdefgh"[i % 8]}${1 + Math.floor(i / 8)}` as Square,
  );
  for (const order of [squares, [...squares].reverse()])
    for (const square of order)
      expect(isDarkSquare(square)).toBe(chess.squareColor(square) === "dark");
  expect(isDarkSquare("a1")).toBe(true);
  expect(isDarkSquare("h1")).toBe(false);
  expect(isDarkSquare("a8")).toBe(false);
});
