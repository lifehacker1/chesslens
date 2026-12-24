import { it, expect } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { zstdCompressSync } from "node:zlib";
import { broadcastScores, verifyInput } from "../scripts/broadcastInput.mjs";
import { sha256Hex, shardEventGames } from "../scripts/corpusUtils.mjs";

function frame(input) {
  const compressed = zstdCompressSync(input);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x184d2a50);
  head.writeUInt32LE(4, 4);
  head.writeUInt32LE(compressed.length, 8);
  return Buffer.concat([head, compressed]);
}
function temp() {
  mkdirSync("test-results", { recursive: true });
  return mkdtempSync(resolve("test-results", "masters-input-"));
}
async function readAll(path) {
  const scores = [];
  for await (const s of broadcastScores(path)) scores.push(s);
  return scores;
}

it("reads the whole pinned export including split characters and event tags", async () => {
  const path = join(temp(), "data.pgn.zst");
  const scores = ['[Event "Étoile"]\n\n1. e4 *', '[Event "Two"]\n\n1. c4 *'];
  const all = Buffer.from(scores.join("\n\n"));
  for (const archive of [
    zstdCompressSync(all),
    Buffer.concat([
      frame(all.subarray(0, 9)),
      frame(all.subarray(9, 30)),
      frame(all.subarray(30)),
    ]),
  ]) {
    writeFileSync(path, archive);
    await expect(verifyInput(path, sha256Hex(archive))).resolves.toBe(
      sha256Hex(archive),
    );
    await expect(verifyInput(path, "0".repeat(64))).rejects.toThrow("mismatch");
    await expect(verifyInput(path)).rejects.toThrow("Supply");
    expect(await readAll(path)).toEqual(scores);
  }
  writeFileSync(path, frame(all).subarray(0, -2));
  await expect(readAll(path)).rejects.toThrow("frame");
});
it("splits large shards by encoded bytes and rejects invalid caps", () => {
  const entries = Array.from({ length: 3 }, (_, i) => ({
    metadata: { event: "test", id: String(i) },
    pgn: "♞".repeat(26000),
  }));
  expect(shardEventGames(entries).shards.size).toBe(3);
  expect(() => shardEventGames(entries, 0)).toThrow();
});
it("builds and verifies a small pinned catalogue without touching the app data", () => {
  const cwd = temp(),
    rating = join(cwd, "ratings.txt"),
    path = join(cwd, "scores.pgn.zst");
  mkdirSync(join(cwd, "src"));
  writeFileSync(join(cwd, "src", "openings.json"), "[]");
  const header = "ID             Fed Tit Sex FOA Rating";
  const ratings = [
    header,
    "123            IND GM  F       2550",
    "456            USA GM  M       2540",
  ].join("\n");
  writeFileSync(rating, ratings);
  const games = ["e4", "d4", "c4", "e4", "e4", "e4"]
    .map((move, i) =>
      [
        '[Event "Example"]',
        '[White "A"]',
        '[Black "B"]',
        '[WhiteFideId "123"]',
        '[BlackFideId "456"]',
        '[Result "1-0"]',
        '[Date "' +
          (i === 5 ? "2020.02.30" : "2020.02.0" + (i === 3 ? 1 : i + 1)) +
          '"]',
        '[GameURL "https://lichess.org/broadcast/test/round-1/abcdefgh/abcdefg' +
          i +
          '"]',
        "",
        "1. " +
          move +
          " {private test note} e5 2. Nf3 Nc6 3. Nc3 Nf6 4. a3 a6 5. b3 b6 6. h3 h6 7. g3 g6 8. Bg2 1-0",
      ].join("\n"),
    )
    .join("\n\n");
  const compressed = frame(Buffer.from(games));
  writeFileSync(path, compressed);
  const run = (script, ...args) =>
    execFileSync(process.execPath, [resolve("scripts", script), ...args], {
      cwd,
      encoding: "utf8",
      windowsHide: true,
    });
  const out = join(cwd, "staged-corpus"),
    report = join(cwd, "report.json");
  const published = join(cwd, "public/data/masters");
  mkdirSync(published, { recursive: true });
  writeFileSync(join(published, "index.json"), "sentinel");
  const args = [
    rating,
    "2020-02",
    path,
    "--sha256=" + rating + ":" + sha256Hex(ratings),
    "--sha256=" + path + ":" + sha256Hex(compressed),
    "--shard-max=2",
    "--output=" + out,
    "--report=" + report,
  ];
  expect(() =>
    run("build-masters-corpus.mjs", ...args, "--min-games=5"),
  ).toThrow();
  expect(readFileSync(join(published, "index.json"), "utf8")).toBe("sentinel");
  run("build-masters-corpus.mjs", ...args, "--min-games=4");
  const index = JSON.parse(readFileSync(join(out, "index.json"), "utf8"));
  expect(index.games.length).toBe(4);
  expect(index.games.filter((g) => g.date === "2020-02-01")).toHaveLength(1);
  expect(index.games.some((g) => g.date === "2020-02-05")).toBe(true);
  expect(readFileSync(join(published, "index.json"), "utf8")).toBe("sentinel");
  const counts = JSON.parse(readFileSync(report, "utf8"));
  expect(counts.recordsScanned).toBe(6);
  expect(counts.invalidOrPartialDate).toBe(1);
  expect(counts.duplicateGame).toBeGreaterThanOrEqual(1);
  expect(counts.selectedGames).toBe(4);
  expect(counts.candidateProfiles).toBe(2);
  expect(counts.recordedTimeControls).toEqual({ unknown: 4 });
  expect(counts.profileCoverage.map((p) => p.games)).toEqual([4, 4]);
  expect(index.players.length).toBe(2);
  expect(readFileSync(join(out, "events/test-p1.json"), "utf8")).not.toContain(
    "private test note",
  );
  expect(run("verify-masters-corpus.mjs", "--output=" + out)).toContain(
    "4 legal games across 2 shards",
  );
});
