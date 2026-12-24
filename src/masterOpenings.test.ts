import { describe, expect, it } from "vitest";
import { Chess, DEFAULT_POSITION } from "chess.js";
import { masterOpenings } from "./openingCatalogue";

describe("Master Openings catalogue", () => {
  it.each([
    ["italian", "C54", 49, "Bc4"],
    ["ruy-lopez", "C65", 39, "Bb5"],
    ["queens-gambit", "D20", 66, "c4"],
    ["sicilian", "B44", 33, "c5"],
    ["caro-kann", "B15", 21, "c6"],
  ])(
    "ships a complete, legal %s model game",
    (id, eco, plies, firstKeyMove) => {
      const opening = masterOpenings.find((item) => item.id === id)!;
      expect(opening.eco).toBe(eco);
      expect(opening.replay.moves).toHaveLength(plies);
      expect(opening.replay.headers.Result).toBe(opening.model.result);
      expect(opening.fens[0]).toBe(DEFAULT_POSITION);
      expect(opening.line[opening.checkpoints[0].ply - 1].san).toBe(
        firstKeyMove,
      );
      expect(opening.checkpoints.at(-1)?.ply).toBe(opening.line.length);

      const board = new Chess();
      for (const [index, move] of opening.replay.moves.entries()) {
        board.move(move.lan);
        expect(board.fen()).toBe(opening.replay.fens[index + 1]);
      }
    },
  );

  it("expands to 26 verified White and Black repertoire openings with legal checkpoints", () => {
    expect(masterOpenings.length).toBe(26);
    expect(new Set(masterOpenings.map((o) => o.id)).size).toBe(26);
    expect(
      masterOpenings.filter((o) => o.repertoire === "white").length,
    ).toBeGreaterThanOrEqual(10);
    expect(
      masterOpenings.filter((o) => o.repertoire === "black").length,
    ).toBeGreaterThanOrEqual(10);
    for (const opening of masterOpenings) {
      expect(opening.model.source).toMatch(/^https:/);
      expect(opening.middlegameFocus.length).toBeGreaterThan(5);
      expect(opening.checkpoints.length).toBeGreaterThanOrEqual(2);
      expect(opening.checkpoints.at(-1)?.ply).toBe(opening.line.length);
      const board = new Chess();
      for (const [i, move] of opening.replay.moves.entries()) {
        board.move(move.lan);
        expect(board.fen(), `${opening.id} ply ${i + 1}`).toBe(
          opening.replay.fens[i + 1],
        );
      }
    }
  });
});
