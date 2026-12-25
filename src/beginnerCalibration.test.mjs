import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { expect, test } from "vitest";
const dir = "benchmarks/data/beginner-probe-v2/";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const rows = (p) => readFileSync(p, "utf8").trim().split("\n").map(JSON.parse);
const sample = read(
  "benchmarks/data/human-rating-v1/human-rating-sample-v1.json",
);
const key = (r) => r.sourceMonth + ":" + r.sourceOrdinal + ":" + r.ply;
const digest = (p) =>
  createHash("sha256").update(readFileSync(p)).digest("hex");

test("beginner v2 plans and independent evidence retain exact pinned bytes", () => {
  for (const line of readFileSync(dir + "SHA256SUMS", "utf8")
    .trim()
    .split("\n")) {
    const [sha, file] = line.split(/\s+/);
    expect(digest(file), file).toBe(sha);
  }
  const dev = read(dir + "starts.json").starts;
  const holdout = read(dir + "holdout-pair/starts.json").starts;
  expect(new Set([...dev, ...holdout].map((q) => q.fen)).size).toBe(24);
  const groups = new Map(sample.rows.map((r) => [key(r), r]));
  for (const [split, starts] of [
    ["development", dev],
    ["holdout", holdout],
  ]) {
    for (const q of starts) {
      const original = groups.get(key(q));
      expect(original).toMatchObject({
        split,
        fen: q.fen,
        phase: q.phase,
        side: q.turn,
      });
      expect(Math.abs(q.referenceCp)).toBeLessThanOrEqual(100);
    }
    for (const phase of ["opening", "middlegame", "endgame"])
      for (const side of ["w", "b"])
        expect(
          starts.filter((r) => r.phase === phase && r.turn === side),
        ).toHaveLength(2);
  }
});

test.each([
  [dir, { casual: 21, draw: 2, unresolved: 1 }],
  [dir + "holdout-pair/", { casual: 22, draw: 2 }],
])(
  "paired probe %s retains exact legal moves and real terminal results",
  (folder, expected) => {
    const starts = read(folder + "starts.json").starts;
    const matches = rows(folder + "results.jsonl").filter((r) => r.moves);
    expect(matches).toHaveLength(24);
    const outcome = {};
    const keys = new Set();
    for (const r of matches) {
      const q = starts[r.index];
      const board = new Chess(q.fen);
      const pair = r.index + ":" + r.casualColor;
      expect(keys.has(pair)).toBe(false);
      keys.add(pair);
      expect(r.startId).toBe(key(q));
      for (const m of r.moves) {
        expect(board.turn()).toBe(m.turn);
        expect(m.policy).toBe(m.turn === r.casualColor ? "beginner" : "casual");
        // Validate the engine choice with a legal push/pop, then play the
        // selected move. No need to render SAN/FEN for every legal alternative.
        if (m.engineBest !== m.move) {
          expect(board.move(m.engineBest).lan).toBe(m.engineBest);
          board.undo();
        }
        expect(board.move(m.move).lan).toBe(m.move);
      }
      expect(board.fen()).toBe(r.finalFen);
      if (r.termination === "checkmate") {
        expect(board.isCheckmate()).toBe(true);
        expect(r.winner).toBe(board.turn() === "w" ? "b" : "w");
      } else if (r.termination === "repetition") {
        expect(board.isThreefoldRepetition()).toBe(true);
        expect(r.winner).toBe(null);
      } else if (r.termination === "ply_cap") {
        expect(r.moves).toHaveLength(140);
        expect(board.isGameOver()).toBe(false);
        expect(r.winner).toBe(null);
      } else throw Error("Unexpected termination " + r.termination);
      const label = r.winner
        ? r.winner === r.casualColor
          ? "beginner"
          : "casual"
        : r.termination === "ply_cap"
          ? "unresolved"
          : "draw";
      expect(r.policyWinner).toBe(r.winner ? label : null);
      outcome[label] = (outcome[label] || 0) + 1;
    }
    expect(outcome).toEqual(expected);
    // Each immutable 24-game fixture is deliberately replayed in full.
  },
  30000,
);

test("all 96 locked November rows use exact legal human and engine moves", () => {
  const holdout = sample.rows.filter((r) => r.split === "holdout");
  const results = rows(dir + "holdout-results.jsonl").filter((r) => r.results);
  expect(results).toHaveLength(96);
  for (let i = 0; i < 96; i++) {
    const q = holdout[i],
      r = results[i];
    const b = new Chess(q.fen);
    expect(key(r)).toBe(key(q));
    expect(r.results.map((v) => v.id)).toEqual([
      "casual",
      "club",
      "master",
      "max",
      "beginner",
      "human",
    ]);
    const legal = b.moves({ verbose: true }).map((m) => m.lan);
    for (const v of r.results) {
      expect(legal).toContain(v.selected);
      if (v.engineBest) expect(legal).toContain(v.engineBest);
      if (v.referenceBest) expect(legal).toContain(v.referenceBest);
      if (v.id === "human") expect(v.selected).toBe(q.played);
    }
  }
});
