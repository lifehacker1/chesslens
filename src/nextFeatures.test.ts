import { describe, it, expect } from "vitest";
import { Chess } from "chess.js";
import {
  advancePlay,
  newPlaySession,
  playPgn,
  validatePlay,
} from "./playStorage";
import { bundledEngines } from "./engine";
import { skillPacks, skillPosition } from "./StarterSkills";
import { lessons } from "./learning";
import { masterOpenings } from "./openingCatalogue";
describe("play setup and lesson content", () => {
  it("starts and restores each opponent and resets daily clocks after each move", () => {
    for (const engine of [
      ...bundledEngines,
      { id: "custom", name: "My engine", url: "./engine/custom.js" },
    ]) {
      const s = newPlaySession(undefined, "w", undefined, 86400000, 0, "club", {
        engine,
      });
      const next = advancePlay(s, "e2e4", s.createdAt + 360000);
      expect(next.clock?.remaining.w).toBe(86400000);
      expect(validatePlay(next).options.engine).toEqual(engine);
      expect(playPgn(next)).toContain('[TimeControl "1/86400"]');
    }
  });
  it("has a legal solution for each skill from both sides and each multi-move endgame", () => {
    for (const pack of skillPacks)
      for (const black of [false, true]) {
        const p = skillPosition(pack, black);
        expect(new Chess(p.fen).move(p.move)).toBeTruthy();
      }
    for (const lesson of lessons.filter((l) => l.continuation)) {
      const board = new Chess(lesson.fen);
      for (const move of [lesson.answer, ...lesson.continuation!])
        expect(board.move(move)).toBeTruthy();
    }
    for (const eco of ["C11", "E97", "D02", "D15", "C45", "A20"]) {
      const model = masterOpenings.find((m) => m.eco === eco)!;
      expect(model.replay.moves.length).toBeGreaterThan(model.line.length);
      expect(model.checkpoints.length).toBeGreaterThanOrEqual(2);
    }
  });
});
