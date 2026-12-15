import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { buildChampionshipPack } from "./championshipPack";

describe("Havana championship training", () => {
  it("uses six distinct legal positions from the real score", () => {
    const pack = buildChampionshipPack();
    expect(pack.source.id).toBe("capablanca-lasker-1921-game-10");
    expect(pack.checkpoints.map((point) => point.phase)).toEqual([
      "Opening",
      "Middlegame",
      "Middlegame",
      "Middlegame",
      "Endgame",
      "Endgame",
    ]);
    for (const point of pack.checkpoints) {
      const board = new Chess(point.fen);
      expect(board.move(point.uci).san).toBe(point.move);
      expect(board.fen()).toBe(point.recorded.after);
    }
  });
});
