import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const report = JSON.parse(
  readFileSync(
    new URL("../data/anand/historical-coverage-v1.json", import.meta.url),
  ),
);
const rows = JSON.parse(
  readFileSync(
    new URL("../data/anand/broadcast-inventory-v1/2024.json", import.meta.url),
  ),
);
const sum = (record) => Object.values(record).reduce((a, b) => a + b, 0);

describe("local historical coverage audit", () => {
  it("reconciles aggregate counts and retains the zero-eligibility gate", () => {
    expect(report.status).toBe("localCoverageOnlyNoRedistributionOrTraining");
    expect(report.sourceSha256).toBe(
      "9f7227690c26ed05688cf1c118c46585c8d6a69a054764f5ef2649c47aeb292f",
    );
    expect(sum(report.recordCounts)).toBe(4311);
    expect(
      report.recordCounts.accepted - report.counts.duplicateHeaderRows,
    ).toBe(report.distinctMainlines);
    expect(sum(report.targetColors)).toBe(report.distinctMainlines);
    expect(sum(report.years) + report.counts.metadataConflictMainlines).toBe(
      report.distinctMainlines,
    );
    expect(
      sum(report.formatHints) + report.counts.metadataConflictMainlines,
    ).toBe(report.distinctMainlines);
    expect(report.exactV6Mainlines).toBeLessThanOrEqual(
      report.exactBroadcastMainlines,
    );
    expect(report.exactAnyKnownMainlines).toBeGreaterThanOrEqual(
      report.exactPriorMainlines,
    );
    expect(report.exactAnyKnownMainlines).toBeGreaterThanOrEqual(
      report.exactBroadcastMainlines,
    );
    expect(
      report.counts.unmatchedDatedUnknownFormatCandidates,
    ).toBeLessThanOrEqual(report.formatHints.unknown);
    expect(report.counts.withClockHeader).toBe(0);
    expect(report.freshEligibleDecisions).toBe(0);
    expect(report.publishedRows).toBe(0);
    for (const key of [
      "rows",
      "moves",
      "scores",
      "pgn",
      "games",
      "positions",
    ]) {
      expect(report).not.toHaveProperty(key);
    }
  });

  it("keeps the two WR Cup classical slots per match distinct from the tiebreak", () => {
    const wr = rows.filter((r) => r.broadcast === "WR Chess Masters Cup 2024");
    const games = Object.fromEntries(wr.map((r) => [r.sourceId, r]));
    expect(wr).toHaveLength(5);
    for (const [id, date, color, result, slot] of [
      ["yn9piNGr", "2024-10-14", "white", "1/2-1/2", "Round of 16 | Game 1"],
      ["jH5aCqEr", "2024-10-14", "black", "0-1", "Round of 16 | Game 2"],
      ["hZAsp5YY", "2024-10-15", "black", "1/2-1/2", "Quarter-Finals 1"],
      ["k5v8bmSE", "2024-10-15", "white", "1/2-1/2", "Quarter-Finals 2"],
      ["FNJy6Txb", "2024-10-15", "black", "1-0", "QF | Tiebreak"],
    ]) {
      expect(games[id]).toMatchObject({
        date,
        color,
        result,
        targetFideId: "5000017",
      });
      expect(games[id].event.startsWith(slot + ":")).toBe(true);
      expect(games[id].priorResearchMainline).toBe(false);
      expect(games[id].clockHint).toBe("unknown");
    }
    // External event rules justify format research, not training/split approval.
    expect(report.freshEligibleDecisions).toBe(0);
  });
});
