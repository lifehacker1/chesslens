import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { expect, test } from "vitest";

const root = "data/anand/";
const dir = root + "broadcast-inventory-v1/";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

test("broadcast inventory pins every month and exactly accounts for the source records", () => {
  const index = read(dir + "index.json");
  const pinPath = root + "broadcast-checksums-v1.json";
  const pins = read(pinPath);
  expect(index.pinsSha256).toBe(sha(readFileSync(pinPath)));
  expect(index.license).toBe("https://creativecommons.org/licenses/by-sa/4.0/");
  expect(index.months).toBe(83);
  expect(index.archives).toHaveLength(83);
  const actualPins = Object.fromEntries(
    index.archives.map((row) => [
      "lichess_db_broadcast_" + row.month + ".pgn.zst",
      row.sha256,
    ]),
  );
  expect(actualPins).toEqual(pins.archives);
  expect(index.records).toBe(1335880);
  expect(index.records).toBe(pins.expectedRecords);
  expect(index.archives.reduce((sum, row) => sum + row.records, 0)).toBe(
    index.records,
  );
  expect(Object.values(index.counts).reduce((a, b) => a + b, 0)).toBe(
    index.records,
  );
  expect(index.counts.accepted).toBe(index.acceptedRecords);
  expect(index.priorAuditSha256).toBe(
    sha(readFileSync(root + "catalogue-v6-audit.json")),
  );
  expect(index.freshEligibleDecisions).toBe(0);
  expect(index.status).toBe("inventory only; no training, split or evaluation");
});

const inventory = read(dir + "index.json");
test.each(Object.entries(inventory.shards))(
  "annual candidate scores independently replay and retain source identity: %s",
  (file, manifest) => {
    const bytes = readFileSync(dir + file);
    expect(bytes.length).toBe(manifest.bytes);
    expect(sha(bytes)).toBe(manifest.sha256);
    const annual = JSON.parse(bytes.toString("utf8"));
    expect(annual).toHaveLength(manifest.rows);
    for (const row of annual) {
      expect(row.archiveMonth.startsWith(file.slice(0, 4))).toBe(true);
      expect(row.color === "white" || row.color === "black").toBe(true);
      expect(row.source).toMatch(
        /^https:\/\/lichess\.org\/broadcast\/[^/\s]+\/[^/\s]+\/[A-Za-z0-9]{8}\/[A-Za-z0-9]{8}$/,
      );
      expect(row.source.endsWith("/" + row.sourceId)).toBe(true);
      if (row.identity === "fide") expect(row.targetFideId).toBe("5000017");
      else {
        expect(row.identity).toBe("exactAlias");
        expect([null, "", "?", "0"]).toContain(row.targetFideId);
        const name = row.targetName
          .toLowerCase()
          .match(/[a-z]+/g)
          ?.join(" ");
        expect([
          "anand v",
          "anand viswanathan",
          "viswanathan anand",
          "vishy anand",
        ]).toContain(name);
      }
      expect(row.broadcast).not.toMatch(
        /Carolinas Classic 2024 \| U1300|Casablanca Chess|NC-Masters/i,
      );
      expect(row.key).toBe(sha(row.color + ":" + row.moves));
      const board = new Chess();
      for (const uci of row.moves.split(" ")) {
        const played = board.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          ...(uci.length === 5 ? { promotion: uci[4] } : {}),
        });
        expect(played.lan).toBe(uci);
      }
    }
  },
  30000,
);

test("annual candidate shards agree with aggregate identity counts", () => {
  const index = inventory;
  const rows = Object.keys(index.shards).flatMap((file) => read(dir + file));
  expect(rows).toHaveLength(index.acceptedRecords);
  expect(new Set(rows.map((row) => row.key)).size).toBe(
    index.distinctMainlines,
  );
  expect(new Set(rows.map((row) => row.sourceId)).size).toBe(
    index.distinctSourceIds,
  );
  expect(index.repeatedMainlineRecords).toBe(
    rows.length - index.distinctMainlines,
  );
  expect(index.duplicateSourceRecords).toBe(
    rows.length - index.distinctSourceIds,
  );
});
