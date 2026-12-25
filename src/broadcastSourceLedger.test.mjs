import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const root = "data/master-curation/source-ledger-v1/";
const checksum = (bytes) => createHash("sha256").update(bytes).digest("hex");

test("source ledger explicitly separates verified staging from published inputs", () => {
  const list = readFileSync(
    root + "official-broadcast-sha256sums-2026-12-25.txt",
  );
  const ledger = JSON.parse(readFileSync(root + "ledger.json", "utf8"));
  expect(checksum(list)).toBe(ledger.checksumListSha256);
  const pins = new Map();
  for (const m of list
    .toString()
    .matchAll(
      /^([a-f0-9]{64})\s+(lichess_db_broadcast_\d{4}-\d{2}\.pgn\.zst)$/gm,
    )) {
    expect(pins.has(m[2])).toBe(false);
    pins.set(m[2], m[1]);
  }
  expect(ledger.sources).toHaveLength(19);
  expect(new Set(ledger.sources.map((x) => x.month)).size).toBe(19);
  const screened = ledger.sources.filter((x) => x.cohortScreen);
  expect(screened.map((x) => x.month)).toEqual([
    "2024-11",
    "2024-12",
    "2025-10",
    "2025-11",
    "2026-02",
    "2026-03",
  ]);
  expect(
    screened.reduce((n, x) => n + x.cohortScreen.legalDistinctCandidates, 0),
  ).toBe(581);
  for (const row of ledger.sources) {
    expect(row.file).toBe("lichess_db_broadcast_" + row.month + ".pgn.zst");
    expect(row.url).toBe("https://database.lichess.org/broadcast/" + row.file);
    expect(row.status).toBe("verified_local");
    expect(row.officialSha256).toBe(pins.get(row.file));
    expect(row.localSha256).toBe(row.officialSha256);
    expect(row.bytes).toBeGreaterThan(0);
    expect(row.license).toBe("CC BY-SA 4.0");
    if (row.previousPublishedInputSha256) {
      expect(row.previousPublishedInputSha256).toBe(row.officialSha256);
      expect(row.previousInputEditions.length).toBeGreaterThan(0);
    }
    if (row.cohortScreen) {
      expect(row.publicationStatus).toBe("staged_only");
      expect(row.cohortScreen.sha256).toBe(row.officialSha256);
      expect(row.cohortScreen.month).toBe(row.month);
      const { exactTargetHeader, invalidHeader, replayRejected } =
        row.cohortScreen.stats;
      expect(row.cohortScreen.legalDistinctCandidates).toBe(
        exactTargetHeader - invalidHeader - replayRejected,
      );
      expect(row.retrievedAt).toBeTruthy();
      expect(row.cohortScreen.events.length).toBeGreaterThan(0);
    }
    if (!row.retrievedAt)
      expect(row.retrievalDateEvidence).toContain("not independently recorded");
  }
});
