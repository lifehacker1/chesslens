import { Chess, DEFAULT_POSITION } from "chess.js";
import { describe, expect, it } from "vitest";
import { compareStyle, scoreStyleCase, type StyleCase } from "./styleSparring";

const fixture: StyleCase = {
  gameId: "synthetic-only",
  fen: DEFAULT_POSITION,
  played: "c2c4",
  candidates: [
    { uci: "e2e4", cp: 25, affinity: 0 },
    { uci: "c2c4", cp: 14, affinity: 1 },
    { uci: "h2h4", cp: -20, affinity: 20 },
  ],
};

describe("sparring style benchmark", () => {
  it("uses a style preference only within the same move-quality budget", () => {
    expect(scoreStyleCase(fixture, 15)).toMatchObject({
      chosen: "c2c4",
      baseline: "e2e4",
      comparable: true,
      loss: 11,
      coverage: true,
    });
    expect(scoreStyleCase(fixture, 10)).toMatchObject({
      chosen: "e2e4",
      comparable: false,
      coverage: false,
    });
  });
  it("leaves mating positions alone", () => {
    expect(
      scoreStyleCase(
        {
          ...fixture,
          candidates: [
            { ...fixture.candidates[0], mate: 2 },
            fixture.candidates[1],
          ],
        },
        50,
      ),
    ).toMatchObject({ chosen: "e2e4", comparable: false });
  });
  it("rejects illegal, duplicated, and incorrectly ranked input", () => {
    expect(() => scoreStyleCase({ ...fixture, played: "a1a8" }, 15)).toThrow();
    expect(() =>
      scoreStyleCase(
        {
          ...fixture,
          candidates: [fixture.candidates[0], fixture.candidates[0]],
        },
        15,
      ),
    ).toThrow();
    expect(() =>
      scoreStyleCase(
        { ...fixture, candidates: [...fixture.candidates].reverse() },
        15,
      ),
    ).toThrow();
    expect(() =>
      compareStyle([fixture, { ...fixture, gameId: "same-position" }], 15),
    ).toThrow();
  });
  it("reports coverage, misses outside the shortlist and paired counts by game", () => {
    const board = new Chess();
    board.move("e4");
    expect(
      compareStyle(
        [
          fixture,
          {
            gameId: "other",
            fen: board.fen(),
            played: "c7c5",
            candidates: [
              { uci: "e7e5", cp: 12, affinity: 1 },
              { uci: "d7d5", cp: 5, affinity: 0 },
            ],
          },
        ],
        15,
      ),
    ).toMatchObject({
      comparable: 2,
      covered: 1,
      excluded: 0,
      baselineHits: 0,
      styleHits: 1,
      meanCpLoss: 5.5,
      games: [
        { id: "synthetic-only", positions: 1, baselineHits: 0, styleHits: 1 },
        { id: "other", positions: 1, baselineHits: 0, styleHits: 0 },
      ],
    });
  });
});
