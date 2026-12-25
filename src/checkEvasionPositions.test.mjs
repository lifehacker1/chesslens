import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { questionsForTrack } from "./scorecardTracks";
const evidence = JSON.parse(
  readFileSync("data/master-coaching/check-evasion-v1-evidence.json", "utf8"),
);
const files = JSON.parse(
  gunzipSync(
    Buffer.concat(
      [0, 1, 2, 3].map((n) =>
        readFileSync(
          `data/masters-pilot/august-november-2026.v3.json.gz.part-0${n}`,
        ),
      ),
    ),
  ),
).files;
const catalog = JSON.parse(files["index.json"]).games;
test("fresh assessment source, positions and complete engine reply evidence match each distinct broadcast score", () => {
  expect(evidence.license).toBe("CC BY-SA 4.0");
  expect(evidence.nodes).toBe(1_000_000);
  const questions = questionsForTrack("check-evasion-v1");
  const groups = new Set();
  let plies = 0;
  for (const stage of ["before", "after"]) {
    for (const [i, pair] of evidence.pairs.entries()) {
      const p = pair[stage],
        q = questions.find(
          (x) => x.id === `check-evasion-v1:${stage}-${i + 1}`,
        );
      const source = catalog.find((g) => g.id === p.gameId);
      expect(source.source).toBe(p.source);
      expect(groups.has(p.eventId)).toBe(false);
      groups.add(p.eventId);
      const pgn = JSON.parse(
        files["events/" + (source.shard || source.event) + ".json"],
      )[p.gameId];
      const replay = new Chess();
      replay.loadPgn(pgn);
      expect(replay.history({ verbose: true })[p.ply].before).toBe(q.fen);
      expect(q.fen).toBe(p.fen);
      expect(q.source).toBe(p.source);
      const board = new Chess(q.fen);
      expect(board.inCheck()).toBe(true);
      expect(board.turn()).toBe(p.side);
      expect(p.checks.map((c) => c.uci).sort()).toEqual(
        board
          .moves({ verbose: true })
          .map((m) => m.lan)
          .sort(),
      );
      const sorted = [...p.checks].sort((a, b) =>
        p.side === "w" ? b.cp - a.cp : a.cp - b.cp,
      );
      expect(q.accepted).toEqual([sorted[0].uci]);
      expect(Math.abs(sorted[0].cp - sorted[1].cp)).toBe(p.summary.gap);
      expect(p.summary.gap).toBeGreaterThanOrEqual(200);
      for (const line of p.checks) {
        const b = new Chess(p.fen);
        expect(line.pv[0]).toBe(line.uci);
        for (const uci of line.pv) {
          expect(b.move(uci)).toBeTruthy();
          plies++;
        }
      }
    }
  }
  expect(groups.size).toBe(6);
  expect(plies).toBe(393);
  const rook = questionsForTrack("rook-v1");
  expect(rook.map((q) => q.id)).toEqual([
    "rook-v1:before-1",
    "rook-v1:before-2",
    "rook-v1:before-3",
    "rook-v1:after-1",
    "rook-v1:after-2",
    "rook-v1:after-3",
  ]);
  expect(questions.every((q) => !rook.some((r) => r.id === q.id))).toBe(true);
});
