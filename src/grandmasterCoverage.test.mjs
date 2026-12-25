import { expect, it } from "vitest";
import { auditCoverage } from "../scripts/audit-grandmaster-coverage.mjs";

const players = [
  { id: "1", name: "A" },
  { id: "2", name: "B" },
];
const game = (id, date) => ({
  game: {
    players: ["1", "2"],
    id,
    date,
    result: "1-0",
    eco: "A00",
    event: "open",
    plies: 42,
  },
  pgn: '[WhiteFideId "1"]\n[BlackFideId "2"]\n[Result "1-0"]',
});
it("counts shared games once and separates unknown civil dates", () => {
  const report = auditCoverage(
    players,
    [game("a", "2025-12-31"), game("b", "2026-01-01"), game("c", "2026-02-30")],
    3,
  );
  expect(report.years).toEqual({ 2025: 1, 2026: 1, unknown: 1 });
  expect(report.months).toEqual({ "2025-12": 1, "2026-01": 1, unknown: 1 });
  expect(report.first100).toMatchObject({
    associations: 6,
    distinctGames: 3,
    withoutSpareGames: 2,
    withBothSides: 0,
  });
  expect(report.profiles[0].byMonth).toEqual(report.months);
  expect(report.profiles[1].coverage.colors.black).toBe(3);
});
it("never fills a shortlist with duplicates or counts a partial profile as complete", () => {
  const row = game("a", "2026-01-01");
  expect(() => auditCoverage(players, [row, row])).toThrow(/Duplicate/);
  const report = auditCoverage(players, [row]);
  expect(report.profiles[0].shortfall).toBe(49);
  expect(report.first100.associations).toBe(0);
  expect(report.thresholds[50].additionalAssociationsForTop100).toBe(98);
});
