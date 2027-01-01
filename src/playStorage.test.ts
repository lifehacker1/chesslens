import { describe, expect, it, vi } from "vitest";
import { Chess } from "chess.js";
import { fiveMinutes } from "./playClock";
import {
  advancePlay,
  checkpointPlayClocks,
  clockCheckpointKey,
  resolveSavedPlayCheckpoint,
  readSavedPlay,
  freezeSavedPlayClocks,
  pausePlayClocks,
  playElapsedClock,
  resumePlayClocks,
  describePlaySource,
  describePlayStrength,
  drawPlay,
  newPlaySession,
  playBoard,
  playPgn,
  playSessionBoard,
  resignPlay,
  resolvePlaySessionType,
  settlePlayTimeout,
  undoPlayTurn,
  validatePlay,
} from "./playStorage";
describe("played games", () => {
  it("adjudicates a zero clock checkpoint before a paused game can move", () => {
    const game = newPlaySession(undefined, "w", undefined, fiveMinutes);
    const paused = pausePlayClocks(game, game.clock!.startedAt! + fiveMinutes);
    expect(paused.clock?.startedAt).toBeNull();
    expect(settlePlayTimeout(paused)).toMatchObject({
      result: "0-1",
      endedBy: "timeout",
    });
    expect(advancePlay(paused, "e2e4").moves).toEqual([]);
  });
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
  it("writes and reads exact bare-king timeout draws and preserves legacy timeout wins", () => {
    for (const [fen, flag, legacy, move] of [
      ["r3k3/8/8/8/8/8/8/4K3 b - - 0 1", "b", "1-0", "a8a7"],
      ["4k3/8/8/8/8/8/8/R3K3 w - - 0 1", "w", "0-1", "a1a2"],
    ] as const) {
      const start = newPlaySession(fen, flag, undefined, 180_000, 2_000);
      const s = {
        ...start,
        clock: {
          ...start.clock!,
          remaining: { ...start.clock!.remaining, [flag]: 500 },
          startedAt: 1000,
        },
      };
      expect(settlePlayTimeout(s, 1499)).toBe(s);
      const expired = settlePlayTimeout(s, 1500);
      expect(expired).toMatchObject({
        status: "completed",
        endedBy: "timeout",
        result: "1/2-1/2",
      });
      expect(advancePlay(s, move, 1500)).toEqual(expired);
      expect(expired.moves).toEqual([]);
      expect(expired.clock).toMatchObject({
        remaining: { [flag]: 0 },
        startedAt: null,
      });
      expect(expired.updatedAt).toBe(1500);
      // Reader-first compatibility: legacy decisive records remain readable.
      const old = { ...expired, result: legacy };
      expect(readSavedPlay(JSON.parse(JSON.stringify(old)))).toEqual(old);
      const drawn = expired;
      expect(readSavedPlay(JSON.parse(JSON.stringify(drawn)))).toEqual(drawn);
      const pgn = playPgn(drawn);
      expect(pgn).toContain('[Result "1/2-1/2"]');
      expect(pgn).toContain('[Termination "time forfeit"]');
      expect(pgn).not.toContain("agreement");
      expect(new Chess(drawn.startingFen).isGameOver()).toBe(false);
      expect(() =>
        validatePlay({
          ...drawn,
          clock: {
            ...drawn.clock!,
            remaining: { ...drawn.clock!.remaining, [flag]: 1 },
          },
        }),
      ).toThrow("Invalid timeout result");
    }
    // The bare king is the side that flags; the rook side can mate.
    const start = newPlaySession(
      "r3k3/8/8/8/8/8/8/4K3 w - - 0 1",
      "w",
      undefined,
      180_000,
      2_000,
    );
    const expired = settlePlayTimeout(start, start.clock!.startedAt! + 180_000);
    expect(expired.result).toBe("0-1");
    expect(() => validatePlay({ ...expired, result: "1/2-1/2" })).toThrow(
      "Invalid timeout result",
    );
  });
  it("uses the replayed board after the final nonking piece is captured", () => {
    const start = newPlaySession(
      "4k3/r7/8/8/8/8/8/R3K3 w - - 0 1",
      "w",
      undefined,
      180_000,
      2_000,
    );
    const t = start.clock!.startedAt!;
    const capture = advancePlay(start, "a1a7", t + 1000);
    const reply = advancePlay(capture, "e8f8", t + 2000);
    expect(reply.status).toBe("in-progress");
    const deadline = t + 2000 + reply.clock!.remaining.w;
    expect(settlePlayTimeout(reply, deadline - 1)).toBe(reply);
    const draw = advancePlay(reply, "a7a8", deadline);
    expect(draw).toMatchObject({
      moves: ["a1a7", "e8f8"],
      status: "completed",
      endedBy: "timeout",
      result: "1/2-1/2",
      updatedAt: deadline,
    });
    expect(validatePlay(JSON.parse(JSON.stringify(draw)))).toEqual(draw);
    expect(playPgn(draw)).toContain('[Result "1/2-1/2"]');
  });
  it("pauses both countdown and elapsed clocks without charging time away", () => {
    const start = newPlaySession(undefined, "w", undefined, 180_000, 2_000);
    const t = start.clock!.startedAt!;
    const paused = pausePlayClocks(start, t + 5_000);
    expect(paused.clock).toMatchObject({
      remaining: { w: 175_000, b: 180_000 },
      startedAt: null,
    });
    expect(validatePlay(JSON.parse(JSON.stringify(paused)))).toEqual(paused);
    expect(settlePlayTimeout(paused, t + 600_000)).toBe(paused);
    const resumed = resumePlayClocks(paused, t + 600_000);
    expect(advancePlay(resumed, "e2e4", t + 602_000).clock?.remaining).toEqual({
      w: 175_000,
      b: 180_000,
    });
    expect(freezeSavedPlayClocks(start).clock?.remaining).toEqual(
      start.clock?.remaining,
    );
    const untimed = newPlaySession();
    const stop = pausePlayClocks(untimed, untimed.createdAt + 3_000);
    expect(playElapsedClock(stop)).toEqual({
      spent: { w: 3000, b: 0 },
      startedAt: null,
    });
    const restarted = resumePlayClocks(stop, untimed.createdAt + 900_000);
    expect(
      playElapsedClock(pausePlayClocks(restarted, untimed.createdAt + 902_000))
        .spent.w,
    ).toBe(5000);
  });
  it("recovers a stopped checkpoint only for the same saved revision", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      setItem: (key: string, value: string) => values.set(key, value),
      getItem: (key: string) => values.get(key) ?? null,
    });
    try {
      const start = newPlaySession(undefined, "w", undefined, 180_000, 2_000);
      const t = start.clock!.startedAt!;
      checkpointPlayClocks(start, t + 5_000);
      const restored = readSavedPlay(start);
      expect(restored.clock).toMatchObject({
        remaining: { w: 175_000, b: 180_000 },
        startedAt: null,
      });
      expect(readSavedPlay({ ...start, revision: 1 }).clock?.remaining).toEqual(
        start.clock?.remaining,
      );
      const next = { ...resumePlayClocks(restored, t + 100_000), revision: 1 };
      checkpointPlayClocks(next, t + 101_000);
      checkpointPlayClocks(start, t + 10_000); // stale tab cannot overwrite revision 1
      expect(
        readSavedPlay({ ...restored, revision: 1 }).clock?.remaining.w,
      ).toBe(174_000);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("rotates checkpoint tokens in the same value; old and failed writes preserve clocks", () => {
    const start = newPlaySession(undefined, "w", undefined, 180000, 2000);
    const key = clockCheckpointKey(start.id);
    const t = start.clock!.startedAt!;
    const values = new Map<string, string>();
    let fail = false,
      writes = 0;
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => values.get(k) ?? null,
      setItem: (k: string, v: string) => {
        writes++;
        if (fail) throw new DOMException("quota", "QuotaExceededError");
        values.set(k, v);
      },
    });
    try {
      checkpointPlayClocks(start, t + 1000);
      const first = JSON.parse(values.get(key)!);
      expect(first.token).toMatch(/^[0-9a-f]{32}$/);
      checkpointPlayClocks(start, t + 1000);
      const second = JSON.parse(values.get(key)!);
      expect(second.token).not.toBe(first.token);
      expect(second.clock).toEqual(first.clock);
      expect(values.size).toBe(1);
      expect(writes).toBe(2);
      const newer = { ...start, revision: 2 };
      checkpointPlayClocks(newer, t + 4000);
      const before = values.get(key);
      checkpointPlayClocks(start, t + 5000);
      expect(values.get(key)).toBe(before);
      expect(writes).toBe(3);
      fail = true;
      checkpointPlayClocks(newer, t + 6000);
      expect(values.get(key)).toBe(before);
      expect(readSavedPlay(newer).clock?.remaining.w).toBe(176000);
      fail = false;
      // A legacy tokenless checkpoint remains readable, as does a
      // clock-only fallback if secure random is temporarily unavailable.
      const old = JSON.parse(before!);
      delete old.token;
      values.set(key, JSON.stringify(old));
      expect(resolveSavedPlayCheckpoint(newer, values.get(key)!).applied).toBe(
        true,
      );
      expect(readSavedPlay(newer).clock?.remaining.w).toBe(176000);
      vi.stubGlobal("crypto", {
        getRandomValues: () => {
          throw Error("random unavailable");
        },
      });
      checkpointPlayClocks(newer, t + 5000);
      expect(JSON.parse(values.get(key)!).token).toBeUndefined();
      expect(readSavedPlay(newer).clock?.remaining.w).toBe(175000);
    } finally {
      vi.unstubAllGlobals();
    }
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
    expect(validatePlay(JSON.parse(JSON.stringify(resigned)))).toEqual(
      resigned,
    );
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
  it("persists explicit sessionType, typed practice sources, legacy fallback, and prior-move repetition continuity", () => {
    const legacyNew = { ...newPlaySession() };
    delete legacyNew.sessionType;
    expect(validatePlay(legacyNew).sessionType).toBe("new-game");

    const legacyReview = {
      ...newPlaySession(undefined, "w", { pgn: "1. e4 e5 *", ply: 0 }),
    };
    delete legacyReview.sessionType;
    expect(validatePlay(legacyReview).sessionType).toBe("position-practice");
    expect(describePlaySource(legacyReview)).toBe("Review · Starting position");

    const openingFen = new Chess();
    for (const m of ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4"])
      openingFen.move(m);
    const practice = newPlaySession(
      openingFen.fen(),
      "b",
      undefined,
      undefined,
      undefined,
      "casual",
      {
        sessionType: "position-practice",
        priorMoves: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4"],
        practiceSource: {
          kind: "opening",
          label: "Italian Game · after 3. Bc4",
          openingId: "italian-c54",
          mode: "study",
          ply: 5,
        },
      },
    );
    expect(resolvePlaySessionType(practice)).toBe("position-practice");
    expect(describePlaySource(practice)).toBe("Italian Game · after 3. Bc4");
    expect(validatePlay(JSON.parse(JSON.stringify(practice)))).toEqual(
      practice,
    );
    expect(() =>
      validatePlay({
        ...practice,
        priorMoves: ["e2e4", "e7e5"],
      }),
    ).toThrow("Prior move history does not match starting FEN");
    expect(() =>
      validatePlay({
        ...practice,
        practiceSource: { ...practice.practiceSource, label: "" },
      }),
    ).toThrow();

    // Repetition WITH prior move history vs WITHOUT prior move history:
    const prefix = ["g1f3", "g8f6", "f3g1", "f6g8"];
    const handoffBoard = new Chess();
    for (const m of prefix) handoffBoard.move(m);
    let withPrior = newPlaySession(
      handoffBoard.fen(),
      "w",
      undefined,
      undefined,
      undefined,
      "casual",
      {
        sessionType: "position-practice",
        priorMoves: prefix,
        practiceSource: {
          kind: "opening",
          label: "Knight dance · after 2… Ng8",
          openingId: "italian-c54",
          mode: "study",
          ply: 4,
        },
      },
    );
    let withoutPrior = newPlaySession(handoffBoard.fen(), "w");
    for (const m of ["g1f3", "g8f6", "f3g1", "f6g8"]) {
      withPrior = advancePlay(withPrior, m);
      withoutPrior = advancePlay(withoutPrior, m);
    }
    expect(withPrior.status).toBe("completed");
    expect(withPrior.result).toBe("1/2-1/2");
    expect(withoutPrior.status).toBe("in-progress");
    expect(withoutPrior.result).toBe("*");
    // Undo stops strictly at handoff boundary (never undoes priorMoves):
    const undone = undoPlayTurn(undoPlayTurn(withPrior));
    expect(undone.moves).toEqual([]);
    expect(playSessionBoard(undone).history()).toEqual([]);
    expect(playBoard(undone).fen()).toBe(handoffBoard.fen());
    const pgn = playPgn(withPrior);
    expect(pgn).toContain('[Event "ChessLens position practice"]');
    expect(pgn).toContain('[Result "1/2-1/2"]');
  });
});

it("validates opponent Elo separately from unrestricted review options", () => {
  const session = newPlaySession(
    undefined,
    "w",
    undefined,
    undefined,
    undefined,
    "club",
    { targetElo: 1610 },
  );
  expect(validatePlay(JSON.parse(JSON.stringify(session))).targetElo).toBe(
    1610,
  );
  expect(playPgn(session)).toContain('ChessLensTargetElo "1610"');
  expect(session.options).not.toHaveProperty("targetElo");
  for (const targetElo of [1319, 3191, 1900.5, NaN]) {
    expect(() => validatePlay({ ...session, targetElo })).toThrow();
  }
  expect(() =>
    validatePlay({
      ...session,
      options: {
        ...session.options,
        engine: { ...session.options.engine, id: "lozza" },
      },
    }),
  ).toThrow();
});

it("round-trips optional guided Anand return metadata without changing legacy master game sources", () => {
  const legacy = {
    kind: "master-game",
    label: "Recorded Anand position",
    gameId: "aronian-anand-wijk-2013",
    pointIdx: 1,
    origin: "home",
  } as const;
  const base = newPlaySession(
    undefined,
    "b",
    undefined,
    undefined,
    undefined,
    "casual",
    {
      sessionType: "position-practice",
      practiceSource: legacy,
    },
  );
  expect(validatePlay(JSON.parse(JSON.stringify(base))).practiceSource).toEqual(
    legacy,
  );
  const guided = {
    ...base,
    practiceSource: { ...legacy, coachPath: "anand-v1" },
  };
  expect(
    validatePlay(JSON.parse(JSON.stringify(guided))).practiceSource,
  ).toEqual(guided.practiceSource);
  expect(() =>
    validatePlay({
      ...base,
      practiceSource: { ...legacy, coachPath: "unknown" },
    }),
  ).toThrow("Invalid master-game practice source");
});

describe("classical 60+30 reader compatibility", () => {
  it("preserves every existing tuple and accepts only the exact additional tuple", async () => {
    const { playTimeControls } = await import("./playClock");
    for (const { initialMs, incrementMs } of playTimeControls) {
      const old = newPlaySession(
        undefined,
        "w",
        undefined,
        initialMs,
        incrementMs,
      );
      expect(validatePlay(JSON.parse(JSON.stringify(old)))).toEqual(old);
    }
    const classical = newPlaySession(
      undefined,
      "w",
      undefined,
      3_600_000,
      30_000,
    );
    expect(validatePlay(JSON.parse(JSON.stringify(classical)))).toEqual(
      classical,
    );
    for (const [initialMs, incrementMs] of [
      [3_600_000, 0],
      [3_600_000, 29_999],
      [3_600_001, 30_000],
      [1_800_000, 30_000],
    ]) {
      const bad = newPlaySession(
        undefined,
        "w",
        undefined,
        initialMs,
        incrementMs,
      );
      expect(() => validatePlay(bad)).toThrow("Invalid play clock");
    }
    expect(() =>
      validatePlay({
        ...classical,
        clock: {
          ...classical.clock!,
          remaining: { w: 3_600_001, b: 3_600_000 },
        },
      }),
    ).toThrow("Invalid play clock");
    // The exact compatible clock is now exposed as one selectable preset.
    expect(
      playTimeControls.filter((c) => Number(c.initialMs) === 3_600_000),
    ).toEqual([
      {
        id: "sixty-thirty",
        label: "60 min + 30 sec",
        initialMs: 3_600_000,
        incrementMs: 30_000,
      },
    ]);
  });

  it("preserves clock display, increment, pause/resume, timeout and exact PGN", async () => {
    const { formatPlayTime } = await import("./playClock");
    const start = newPlaySession(undefined, "w", undefined, 3_600_000, 30_000);
    const t = start.clock!.startedAt!;
    expect(formatPlayTime(start.clock!.remaining.w)).toBe("60:00");
    const first = advancePlay(start, "e2e4", t + 5_000);
    expect(first.clock?.remaining).toEqual({ w: 3_625_000, b: 3_600_000 });
    const stop = pausePlayClocks(first, t + 15_000);
    expect(stop.clock).toMatchObject({
      remaining: { w: 3_625_000, b: 3_590_000 },
      startedAt: null,
    });
    expect(validatePlay(JSON.parse(JSON.stringify(stop)))).toEqual(stop);
    const resumed = resumePlayClocks(stop, t + 100_000);
    const second = advancePlay(resumed, "e7e5", t + 104_000);
    expect(second.clock?.remaining).toEqual({ w: 3_625_000, b: 3_616_000 });
    expect(playPgn(second)).toContain('[TimeControl "3600+30"]');
    const expired = settlePlayTimeout(second, t + 104_000 + 3_625_000);
    expect(expired).toMatchObject({
      status: "completed",
      result: "0-1",
      endedBy: "timeout",
    });
    expect(validatePlay(JSON.parse(JSON.stringify(expired)))).toEqual(expired);
  });

  it("recovers a paused classical checkpoint without granting extra time or changing its tuple", () => {
    const start = newPlaySession(undefined, "w", undefined, 3_600_000, 30_000);
    const t = start.clock!.startedAt!;
    const stopped = pausePlayClocks(start, t + 5_000);
    const record = { revision: start.revision, clock: stopped.clock };
    expect(
      resolveSavedPlayCheckpoint(start, JSON.stringify(record)),
    ).toMatchObject({
      session: stopped,
      applied: true,
    });
    const wrong = { ...record, clock: { ...record.clock!, incrementMs: 0 } };
    expect(
      resolveSavedPlayCheckpoint(start, JSON.stringify(wrong)).applied,
    ).toBe(false);
    expect(
      resolveSavedPlayCheckpoint(
        start,
        JSON.stringify({
          ...record,
          clock: {
            ...record.clock!,
            remaining: { w: 3_600_001, b: 3_600_000 },
          },
        }),
      ).applied,
    ).toBe(false);
    expect(
      resolveSavedPlayCheckpoint(
        start,
        JSON.stringify({
          ...record,
          revision: start.revision + 1,
        }),
      ).applied,
    ).toBe(false);
  });
});
