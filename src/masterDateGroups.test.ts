import { expect, test } from "vitest";
import {
  filterMasterDates,
  groupMasterDatePage,
  masterDateOptions,
} from "./masterDateGroups";

test("uses civil PGN dates, filters years/months and sorts newest first without mutating the index", () => {
  const games = [
    { id: "january", date: "2026-01-01" },
    { id: "old", date: "2025-12-31" },
    { id: "z", date: "2026-11-30" },
    { id: "a", date: "2026-11-30" },
    { id: "earlier", date: "2026-11-01" },
    { id: "partial", date: "2026" },
    { id: "undated", date: "????.??.??" },
  ];
  expect(masterDateOptions(games)).toEqual({
    years: ["2026", "2025"],
    months: ["2026-11", "2026-01", "2025-12"],
    undated: true,
  });
  expect(filterMasterDates(games, "all").map((g) => g.id)).toEqual([
    "a",
    "z",
    "earlier",
    "january",
    "partial",
    "old",
    "undated",
  ]);
  expect(filterMasterDates(games, "2026").map((g) => g.id)).toEqual([
    "a",
    "z",
    "earlier",
    "january",
    "partial",
  ]);
  expect(filterMasterDates(games, "2026-11").map((g) => g.id)).toEqual([
    "a",
    "z",
    "earlier",
  ]);
  expect(filterMasterDates(games, "undated")[0].id).toBe("undated");
  expect(games[0].id).toBe("january");
  expect(
    groupMasterDatePage(filterMasterDates(games, "all").slice(2, 7)).map(
      (g) => [g.label, g.games.length],
    ),
  ).toEqual([
    ["November 2026", 1],
    ["January 2026", 1],
    ["2026 · month unknown", 1],
    ["December 2025", 1],
    ["Undated", 1],
  ]);
});
