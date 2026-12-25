import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { expect, test } from "vitest";

const root = "benchmarks/data/human-rating-v1/";
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const read = (name) => readFileSync(root + name);
const sampleBytes = read("human-rating-sample-v1.json");
const resultsBytes = read("human-rating-dev-results.jsonl");
const summaryBytes = read("human-rating-dev-summary.json");
const sample = JSON.parse(sampleBytes);
const rows = sample.rows;
const evidence = resultsBytes
  .toString("utf8")
  .trim()
  .split("\n")
  .map(JSON.parse);
const results = evidence.filter((row) => row.results);
const summary = JSON.parse(summaryBytes);

test("human-rating sample is frozen, anonymous, balanced and position-disjoint", () => {
  expect(sha(sampleBytes)).toBe(
    "03b5ed7a52ee56e4a6034f9f53881d255fca9b578b3eee533ea917ecdfa41f07",
  );
  expect(
    sample.sources.map((s) => [
      s.month,
      s.license,
      s.bytes,
      s.httpStatus,
      s.completeRecords,
    ]),
  ).toEqual([
    ["2026-08", "CC0", 8388608, 206, 25597],
    ["2026-11", "CC0", 8388608, 206, 25661],
  ]);
  expect(rows).toHaveLength(192);
  const cells = new Map(),
    positions = new Set(),
    games = new Set();
  for (const row of rows) {
    expect(Object.keys(row).sort()).toEqual(
      [
        "split",
        "sourceMonth",
        "sourceOrdinal",
        "band",
        "phase",
        "side",
        "ply",
        "fen",
        "played",
        "rating",
        "opponentRating",
        "timeControl",
      ].sort(),
    );
    expect(row.sourceMonth).toBe(
      row.split === "development" ? "2026-08" : "2026-11",
    );
    const game = row.sourceMonth + ":" + row.sourceOrdinal;
    expect(games.has(game)).toBe(false);
    games.add(game);
    expect(row.timeControl).toBe("600+0");
    const [lo, hi] = row.band.split("-").map(Number);
    expect([800, 1200, 1600, 2000]).toContain(lo);
    expect(hi - lo).toBe(399);
    expect(row.rating).toBeGreaterThanOrEqual(lo);
    expect(row.rating).toBeLessThanOrEqual(hi);
    expect(row.opponentRating).toBeGreaterThanOrEqual(lo);
    expect(row.opponentRating).toBeLessThanOrEqual(hi);
    expect(Math.abs(row.rating - row.opponentRating)).toBeLessThanOrEqual(200);
    const board = new Chess(row.fen);
    expect(board.turn()).toBe(row.side);
    expect(board.inCheck()).toBe(false);
    const moves = board.moves({ verbose: true }).map((m) => m.lan);
    expect(moves.length).toBeGreaterThanOrEqual(4);
    expect(moves).toContain(row.played);
    const key = board.fen().split(" ").slice(0, 4).join(" ");
    expect(positions.has(key)).toBe(false);
    positions.add(key);
    const pieces = board.board().flat().filter(Boolean);
    const nonp = pieces.filter((p) => p.type !== "k" && p.type !== "p").length;
    expect(
      (row.phase === "opening" &&
        row.ply >= 8 &&
        row.ply <= 18 &&
        nonp >= 10) ||
        (row.phase === "middlegame" && row.ply >= 20 && nonp >= 8) ||
        (row.phase === "endgame" &&
          row.ply >= 36 &&
          nonp <= 4 &&
          pieces.length >= 5),
    ).toBe(true);
    const cell = [row.split, row.band, row.phase, row.side].join(":");
    cells.set(cell, (cells.get(cell) || 0) + 1);
  }
  expect(cells.size).toBe(48);
  expect(new Set(cells.values())).toEqual(new Set([4]));
});

test("results contain only development decisions and all 480 choices are legal", () => {
  expect(sha(resultsBytes)).toBe(
    "2614a2b16f0ac7403c9c1848d8e8b2c7fefd918f29ad15f691db02610ed9e995",
  );
  expect(evidence[0].sample).toBe(sha(sampleBytes));
  expect(evidence[0].stockfish).toBe("19.0.1");
  const development = rows.filter((r) => r.split === "development");
  expect(results).toHaveLength(96);
  expect(development).toHaveLength(96);
  for (const [i, row] of development.entries()) {
    const actual = results[i];
    expect(actual).toMatchObject({
      sourceMonth: row.sourceMonth,
      sourceOrdinal: row.sourceOrdinal,
      band: row.band,
      rating: row.rating,
      opponentRating: row.opponentRating,
      phase: row.phase,
      turn: row.side,
      ply: row.ply,
    });
    expect(actual.results.map((x) => x.id)).toEqual([
      "casual",
      "club",
      "master",
      "max",
      "human",
    ]);
    const legal = new Chess(row.fen).moves({ verbose: true }).map((m) => m.lan);
    for (const r of actual.results) expect(legal).toContain(r.selected);
    expect(actual.results[4].selected).toBe(row.played);
    expect(actual.results[4].ms).toBeNull();
  }
  // A frozen measured comparison is not a human rating claim.
  expect(sha(summaryBytes)).toBe(
    "1a64b1c078218a4d061342dd03fb16ebc799ec055956561d326212f541b0088c",
  );
  expect(summary.developmentOnly).toBe(true);
  expect(summary.sensitivity.unstableRows).toBe(2);
  expect(summary.global.human).toMatchObject({
    finiteCp: 84,
    medianCp: 9,
    cpGe200: 17,
  });
  expect(summary.global.casual).toMatchObject({
    finiteCp: 83,
    medianCp: 117,
    cpGe200: 27,
  });
  expect(summary.global.club).toMatchObject({
    finiteCp: 86,
    medianCp: 21,
    cpGe200: 7,
  });
});

test("the rejected beginner development probe replays exactly without converting capped games to draws", () => {
  const bytes = readFileSync("benchmarks/data/beginner-probe-v1/results.jsonl");
  expect(sha(bytes)).toBe(
    "a1097bdf897ee2cfe8af53faa00f252826bbcb4b24dae4004712975ef0fcd35b",
  );
  const records = bytes.toString("utf8").trim().split("\n").map(JSON.parse);
  const starts = records[0].starts;
  expect(starts).toHaveLength(6);
  const games = records.filter((r) => r.moves);
  expect(games).toHaveLength(12);
  let plies = 0;
  const outcomes = new Map(),
    colors = new Set();
  for (const game of games) {
    const b = new Chess(starts[game.index].fen);
    const key = game.index + ":" + game.casualColor;
    expect(colors.has(key)).toBe(false);
    colors.add(key);
    for (const m of game.moves) {
      expect(b.turn()).toBe(m.turn);
      expect(m.policy).toBe(
        m.turn === game.casualColor ? "beginner" : "casual",
      );
      expect(b.move(m.move)).toBeTruthy();
      plies++;
    }
    expect(b.fen()).toBe(game.finalFen);
    if (game.termination === "checkmate") {
      expect(b.isCheckmate()).toBe(true);
      expect(game.winner).toBe(b.turn() === "w" ? "b" : "w");
      expect(game.policyWinner).toBe(
        game.winner === game.casualColor ? "beginner" : "casual",
      );
    } else if (game.termination === "repetition") {
      expect(b.isThreefoldRepetition()).toBe(true);
      expect(game.winner).toBeNull();
    } else {
      expect(game.termination).toBe("ply_cap");
      expect(game.moves).toHaveLength(100);
      expect(game.winner).toBeNull();
      expect(game.policyWinner).toBeNull();
    }
    const label = game.policyWinner ?? game.termination;
    outcomes.set(label, (outcomes.get(label) || 0) + 1);
  }
  expect(plies).toBe(1047);
  expect(Object.fromEntries(outcomes)).toEqual({
    ply_cap: 5,
    beginner: 5,
    repetition: 1,
    casual: 1,
  });
});
