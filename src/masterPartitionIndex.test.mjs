import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { partitionMasterCatalogue } from "../scripts/partition-masters-corpus.mjs";
import { verifyPartitionGraph } from "../scripts/verify-partitioned-master-pack.mjs";

const players = [
  { id: "1", name: "Example A", country: "IND", rating: 2500 },
  { id: "2", name: "Example B", country: "USA", rating: 2500 },
];
const game = (id, date, players, event = "example") => ({
  id,
  date,
  players,
  event,
  eventName: event,
  result: "1-0",
  white: "Example A",
  black: "Example B",
});
const fixture = {
  ratingMonth: "2026-12",
  ratingSource: "https://ratings.fide.com/download_lists.phtml",
  players,
  games: [
    game("g1", "2026-10-03", ["1"]),
    game("g2", "2026-11-03", ["1", "2"]),
    game("g3", "2026-11-02", ["2"]),
    game("g4", "2026-11-01", ["1"], "other"),
  ],
};
const scores = new Map([
  ["example", { g1: "score1", g2: "score2", g3: "score3" }],
  ["other", { g4: "score4" }],
]);
const notice = "Creative Commons Attribution-ShareAlike 4.0";

test("partition graph stores each metadata row and score once with exact hashed group references", () => {
  const result = partitionMasterCatalogue(fixture, scores, notice, 2);
  const get = (ref) => {
    const bytes = result.files.get(ref.path);
    expect(bytes.length).toBe(ref.bytes);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(ref.sha256);
    return JSON.parse(bytes);
  };
  const d = get(result.manifest.directory);
  expect(d.gameCount).toBe(4);
  expect(d.months.map((m) => [m.month, m.gameCount, m.pages.length])).toEqual([
    ["2026-11", 3, 2],
    ["2026-10", 1, 1],
  ]);
  const pages = new Map(
    d.months.flatMap((m) => m.pages.map((p) => [p.id, get(p)])),
  );
  const rows = [...pages.values()].flatMap((p) => p.games);
  expect(rows.map((g) => g.id)).toEqual(["g2", "g3", "g4", "g1"]);
  for (const p of d.players) {
    const group = get(p.games);
    expect(group.gameCount).toBe(p.gameCount);
    expect(group.entries.map((e) => e.id)).toEqual(
      rows.filter((r) => r.players.includes(p.id)).map((r) => r.id),
    );
    for (const e of group.entries)
      expect(pages.get(e.page).games.some((g) => g.id === e.id)).toBe(true);
  }
  const events = get(d.eventDirectory);
  expect(events.events.map((e) => e.gameCount)).toEqual([3, 1]);
  const shards = get(d.scoreDirectory);
  for (const s of shards.shards) {
    const member = get(s.membership),
      score = get(s.score);
    expect(Object.keys(score).sort()).toEqual([...member.gameIds].sort());
  }
  expect(result.stats.metadataPages).toBe(3);
  expect(result.stats.directoryGzipBytes).toBeLessThan(200 * 1024);
  expect(
    [...[...result.files.keys()].filter((p) => p.startsWith("events/"))].length,
  ).toBe(2);
  expect(partitionMasterCatalogue(fixture, scores, notice, 2).pointer).toEqual(
    result.pointer,
  );
  expect(() =>
    partitionMasterCatalogue(
      { ...fixture, games: [...fixture.games, fixture.games[0]] },
      scores,
      notice,
      2,
    ),
  ).toThrow("Invalid canonical metadata");
  expect(() =>
    partitionMasterCatalogue(
      fixture,
      new Map([
        ["example", { g1: "score1", g2: "score2" }],
        ["other", { g4: "score4" }],
      ]),
      notice,
      2,
    ),
  ).toThrow("Score membership mismatch");
});

test("independent graph verifier checks exact coverage and fails closed on tampered bytes", () => {
  const result = partitionMasterCatalogue(fixture, scores, notice, 2);
  expect(
    verifyPartitionGraph(result.pointer, (path) => result.files.get(path)),
  ).toEqual({
    version: result.pointer.version,
    games: 4,
    players: 2,
    pages: 3,
    months: 2,
    shards: 2,
  });
  const file = [...result.files.keys()].find((p) => p.startsWith("metadata/"));
  const changed = Buffer.from(result.files.get(file));
  changed[2] = 32;
  expect(() =>
    verifyPartitionGraph(result.pointer, (path) =>
      path === file ? changed : result.files.get(path),
    ),
  ).toThrow("Partition checksum");
});
