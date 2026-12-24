import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  advancedTactics,
  isAdvancedTacticsProgress,
  solvesAdvancedTactic,
} from "./brilliancyPack";

describe("Advanced tactics & Brilliant moves packs", () => {
  it("ships 12 legal multi-ply combinations across Brilliant (!!) and GM Motifs", () => {
    expect(advancedTactics).toHaveLength(12);
    expect(new Set(advancedTactics.map((t) => t.id)).size).toBe(12);
    expect(
      advancedTactics.filter((t) => t.category === "brilliance").length,
    ).toBe(6);
    expect(advancedTactics.filter((t) => t.category === "motifs").length).toBe(
      6,
    );

    for (const tactic of advancedTactics) {
      const board = new Chess(tactic.fen);
      expect(solvesAdvancedTactic(tactic, tactic.answer), tactic.id).toBe(true);
      expect(solvesAdvancedTactic(tactic, "a1a8"), tactic.id).toBe(false);
      expect(tactic.hints).toHaveLength(3);

      const line = [tactic.answer, ...(tactic.continuation ?? [])];
      for (const uci of line) {
        const move = board.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4],
        });
        expect(move, `${tactic.id}:${uci}`).toBeTruthy();
      }

      for (const wrongUci of Object.keys(tactic.refutations ?? {})) {
        const probe = new Chess(tactic.fen);
        expect(
          probe.move({
            from: wrongUci.slice(0, 2),
            to: wrongUci.slice(2, 4),
            promotion: wrongUci[4],
          }),
          `${tactic.id}:refutation:${wrongUci}`,
        ).toBeTruthy();
      }
    }

    // Spot-check outcomes on signature combinations
    const stalemate = advancedTactics.find(
      (t) => t.id === "defensive-stalemate-brilliance",
    )!;
    const sb = new Chess(stalemate.fen);
    for (const uci of [stalemate.answer, ...(stalemate.continuation ?? [])]) {
      sb.move({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
    }
    expect(sb.isStalemate()).toBe(true);

    const quietQueen = advancedTactics.find(
      (t) => t.id === "quiet-queen-en-prise",
    )!;
    const qb = new Chess(quietQueen.fen);
    for (const uci of [quietQueen.answer, ...(quietQueen.continuation ?? [])]) {
      qb.move({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
    }
    expect(qb.isCheckmate()).toBe(true);
  });

  it("validates saved completion progress", () => {
    expect(isAdvancedTacticsProgress(["opera-queen-brilliancy"])).toBe(true);
    expect(isAdvancedTacticsProgress(["nonexistent"])).toBe(false);
  });
});
