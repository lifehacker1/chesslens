import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { buildChampionshipPack, championshipPacks } from "./championshipPack";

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

it("checks each championship lesson against its attributed score", () => {
  expect(championshipPacks).toHaveLength(4);
  expect(new Set(championshipPacks.map((pack) => pack.id)).size).toBe(4);
  for (const item of championshipPacks) {
    const pack = buildChampionshipPack(item.id);
    expect(pack.source.source).toMatch(/^https:/);
    for (const point of pack.checkpoints) {
      const position = new Chess(point.fen);
      expect(position.move(point.uci).san).toBe(point.move);
      expect(position.fen()).toBe(pack.game.fens[point.ply + 1]);
    }
  }
  expect(() => buildChampionshipPack("missing")).toThrow();
});
