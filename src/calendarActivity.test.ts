import { expect, test } from "vitest";
import {
  activityForMonth,
  missingActivitySources,
  activityYearTotals,
} from "./calendarActivity";
import {
  makeActivitySource,
  savedActivityRecords,
  checkedActivitySource,
} from "./calendarActivityStore";
import {
  localArchiveOptions,
  relevantArchiveMonths,
  validateArchiveMonths,
} from "./chesscomDateIndex";
import type { ChessComGame } from "./chesscom";
import type { SavedGame } from "./reviewStorage";

const user = "calendaruser";
const url = (year: number, month: number) =>
  `https://api.chess.com/pub/player/${user}/games/${year}/${String(month).padStart(2, "0")}`;
const game = (id: number, date: Date | null) =>
  ({
    url: `https://www.chess.com/game/live/${id}`,
    end_time: date ? date.getTime() / 1000 : 0,
    pgn: '[White "calendaruser"]\n[Black "other"]\n\n1. e4 e5 *',
    rules: "chess",
  }) as ChessComGame;
const asSaved = (g: ChessComGame, source = "chesscom") =>
  ({
    id: g.url,
    name: "fixture",
    sourceUrl: g.url,
    playedAt: g.end_time * 1000,
    session: { source, pgn: g.pgn },
  }) as SavedGame;
test("compact indexes omit PGNs, preserve exact finish epoch, deduplicate and isolate accounts", () => {
  const date = new Date(2024, 0, 1, 12),
    g = game(1, date);
  const source = makeActivitySource(user, url(2024, 1), [game(1, null), g, g]);
  expect(source.records).toEqual([
    { url: g.url, end_time: date.getTime() / 1000 },
  ]);
  expect(JSON.stringify(source)).not.toContain("pgn");
  expect(checkedActivitySource(source, user)).toEqual(source);
  expect(checkedActivitySource(source, "other")).toBeNull();
  expect(() => makeActivitySource("other", url(2024, 1), [g])).toThrow();
  expect(
    checkedActivitySource(
      { ...source, records: [...source.records, ...source.records] },
      user,
    ),
  ).toBeNull();
});
test("saved games provide lower bounds without promoting unknown to zero or double-counting", () => {
  const index = validateArchiveMonths(user, [url(2024, 1), url(2024, 2)]);
  const date = new Date(2024, 0, 10, 12),
    a = game(1, date),
    b = game(2, date);
  const saved = savedActivityRecords(user, [
    asSaved(a),
    asSaved(a),
    asSaved(b),
    asSaved(game(3, date), "pgn"),
    asSaved({
      ...game(4, date),
      pgn: '[White "someone"]\n[Black "else"]\n\n1. e4 e5 *',
    }),
  ]);
  expect(saved).toHaveLength(2);
  const partial = activityForMonth("2024-01", index, {}, saved);
  expect(partial.knownGames).toBe(2);
  expect(partial.complete).toBe(false);
  expect(partial.cells[9]).toMatchObject({ count: 2, complete: false });
  expect(partial.cells[0]).toMatchObject({ count: 0, complete: false });
  const relevant = relevantArchiveMonths("2024-01", index);
  const sources = Object.fromEntries(
    relevant.map((e) => [e.url, makeActivitySource(user, e.url, [a, a, b])]),
  );
  const full = activityForMonth("2024-01", index, sources, saved);
  expect(full.knownGames).toBe(2);
  expect(full.complete).toBe(true);
  expect(full.cells[0]).toMatchObject({ count: 0, complete: true });
});
test("all-history generation deduplicates adjacent sources and resumes only missing valid source months", () => {
  const index = validateArchiveMonths(user, [
    url(2023, 12),
    url(2024, 1),
    url(2024, 2),
    url(2024, 10),
  ]);
  const keys = localArchiveOptions(index, new Date(2025, 0, 1));
  const all = missingActivitySources(keys, index, {});
  expect(all.map((e) => e.url).sort()).toEqual(index.map((e) => e.url).sort());
  const source = makeActivitySource(user, url(2024, 1), []);
  const pending = missingActivitySources(keys, index, { [source.url]: source });
  expect(pending).toHaveLength(3);
  expect(pending.map((e) => e.url)).not.toContain(source.url);
  const malformed = makeActivitySource(user, url(2024, 1), [
    { ...game(1, null), pgn: "" },
  ]);
  expect(malformed.invalid).toBe(1);
  expect(
    missingActivitySources(keys, index, { [source.url]: malformed }),
  ).toHaveLength(4);
});

test("fetched local months and unknown day counts remain independent", () => {
  const index = validateArchiveMonths(user, [url(2024, 2), url(2024, 3)]);
  const feb = makeActivitySource(user, url(2024, 2), [
    game(10, new Date(2024, 1, 15, 12)),
    game(11, null),
  ]);
  const mar = makeActivitySource(user, url(2024, 3), [game(12, null)]);
  const sources = { [feb.url]: feb, [mar.url]: mar };
  const a = activityForMonth("2024-02", index, sources);
  const b = activityForMonth("2024-03", index, sources);
  expect(a).toMatchObject({
    archiveComplete: true,
    complete: false,
    knownGames: 1,
    undated: 1,
  });
  expect(b).toMatchObject({
    archiveComplete: true,
    complete: false,
    knownGames: 0,
    undated: 1,
  });
  expect(a.cells[14]).toMatchObject({ count: 1, complete: false });
  expect(b.cells.every((c) => c.count === 0 && !c.complete)).toBe(true);
  expect(
    activityYearTotals(["2024-02", "2024-03"], { "2024-02": a, "2024-03": b }),
  ).toEqual({ fetched: 2, dated: 1, unplaced: 2 });
  expect(
    missingActivitySources(["2024-02", "2024-03"], index, sources),
  ).toEqual([]);
  const relevant = relevantArchiveMonths("2024-03", index);
  const bad = makeActivitySource(user, relevant[0].url, [
    { ...game(13, null), pgn: "" },
  ]);
  const partialSources = { ...sources, [bad.url]: bad };
  const partial = activityForMonth("2024-03", index, partialSources);
  expect(partial.archiveComplete).toBe(false);
  expect(partial.complete).toBe(false);
  expect(missingActivitySources(["2024-03"], index, partialSources)).toEqual([
    relevant[0],
  ]);
});
