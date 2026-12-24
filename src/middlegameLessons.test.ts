import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  isMiddlegameProgress,
  middlegameLessons,
  solvesMiddlegameLesson,
} from "./middlegameLessons";

describe("Middlegame classroom lessons", () => {
  it("ships 12 unique, legal multi-phase strategic lessons across all three modules", () => {
    expect(middlegameLessons).toHaveLength(12);
    expect(new Set(middlegameLessons.map((l) => l.id)).size).toBe(12);
    for (const mod of ["structures", "activity", "attack"] as const) {
      expect(
        middlegameLessons.filter((l) => l.module === mod).length,
      ).toBeGreaterThanOrEqual(4);
    }

    for (const lesson of middlegameLessons) {
      const board = new Chess(lesson.fen);
      expect(solvesMiddlegameLesson(lesson, lesson.answer), lesson.id).toBe(
        true,
      );
      expect(solvesMiddlegameLesson(lesson, "a1a8"), lesson.id).toBe(false);

      const line = [lesson.answer, ...(lesson.continuation ?? [])];
      for (const uci of line) {
        const move = board.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4],
        });
        expect(move, `${lesson.id}:${uci}`).toBeTruthy();
      }

      for (const wrongUci of Object.keys(lesson.refutations ?? {})) {
        const probe = new Chess(lesson.fen);
        expect(
          probe.move({
            from: wrongUci.slice(0, 2),
            to: wrongUci.slice(2, 4),
            promotion: wrongUci[4],
          }),
          `${lesson.id}:refutation:${wrongUci}`,
        ).toBeTruthy();
      }
    }
  });

  it("validates stored middlegame completion arrays safely", () => {
    expect(isMiddlegameProgress(["iqp-break", "hook-pawn"])).toBe(true);
    expect(isMiddlegameProgress(["unknown-lesson"])).toBe(false);
    expect(isMiddlegameProgress("not-an-array")).toBe(false);
  });
});
