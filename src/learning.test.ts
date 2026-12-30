import { describe, it, expect } from "vitest";
import { Chess } from "chess.js";
import { parseGame, type Evaluation } from "./game";
import {
  criticalMoments,
  legalLine,
  lessons,
  nextPractice,
  resumeEndgameLesson,
  solvesLesson,
  explainMove,
} from "./learning";
import openings from "./openings.json";
import { masterGames } from "./masterGames";
import { championships, grandmasters } from "./masterArchive";
const e = (cp: number, best: string): Evaluation => ({ cp, best, depth: 12 });
describe("learning chess rules", () => {
  it("retains only the legal prefix of an engine variation", () => {
    const c = new Chess();
    const line = legalLine(c.fen(), ["e2e4", "e7e5", "e1e8", "g1f3"]);
    expect(line.map((m) => m.san)).toEqual(["e4", "e5"]);
    expect(new Chess(line[1].fen).turn()).toBe("w");
  });
  it("preserves castling, en passant and underpromotion", () => {
    const promotion = legalLine("7k/P7/8/8/8/8/8/7K w - - 0 1", ["a7a8n"]);
    expect(new Chess(promotion[0].fen).get("a8")?.type).toBe("n");
    expect(
      legalLine("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", ["e1g1"])[0].san,
    ).toBe("O-O");
    expect(legalLine("7k/8/8/3pP3/8/8/8/7K w - d6 0 1", ["e5d6"])[0].san).toBe(
      "exd6",
    );
  });
  it("only flags analysed moves and normalises losses for both colours", () => {
    const g = parseGame("1. e4 e5 *");
    const result = criticalMoments(g, {
      0: e(300, "d2d4"),
      1: e(-300, "c7c5"),
      2: e(300, "g1f3"),
    });
    expect(result).toHaveLength(2);
    expect(result[0].loss).toBeCloseTo(result[1].loss);
    expect(criticalMoments(g, { 0: e(300, "d2d4") })).toEqual([]);
  });
  it("does not invent engine commentary before results exist", () => {
    const facts = explainMove(parseGame("1. e4 *"), 1, {}).join(" ");
    expect(facts).toContain("Analyse both positions");
    expect(facts).not.toContain("engine prefers");
  });
  it("gives each curated lesson a legal working solution", () => {
    const answers = [
      "e3e4",
      "e5e6",
      "a3e3",
      "g6g7",
      "a7a8",
      "c7c8n",
      "d4e5",
      "a3a7",
    ];
    lessons.forEach((l, i) => {
      const first = answers[i] ?? l.answer;
      expect(solvesLesson(l, first), l.name).toBe(true);
      expect(solvesLesson(l, "a1a8")).toBe(false);
      const root = new Chess(l.fen);
      const otherKing = root
        .board()
        .flat()
        .find((piece) => piece?.type === "k" && piece.color !== root.turn())!;
      // Chess.js validates FEN syntax, not unreachable diagrams where the
      // side NOT to move is in check. Reject those independently.
      expect(root.isAttacked(otherKing.square, root.turn()), l.id).toBe(false);
      for (const choice of [first, ...(l.alternates ?? [])]) {
        expect(solvesLesson(l, choice), `${l.id}:${choice}`).toBe(true);
        const board = new Chess(l.fen);
        for (const move of [choice, ...(l.continuation ?? [])]) {
          expect(board.move(move), `${l.id}:${move}`).toBeTruthy();
        }
      }
    });
    expect(lessons).toHaveLength(31);
    expect(new Set(lessons.map((l) => l.id)).size).toBe(31);
  });
  it("rejects losing moves and checks corrected terminal geometry", () => {
    const get = (id: string) => lessons.find((lesson) => lesson.id === id)!;
    const square = get("square-of-pawn");
    expect(solvesLesson(square, "e4d4")).toBe(false);
    expect(solvesLesson(square, "e4d5")).toBe(true);
    const defence = get("philidor-back-rank-switch");
    expect(solvesLesson(defence, "b6b1")).toBe(false);
    for (const move of ["b6b2", "b6b3", "b6b4"])
      expect(solvesLesson(defence, move)).toBe(true);
    const triangle = get("triangulation");
    expect(solvesLesson(triangle, "c6d5")).toBe(false);
    for (const move of ["c6b6", "c6d6"])
      expect(solvesLesson(triangle, move)).toBe(true);
    const mate = get("queen-seventh");
    const queen = new Chess(mate.fen);
    expect(queen.move(mate.answer).san).toBe("Qxe2#");
    expect(queen.isCheckmate()).toBe(true);
    const corner = get("queen-stalemate-corner");
    const board = new Chess(corner.fen);
    for (const move of [corner.answer, ...corner.continuation!])
      board.move(move);
    expect(board.isStalemate()).toBe(true);
    expect(board.isCheckmate()).toBe(false);
    const bridge = get("lucena-full-bridge");
    const rookEnding = new Chess(bridge.fen);
    for (const move of [bridge.answer, ...bridge.continuation!])
      rookEnding.move(move);
    expect(rookEnding.get("d8")).toEqual({ type: "q", color: "w" });
    expect(rookEnding.get("d4")).toEqual({ type: "k", color: "w" });
    expect(rookEnding.board().flat().filter(Boolean)).toHaveLength(3);
  });
  it("completes the winning king triangle with the same placement and opposite turn", () => {
    const lesson = lessons.find((l) => l.id === "triangulation-win")!;
    const start = new Chess(lesson.fen);
    expect(start.turn()).toBe("w");
    const first = start
      .moves({ verbose: true })
      .map((move) => move.from + move.to);
    expect(first.sort()).toEqual(["g5f4", "g5f5", "g5g4", "g5h5", "h4h5"]);
    for (const move of first)
      expect(solvesLesson(lesson, move)).toBe(move === "g5h5");
    const line = legalLine(lesson.fen, [
      lesson.answer,
      ...lesson.continuation!,
    ]);
    expect(line.map((p) => p.san)).toEqual(["Kh5", "Kh8", "Kg4", "Kh7", "Kg5"]);
    expect(line[4].fen.split(" ")[0]).toBe(lesson.fen.split(" ")[0]);
    expect(new Chess(line[4].fen).turn()).toBe("b");
    expect(lesson.stepHints).toHaveLength(3);
    expect(lesson.stepFeedback).toHaveLength(3);
    for (const step of [2, 4, 5]) {
      expect(resumeEndgameLesson(lesson, line[step - 1].fen)).toEqual({
        fen: line[step - 1].fen,
        step,
        updated: false,
      });
    }
  });
  it("resumes exact alternate lines and resets obsolete or invalid lesson sources", () => {
    const lesson = lessons.find((l) => l.id === "philidor-back-rank-switch")!;
    for (const first of [lesson.answer, ...lesson.alternates!]) {
      const line = legalLine(lesson.fen, [first, ...lesson.continuation!]);
      expect(resumeEndgameLesson(lesson, line[1].fen)).toEqual({
        fen: line[1].fen,
        step: 2,
        updated: false,
      });
      expect(resumeEndgameLesson(lesson, line[2].fen)).toEqual({
        fen: line[2].fen,
        step: 3,
        updated: false,
      });
    }
    const obsolete = legalLine(lesson.fen, ["b6b1", "h1h8"])[1].fen;
    expect(resumeEndgameLesson(lesson, obsolete)).toEqual({
      fen: lesson.fen,
      step: 0,
      updated: true,
    });
    const oldQueen = "8/8/8/8/8/3K4/3Qp3/4k3 w - - 0 1";
    const corrected = lessons.find((l) => l.id === "queen-seventh")!;
    expect(resumeEndgameLesson(corrected, oldQueen)).toEqual({
      fen: corrected.fen,
      step: 0,
      updated: true,
    });
    const keys = lessons.find((l) => l.id === "key-squares-sixth")!;
    const alternate = legalLine(keys.fen, ["d5e6", ...keys.continuation!]);
    expect(resumeEndgameLesson(keys, alternate[1].fen)).toEqual({
      fen: alternate[1].fen,
      step: 2,
      updated: false,
    });
    expect(resumeEndgameLesson(keys, "invalid").updated).toBe(true);
  });
  it("validates every curated master game turning point with legal chess moves", () => {
    expect(masterGames.length).toBeGreaterThanOrEqual(4);
    for (const pack of masterGames) {
      expect(pack.turningPoints.length).toBeGreaterThan(0);
      for (const tp of pack.turningPoints) {
        const board = new Chess(tp.fen);
        expect(board.turn(), `${pack.id} ply ${tp.ply}`).toBe(tp.side);
        const move = board.move({
          from: tp.solutionUci.slice(0, 2),
          to: tp.solutionUci.slice(2, 4),
          promotion: tp.solutionUci[4],
        });
        expect(move.san, `${pack.id} ply ${tp.ply}`).toBe(tp.playedSan);
      }
    }
  });
  it("links archive profiles and championships to complete, legal game records", () => {
    const records = new Map(masterGames.map((game) => [game.id, game]));
    for (const entry of [...grandmasters, ...championships]) {
      expect(entry.gameIds.length).toBeGreaterThan(0);
      for (const id of entry.gameIds) expect(records.has(id), id).toBe(true);
    }
    const expected = [
      ["aronian-anand-wijk-2013", 46, "0-1", ["Nde5", "Bxd4+", "Be3"]],
      ["capablanca-lasker-1921-game-10", 136, "0-1", ["a4", "Ra2"]],
      ["tal-botvinnik-1960-game-6", 93, "0-1", ["Nf4", "f3"]],
      ["fischer-spassky-1972-game-6", 81, "1-0", ["e4", "Rcf1"]],
    ] as const;
    for (const [id, plies, result, moves] of expected) {
      const record = records.get(id)!;
      const game = parseGame(record.pgn);
      expect(game.moves).toHaveLength(plies);
      expect(game.headers.Result).toBe(result);
      expect(record.source).toMatch(/^https:/);
      expect(record.turningPoints.map((point) => point.playedSan)).toEqual(
        moves,
      );
    }
  });
  it("schedules assisted practice sooner and increases successful intervals", () => {
    expect(nextPractice(0, false, 0)).toEqual({ streak: 1, due: 86400000 });
    expect(nextPractice(1, false, 0).due).toBe(3 * 86400000);
    expect(nextPractice(4, true, 0)).toEqual({ streak: 0, due: 600000 });
  });
  it("vendors reproducible legal opening positions", () => {
    for (const o of openings) {
      const line = legalLine(new Chess().fen(), o.moves);
      expect(line.length, o.name).toBe(o.moves.length);
      expect(line.at(-1)?.fen.split(" ").slice(0, 4).join(" "), o.name).toBe(
        o.position,
      );
    }
  }, 60000);
});

import { validateLearning } from "./learningStorage";
describe("learning storage validation", () => {
  it("rejects future versions and discards corrupt source evidence", () => {
    expect(() =>
      validateLearning({ version: 2, puzzles: [], completed: [] }),
    ).toThrow("Unsupported");
    const before = { cp: 0, best: "e2e4", depth: 12 };
    const p = {
      id: "one",
      fen: new Chess().fen(),
      pgn: "1. e4 *",
      ply: 1,
      title: "Test",
      before,
      attempts: 0,
      streak: 0,
      due: 0,
    };
    expect(
      validateLearning({
        version: 1,
        puzzles: [p],
        completed: ["opposition", "opposition", "unknown"],
      }).completed,
    ).toEqual(["opposition"]);
    expect(
      validateLearning({
        version: 1,
        puzzles: [{ ...p, fen: "invalid" }],
        completed: [],
      }).puzzles,
    ).toEqual([]);
    expect(
      validateLearning({
        version: 1,
        puzzles: [{ ...p, before: { ...before, lines: "invalid" } }],
        completed: [],
      }).puzzles,
    ).toEqual([]);
  });
});
