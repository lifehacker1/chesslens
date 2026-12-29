import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { retentionQuestions } from "./checkEvasionRetention";
const sha = (x) => createHash("sha256").update(x).digest("hex");
const rows = (file, hash) => {
  const bytes = readFileSync(
    "data/master-coaching/check-evasion-retention-" + file + ".jsonl",
  );
  expect(sha(bytes)).toBe(hash);
  return bytes.toString("utf8").trim().split("\n").map(JSON.parse);
};
test("all three delayed forms match exact verified source scores and legal restricted engine evidence", () => {
  const full = rows(
    "full",
    "8b04e00b06e3b51b3abc338fde11389f6bc17e93f2a36c6a6e14e8ff11e6963d",
  );
  const lite = rows(
    "lite",
    "c4a90dff67c31dd9d7d31780459e0bc331d1c16638165ad73322c2b1486dd25e",
  );
  const archive = readFileSync(
    "data/masters-pilot/reserve-coverage-v6-supplement.json.gz",
  );
  const files = JSON.parse(gunzipSync(archive)).files;
  expect(sha(archive)).toBe(
    "11801d5ca4017cf42171b132665896cdf51a2166d85a9a75656c9cdba0c0835b",
  );
  const index = JSON.parse(files["index.json"]);
  expect(full).toHaveLength(3);
  expect(lite).toHaveLength(3);
  const events = new Set();
  let replies = 0,
    plies = 0;
  for (const [i, f] of full.entries()) {
    const q = retentionQuestions[i],
      l = lite.find((row) => row.gameId === f.gameId);
    expect(q.fen).toBe(f.fen);
    expect(q.source).toBe(f.source);
    expect(q.accepted).toEqual([f.played]);
    expect(l.gameId).toBe(f.gameId);
    expect(l.fen).toBe(f.fen);
    expect(index.games.find((g) => g.id === f.gameId).source).toBe(q.source);
    const shard = files[f.shard];
    expect(sha(shard)).toBe(f.shardSha256);
    const pgn = JSON.parse(shard)[f.gameId];
    expect(sha(pgn)).toBe(f.scoreSha256);
    const game = new Chess();
    game.loadPgn(pgn);
    const played = game.history({ verbose: true })[f.ply];
    expect(played.before).toBe(q.fen);
    expect(played.lan).toBe(f.played);
    events.add(f.eventId);
    const legal = new Chess(q.fen)
      .moves({ verbose: true })
      .map((m) => m.lan)
      .sort();
    for (const r of [f, l]) {
      expect(r.checks.map((c) => c.uci).sort()).toEqual(legal);
      const sorted = [...r.checks].sort((a, b) => b.score - a.score);
      expect(sorted.every((c) => c.kind === "cp")).toBe(true);
      expect(sorted[0].uci).toBe(f.played);
      expect(sorted[0].score - sorted[1].score).toBeGreaterThanOrEqual(200);
      for (const c of r.checks) {
        const board = new Chess(q.fen);
        expect(c.pv[0]).toBe(c.uci);
        for (const uci of c.pv) board.move(uci);
        if (r === f) plies += c.pv.length;
      }
    }
    replies += legal.length;
  }
  expect(events.size).toBe(3);
  expect(replies).toBe(9);
  expect(plies).toBe(182);
});
