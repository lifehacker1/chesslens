import { it, expect } from "vitest";
import {
  bestKey,
  board,
  defaults,
  empty,
  finish,
  heatmap,
  limit,
  merge,
  nextSquare,
  record,
  squares,
  start,
  totals,
  validateCoordinates,
} from "./coordinateTraining";
it("maps every square both ways and skips the previous prompt", () => {
  for (const [i, s] of squares.entries()) {
    expect(board(false)[i]).toEqual(
      "abcdefgh"[i % 8] + (8 - Math.floor(i / 8)),
    );
    expect(board(true)[63 - i]).toBe(s);
    const options = new Set(
      Array.from({ length: 63 }, (_, n) =>
        nextSquare(s, () => n / 63 + 0.00001),
      ),
    );
    expect(options.has(s)).toBe(false);
    expect(options.size).toBe(63);
  }
});
it("separates side, mode and sample counts including mistakes", () => {
  const a = record({ ...start(defaults, false), target: "a1" }, "a1", 100, 100);
  const b = record({ ...a, target: "a1" }, "b1", 300, 200);
  expect(b.longest).toBe(1);
  expect(b.streak).toBe(0);
  expect(totals(b.counts)).toEqual({
    hits: 1,
    n: 2,
    average: "0.15",
    accuracy: 50,
  });
  expect(heatmap([a, b, { ...a, black: true }], false, "Find")).toEqual({
    a1: [2, 3, 400],
  });
  expect(heatmap([b], false, "Name")).toEqual({});
  expect(start({ ...defaults, side: "Mixed" }, true).black).toBe(false);
  expect(start({ ...defaults, side: "Mixed" }, false).black).toBe(true);
});
it("only completed uninterrupted timed scores qualify, separated by assistance", () => {
  const a = start(defaults, false);
  const r = record(a, a.target, 30000, 1000);
  expect(finish(empty(), { ...r, interrupted: true }).best).toEqual({});
  expect(finish(empty(), { ...r, elapsed: 29999 }).best).toEqual({});
  expect(limit({ ...defaults, duration: "Unlimited" })).toBe(Infinity);
  expect(finish(empty(), r).best[bestKey(defaults)]).toBe(1);
  expect(bestKey(defaults)).not.toBe(bestKey({ ...defaults, labels: "All" }));
});
it("bounds history, validates imported progress and merges repeat restores once", () => {
  let p = empty();
  for (let i = 0; i < 55; i++) p = finish(p, start(defaults, true));
  expect(p.history.length).toBe(50);
  expect(merge(p, validateCoordinates(JSON.parse(JSON.stringify(p))))).toEqual(
    p,
  );
  expect(() =>
    validateCoordinates({ ...p, best: { "Find/White/Edges/30s": -1 } }),
  ).toThrow();
  expect(() =>
    validateCoordinates({
      ...p,
      history: [{ ...p.history[0], counts: { a1: [2, 1, 1] } }],
    }),
  ).toThrow();
});
