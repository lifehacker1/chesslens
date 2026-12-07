import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { fiveMinutes } from "./playClock";
import {
  advancePlay,
  describePlayStrength,
  drawPlay,
  newPlaySession,
  playBoard,
  playPgn,
  resignPlay,
  settlePlayTimeout,
  undoPlayTurn,
  validatePlay,
} from "./playStorage";
describe("played games", () => {
  it("adds the preset increment to the mover and preserves it through a saved game", () => {
    const start = newPlaySession(undefined, "w", undefined, 180_000, 2_000);
    const after = advancePlay(start, "e2e4", start.clock!.startedAt! + 1000);
    expect(after.clock?.remaining).toEqual({ w: 181_000, b: 180_000 });
    expect(validatePlay(JSON.parse(JSON.stringify(after)))).toEqual(after);
    expect(playPgn(after)).toContain('[TimeControl "180+2"]');
  });
  it("charges the mover's clock, expires before accepting a late reply and validates the saved result", () => {
    const start = newPlaySession(undefined, "b", undefined, fiveMinutes);
    const since = start.clock!.startedAt!;
    const reply = advancePlay(start, "e2e4", since + 2500);
    expect(reply.clock?.remaining).toEqual({
      w: fiveMinutes - 2500,
      b: fiveMinutes,
    });
    const expired = advancePlay(reply, "e7e5", since + 2500 + fiveMinutes);
    expect(expired.moves).toEqual(["e2e4"]);
    expect(expired).toMatchObject({
      endedBy: "timeout",
      result: "1-0",
      status: "completed",
    });
    expect(expired.clock).toMatchObject({
      remaining: { b: 0 },
      startedAt: null,
    });
    expect(settlePlayTimeout(expired, since + 600_000)).toBe(expired);
    expect(validatePlay(JSON.parse(JSON.stringify(expired)))).toEqual(expired);
    expect(playPgn(expired)).toContain('[Termination "time forfeit"]');
  });
  it("reconstructs games and undoes a full human/engine turn", () => {
    const start = newPlaySession();
    const next = advancePlay(advancePlay(start, "e2e4"), "e7e5");
    expect(playBoard(next).history()).toEqual(["e4", "e5"]);
    expect(undoPlayTurn(next).moves).toEqual([]);
    expect(start.moves).toEqual([]);
    expect(validatePlay(JSON.parse(JSON.stringify(next)))).toEqual(next);
  });
  it("undoes a pending engine turn and a black human turn", () => {
    expect(undoPlayTurn(advancePlay(newPlaySession(), "e2e4")).moves).toEqual(
      [],
    );
    const start = newPlaySession(undefined, "b");
    const next = advancePlay(
      advancePlay(advancePlay(start, "e2e4"), "e7e5"),
      "g1f3",
    );
    expect(undoPlayTurn(next).moves).toEqual(["e2e4"]);
  });
  it("preserves FEN turn, castling, en passant and PGN setup headers", () => {
    const fen = "r3k2r/8/8/3pP3/8/8/8/R3K2R w KQkq d6 0 20";
    const s = newPlaySession(fen);
    expect(playBoard(advancePlay(s, "e5d6")).get("d5")).toBeUndefined();
    expect(playBoard(advancePlay(s, "e1g1")).get("f1")?.type).toBe("r");
    const black = newPlaySession("4k3/8/8/8/8/8/8/R3K3 b - - 0 20", "b");
    const next = advancePlay(black, "e8f7"),
      pgn = playPgn(next);
    expect(pgn).toContain('[SetUp "1"]');
    expect(pgn).toContain("20. ... Kf7");
    const imported = new Chess();
    imported.loadPgn(pgn);
    expect(imported.fen()).toBe(playBoard(next).fen());
  });
  it("supports underpromotion and ends checkmates", () => {
    const s = newPlaySession("7k/P7/8/8/8/8/8/4K3 w - - 0 1");
    expect(playBoard(advancePlay(s, "a7a8n")).get("a8")?.type).toBe("n");
    let mate = newPlaySession();
    for (const move of ["f2f3", "e7e5", "g2g4", "d8h4"])
      mate = advancePlay(mate, move);
    expect(mate.status).toBe("completed");
    expect(mate.result).toBe("0-1");
    expect(() => advancePlay(mate, "a2a3")).toThrow();
    expect(undoPlayTurn(mate).status).toBe("in-progress");
  });
  it("detects repetition from complete move history", () => {
    let s = newPlaySession();
    for (const move of [
      "g1f3",
      "g8f6",
      "f3g1",
      "f6g8",
      "g1f3",
      "g8f6",
      "f3g1",
      "f6g8",
    ])
      s = advancePlay(s, move);
    expect(s.result).toBe("1/2-1/2");
    expect(s.status).toBe("completed");
  });
  it("rejects corrupt sessions, results and unsafe workers", () => {
    const s = newPlaySession();
    expect(() => validatePlay({ ...s, moves: ["e2e5"] })).toThrow();
    expect(() => validatePlay({ ...s, status: "completed" })).toThrow();
    expect(() => validatePlay({ ...s, version: 2 })).toThrow();
    expect(() =>
      validatePlay({
        ...s,
        options: {
          ...s.options,
          engine: { ...s.options.engine, url: "https://example.com/evil.js" },
        },
      }),
    ).toThrow();
  });
  it("supports opponent strength presets and validates resign and agreed draw endings", () => {
    const club = newPlaySession(
      undefined,
      "w",
      undefined,
      undefined,
      undefined,
      "club",
    );
    expect(club.options.depth).toBe(8);
    expect(describePlayStrength(club.options)).toBe("Club · Depth 8");
    const played = advancePlay(advancePlay(club, "e2e4"), "e7e5");
    const resigned = resignPlay(played);
    expect(resigned).toMatchObject({
      status: "completed",
      endedBy: "resign",
      result: "0-1",
    });
    expect(validatePlay(JSON.parse(JSON.stringify(resigned)))).toEqual(resigned);
    expect(playPgn(resigned)).toContain('[Termination "normal"]');

    const drawn = drawPlay(played);
    expect(drawn).toMatchObject({
      status: "completed",
      endedBy: "draw",
      result: "1/2-1/2",
    });
    expect(validatePlay(JSON.parse(JSON.stringify(drawn)))).toEqual(drawn);
    expect(playPgn(drawn)).toContain('[Termination "agreement"]');
    expect(() => validatePlay({ ...drawn, result: "1-0" })).toThrow();
  });
});
