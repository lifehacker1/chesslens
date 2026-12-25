import { expect, test } from "vitest";
import { mergeMasterEntries } from "../scripts/merge-masters-corpora.mjs";

function fixture(
  id,
  {
    date = "2026.10.01",
    round = "1",
    event = "Fixture",
    moves = "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6",
    blackId = "456",
    players = ["123"],
  } = {},
) {
  const pgn = `[Event "${event}"]
[Date "${date}"]
[Round "${round}"]
[White "Example A"]
[Black "Example B"]
[WhiteFideId "123"]
[BlackFideId "${blackId}"]
[Result "1/2-1/2"]

${moves} 1/2-1/2`;
  return {
    game: {
      id,
      players,
      white: "Example A",
      black: "Example B",
      event: "fixture",
      date: date.replaceAll(".", "-"),
      result: "1/2-1/2",
      plies: 6,
      source: "https://lichess.org/broadcast/test-fixture/" + id,
      shard: "old-fixture-shard",
    },
    pgn,
  };
}

test("preserves earlier IDs, recomputes union roster associations and quarantines conflicts across exports", () => {
  const base = [fixture("base")];
  const supplement = [
    fixture("base"),
    fixture("alias"),
    fixture("base", { moves: "1. d4 d5 2. c4 e6 3. Nc3 Nf6" }),
    fixture("ambiguous", { round: "2" }),
    fixture("later", { date: "2026.10.02" }),
    fixture("other", { blackId: "789" }),
  ];
  const { entries, report } = mergeMasterEntries(
    base,
    supplement,
    new Set(["123", "456", "789"]),
  );
  expect(entries.map((x) => x.metadata.id)).toEqual(["later", "base", "other"]);
  expect(
    entries.find((x) => x.metadata.id === "base").metadata.players,
  ).toEqual(["123", "456"]);
  expect(entries.every((x) => !x.metadata.shard)).toBe(true);
  expect(report.sourceIdDuplicates).toBe(1);
  expect(report.canonicalDuplicates).toBe(1);
  expect(report.conflicts).toHaveLength(1);
  expect(report.ambiguous).toHaveLength(1);
  expect(() =>
    mergeMasterEntries(
      [fixture("base"), fixture("alias")],
      [],
      new Set(["123"]),
    ),
  ).toThrow("Duplicate base score");
  expect(() =>
    mergeMasterEntries(
      [fixture("base", { players: ["999"] })],
      [],
      new Set(["123"]),
    ),
  ).toThrow("Mismatched FIDE");
});
