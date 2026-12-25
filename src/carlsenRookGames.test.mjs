import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { masterGames } from "./masterGames";
import { championships, grandmasters } from "./masterArchive";
const id = "artemiev-carlsen-rook-2026";
const canonical = "xEBTZPuQ";
const pack = masterGames.find((g) => g.id === id);
const evidence = JSON.parse(
  readFileSync("data/master-coaching/carlsen-rook-2026-evidence.json", "utf8"),
);

test("Carlsen coach uses the exact licensed corpus score and both connected recorded positions", () => {
  const archive = Buffer.concat(
    Array.from({ length: 4 }, (_, i) =>
      readFileSync(
        "data/masters-pilot/august-november-2026.v3.json.gz.part-0" + i,
      ),
    ),
  );
  const files = JSON.parse(gunzipSync(archive)).files;
  const game = JSON.parse(files["index.json"]).games.find(
    (g) => g.id === canonical,
  );
  const score = JSON.parse(
    files["events/" + (game.shard || game.event) + ".json"],
  )[canonical];
  expect(pack.pgn).toBe(score);
  expect(createHash("sha256").update(score).digest("hex")).toBe(
    "9d889f45c408499ca8d3a61d198ee617435fc90d60c07db5b6a2e712296a3c09",
  );
  expect(pack.source).toBe(game.source);
  expect(pack.sourceGameId).toBe(canonical);
  expect(pack.sourceLicense).toBe("CC BY-SA 4.0");
  expect(pack.sourceCorpusVersion).toBe(evidence.sourceCorpusVersion);
  expect(grandmasters.find((g) => g.id === "carlsen").gameIds).toEqual([
    "carlsen-anand-2013-game-5",
    id,
  ]);
  expect(championships.every((g) => !g.gameIds.includes(id))).toBe(true);
  const board = new Chess();
  board.loadPgn(score);
  expect(board.getHeaders()).toMatchObject({
    BlackFideId: "1503014",
    Result: "0-1",
    Date: "2026.11.20",
    TimeControl: "600",
  });
  expect(board.getHeaders().GameURL).toContain("/armageddon/");
  const history = board.history({ verbose: true });
  expect(history).toHaveLength(109);
  for (const [i, ply] of [97, 101].entries()) {
    expect(pack.turningPoints[i]).toMatchObject({
      ply,
      fen: history[ply].before,
      side: "b",
      solutionUci: history[ply].lan,
      playedSan: i === 0 ? "Ke4" : "Ke2",
    });
  }
  expect(history.slice(97, 108).map((m) => m.san)).toEqual([
    "Ke4",
    "b5",
    "Kd3",
    "Rf7",
    "Ke2",
    "Rxf6",
    "Rb1+",
    "Kh2",
    "Kxf2",
    "e4",
    "Ke2",
  ]);
});

test("both rook-ending exercises accept evidenced sound alternatives and every legal line replays", () => {
  expect(evidence.nodesPerRestrictedMove).toBe(1000000);
  expect(evidence.hashMB).toBe(16);
  for (const [i, r] of evidence.records.entries()) {
    const point = pack.turningPoints[i];
    expect(point.fen).toBe(r.fen);
    expect(point.solutionUci).toBe(r.uci);
    const b = new Chess(r.fen);
    expect(b.turn()).toBe("b");
    expect(b.board().flat().filter(Boolean)).toHaveLength(10);
    expect(b.inCheck()).toBe(false);
    expect(r.candidates.map((c) => c.uci).sort()).toEqual(
      b
        .moves({ verbose: true })
        .map((m) => m.lan)
        .sort(),
    );
    expect(r.candidates).toHaveLength(i === 0 ? 14 : 17);
    const accepted = r.candidates
      .filter(
        (c) =>
          c.uci !== point.solutionUci &&
          c.kind === "cp" &&
          c.score >= r.alternativeThresholdCp,
      )
      .map((c) => c.uci);
    expect(point.alternateUcis).toEqual(accepted);
    expect(accepted).toEqual(
      i === 0 ? ["e5e4", "f5g4"] : ["f6f5", "e5e4", "d3d2", "b2b5", "b2b1"],
    );
    expect(r.candidates.find((c) => c.uci === point.solutionUci).score).toBe(
      i === 0 ? 138 : 705,
    );
    for (const c of r.candidates) {
      const replay = new Chess(r.fen);
      expect(c.pv[0]).toBe(c.uci);
      for (const move of c.pv) expect(replay.move(move)).toBeTruthy();
    }
  }
});
