import { expect, test } from "vitest";
import {
  buildCoverageCandidates,
  chooseCoverageCandidates,
} from "../scripts/select-master-curation-candidates.mjs";
const make = (id, side, outcome, event, eco, clock, plies = 60) => ({
  id,
  side,
  outcome,
  event,
  eco,
  clock,
  plies,
});
test("candidate selection is deterministic and prioritizes unseen categories", () => {
  const a = make("a", "white", "win", "x", "A01", "unknown");
  const b = make("b", "white", "win", "x", "A01", "unknown");
  const c = make("c", "black", "loss", "y", "B20", "3+2");
  const first = chooseCoverageCandidates([a, b, c], 2),
    second = chooseCoverageCandidates([c, a, b], 2);
  expect(first).toEqual(second);
  expect(first.map((r) => r.id)).toContain("c");
  expect(
    first.map((r) => r.id).filter((id) => id === "a" || id === "b"),
  ).toHaveLength(1);
  expect(first[1].newCoverage.length).toBeGreaterThan(0);
  expect(() => chooseCoverageCandidates([a, a, c], 2)).toThrow("Duplicate");
});
test("source association requires exact FIDE header and rejects incorrect result", () => {
  const index = {
    players: [{ id: "1" }, { id: "2" }],
    games: [
      {
        id: "g",
        players: ["1", "2"],
        result: "1-0",
        event: "e",
        eco: "A01",
        plies: 60,
      },
    ],
  };
  const score =
    '[WhiteFideId "1"]\n[BlackFideId "2"]\n[Result "1-0"]\n[TimeControl "3+2"]\n';
  const pack = buildCoverageCandidates(index, () => score, 1);
  expect(pack.scope).toContain("pending engine and coach review");
  expect(pack.profiles).toHaveLength(2);
  expect(pack.profiles[0].candidateCoverage.outcomes).toEqual({ win: 1 });
  expect(pack.profiles[1].candidateCoverage.outcomes).toEqual({ loss: 1 });
  expect(() =>
    buildCoverageCandidates(
      index,
      () => score.replace("WhiteFideId", "White"),
      1,
    ),
  ).toThrow("Unresolved");
  expect(() =>
    buildCoverageCandidates(index, () => score.replace("1-0", "0-1"), 1),
  ).toThrow("result");
});
