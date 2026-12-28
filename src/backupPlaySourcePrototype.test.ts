import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { newPlaySession, advancePlay, resignPlay } from "./playStorage";
import { validateRawPlaySourceRecord } from "./backupPlaySourcePrototype";

const raw = () => ({
  ...newPlaySession(undefined, "w", undefined, 180000, 2000),
  id: "fixture",
  revision: 3,
  title: "Café ♟",
});
const json = (v: unknown) => JSON.parse(JSON.stringify(v));

describe("raw Play source validation", () => {
  it("preserves raw clock, all metadata and exact logical bytes; legacy defaults stay absent", () => {
    const current = advancePlay(raw(), "e2e4", Date.now() + 1000);
    const r = validateRawPlaySourceRecord(current.id, current);
    expect(r.game).toEqual(json(current));
    expect(r.bytes).toBe(new Blob([JSON.stringify(current)]).size);
    const legacy = {
      ...current,
      sessionType: undefined,
      options: { ...current.options, cpuMode: undefined, useCache: undefined },
    };
    expect(validateRawPlaySourceRecord(legacy.id, legacy).game).toEqual(
      json(legacy),
    );
    const finished = resignPlay(current, current.updatedAt + 1000);
    expect(validateRawPlaySourceRecord(current.id, finished).game).toEqual(
      json(finished),
    );
  });
  it("preserves valid prior move and review branch provenance", () => {
    const pgn = "1. e4 e5 2. Nf3 Nc6 *";
    const board = new Chess();
    board.move("e4");
    board.move("e5");
    const s = {
      ...newPlaySession(
        board.fen(),
        "w",
        undefined,
        undefined,
        undefined,
        "club",
        {
          priorMoves: ["e2e4", "e7e5"],
          practiceSource: {
            kind: "review",
            label: "Review branch",
            pgn,
            ply: 2,
            branch: board.fen(),
            betterMovesOpen: true,
            alternativeCursor: { best: "g1f3", step: 1 },
          },
        },
      ),
      id: "review",
    };
    expect(validateRawPlaySourceRecord(s.id, s).game).toEqual(json(s));
    expect(() =>
      validateRawPlaySourceRecord(s.id, { ...s, priorMoves: ["d2d4", "e7e5"] }),
    ).toThrow();
    expect(() =>
      validateRawPlaySourceRecord(s.id, { ...s, source: { pgn, ply: 99 } }),
    ).toThrow(/source ply/);
    expect(() =>
      validateRawPlaySourceRecord(s.id, {
        ...s,
        source: { pgn: "1. e5 *", ply: 1 },
      }),
    ).toThrow();
  });
  it("rejects invalid shape, non-JSON, lossy normalization, illegal moves and limits", () => {
    const s = raw();
    const cases: unknown[] = [
      { ...s, id: "wrong" },
      { ...s, foo: "unknown" },
      { ...s, foo: undefined },
      { ...s, title: new Date() },
      { ...s, title: "x".repeat(121) },
      { ...s, revision: NaN },
      { ...s, createdAt: -0 },
      { ...s, options: { ...s.options, multiPV: 2 } },
      { ...s, options: { ...s.options, cpuMode: "maximum" } },
      {
        ...s,
        options: { ...s.options, engine: { ...s.options.engine, other: 1 } },
      },
      { ...s, clock: { ...s.clock, remaining: { w: 1, b: 2, x: 3 } } },
      { ...s, clock: null },
      { ...s, moves: ["e2e5"] },
      { ...s, moves: new Array(1) },
      { ...s, source: null },
      { ...s, status: "completed" },
      {
        ...s,
        practiceSource: {
          kind: "puzzle",
          label: "Test",
          puzzleId: "p",
          fen: s.startingFen,
          extra: 1,
        },
      },
    ];
    for (const bad of cases)
      expect(() => validateRawPlaySourceRecord(s.id, bad)).toThrow();
    expect(() => validateRawPlaySourceRecord(s.id, s, 100)).toThrow(
      /record byte limit/,
    );
  });
});
