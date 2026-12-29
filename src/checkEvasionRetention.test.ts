import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  mergeScorecardAttempts,
  validateScorecardAttempts,
  type ScorecardAttempt,
} from "./scorecardAttempts";
import { questionsForTrack } from "./scorecardTracks";
import {
  retentionQuestions,
  retentionState,
  RETENTION_DELAY_MS,
  RETENTION_DURATION_MS,
} from "./checkEvasionRetention";

const oldQuestions = questionsForTrack("check-evasion-v1");
const old = oldQuestions.map((q, i): ScorecardAttempt => ({
  positionId: q.id,
  startedAt: 100_000 + i * 10_000,
  deadlineAt: 100_000 + i * 10_000 + RETENTION_DURATION_MS,
  result: { kind: "move", uci: q.accepted[0], elapsedMs: 3500 },
}));
const finishedAt = 153_500;
const unlockAt = finishedAt + RETENTION_DELAY_MS;
function delayed(
  i: number,
  startedAt = unlockAt + i * 100_000,
): ScorecardAttempt {
  return {
    positionId: retentionQuestions[i].id,
    startedAt,
    deadlineAt: startedAt + RETENTION_DURATION_MS,
    result: {
      kind: "move",
      uci: retentionQuestions[i].accepted[0],
      elapsedMs: 1000,
    },
  };
}

describe("seven-day delayed check", () => {
  it("requires complete initial checks and unlocks at exactly 168 hours", () => {
    expect(retentionState(old.slice(0, 5), unlockAt)).toEqual({
      status: "incomplete",
    });
    expect(retentionState(old, unlockAt - 1)).toMatchObject({
      status: "waiting",
      completedAt: finishedAt,
      availableAt: unlockAt,
      count: 0,
    });
    expect(retentionState(old, unlockAt)).toMatchObject({
      status: "ready",
      count: 0,
    });
  });
  it("accepts sequential attempts and pending, completed, timed-out and wrong legal moves", () => {
    const first = { ...delayed(0), result: null };
    expect(retentionState([...old, first], unlockAt)).toMatchObject({
      status: "active",
      count: 0,
    });
    const wrong: ScorecardAttempt = {
      ...delayed(0),
      result: { kind: "move", uci: "g1h1", elapsedMs: 1000 },
    };
    const timeout: ScorecardAttempt = {
      ...delayed(1),
      result: { kind: "timeout", elapsedMs: RETENTION_DURATION_MS },
    };
    expect(retentionState([...old, wrong], unlockAt + 1000)).toMatchObject({
      status: "ready",
      count: 1,
    });
    expect(
      retentionState([...old, wrong, timeout, delayed(2)], unlockAt + 201000),
    ).toMatchObject({ status: "complete", count: 3, firstStartedAt: unlockAt });
  });
  it("does not count premature, future, impossible, overlapping or noncontiguous records", () => {
    const bad = [
      [...old, delayed(0, unlockAt - 1)],
      [...old, delayed(1)],
      [...old, delayed(0), delayed(1, unlockAt + 500)],
      [
        ...old,
        {
          ...delayed(0),
          result: { kind: "move", uci: "a1a2", elapsedMs: 1000 },
        },
      ],
      [
        ...old.slice(0, 5),
        {
          ...old[5],
          startedAt: old[4].startedAt,
          deadlineAt: old[4].deadlineAt,
        },
      ],
      [...old.slice(0, 5), { ...old[5], deadlineAt: old[5].deadlineAt + 1 }],
      [...old, { ...delayed(0), result: null }, delayed(1)],
    ];
    for (const rows of bad)
      expect(
        retentionState(validateScorecardAttempts(rows), unlockAt + 500000),
      ).toEqual({ status: "invalid" });
    expect(retentionState([...old, delayed(0)], unlockAt)).toEqual({
      status: "invalid",
    });
    expect(retentionState(old, finishedAt - 1)).toEqual({ status: "invalid" });
  });
  it("roundtrips old and new ledgers with the existing backup format, preserving first attempts", () => {
    const rows = [...old, delayed(0), delayed(1), delayed(2)];
    expect(validateScorecardAttempts(JSON.parse(JSON.stringify(rows)))).toEqual(
      rows,
    );
    expect(mergeScorecardAttempts(old, rows)).toEqual(rows);
    expect(
      mergeScorecardAttempts(rows, [{ ...delayed(0), result: null }]),
    ).toEqual(rows);
  });
  it("uses legal in-check positions and accepted first moves, distinct from the previous six", () => {
    const keys = new Set<string>();
    for (const q of [...oldQuestions, ...retentionQuestions]) {
      const chess = new Chess(q.fen);
      expect(chess.isCheck()).toBe(true);
      expect(q.accepted.every((move) => new Chess(q.fen).move(move))).toBe(
        true,
      );
      const board = chess
        .board()
        .flat()
        .map((p) => (p ? p.color + p.type : "--"));
      const views: string[] = [];
      for (let swap = 0; swap < 2; swap++)
        for (let rotate = 0; rotate < 4; rotate++)
          for (let mirror = 0; mirror < 2; mirror++) {
            const image = Array<string>(64);
            for (let i = 0; i < 64; i++) {
              let x = i % 8,
                y = Math.floor(i / 8);
              if (mirror) x = 7 - x;
              for (let r = 0; r < rotate; r++) [x, y] = [7 - y, x];
              const p = board[i];
              image[y * 8 + x] =
                swap && p !== "--" ? (p[0] === "w" ? "b" : "w") + p[1] : p;
            }
            views.push(image.join(""));
          }
      const key = views.sort()[0];
      expect(keys.has(key)).toBe(false);
      keys.add(key);
    }
  });
});
