import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { scorecardPairs } from "./scorecardPositions";
import evidence from "../data/scorecards/rook-v1-syzygy.json";

test("the blind rook-endgame pairings retain exact move keys and matching objectives", () => {
  const pinned = new Map(Object.entries(evidence));
  const seen = new Set<string>();
  expect(scorecardPairs).toHaveLength(3);
  for (const pair of scorecardPairs) {
    const expected = pair.objective.includes("draw") ? "draw" : "win";
    expect(new Chess(pair.before.fen).turn()).toBe(
      new Chess(pair.after.fen).turn(),
    );
    expect(pair.before.accepted.length).toBe(pair.after.accepted.length);
    for (const question of [pair.before, pair.after]) {
      expect(seen.has(question.fen)).toBe(false);
      seen.add(question.fen);
      const entry = pinned.get(question.fen)!;
      expect(entry.c).toBe(expected);
      const moves = new Chess(question.fen).moves({ verbose: true });
      expect(moves.map((m) => m.san).sort()).toEqual(
        entry.b.map(([san]) => san).sort(),
      );
      const accepted = new Set(
        entry.b
          .filter(
            ([, child]) => child === (expected === "win" ? "loss" : "draw"),
          )
          .map(([san]) => san),
      );
      expect(
        moves
          .filter((m) => accepted.has(m.san))
          .map((m) => m.lan)
          .sort(),
      ).toEqual([...question.accepted].sort());
    }
  }
});
