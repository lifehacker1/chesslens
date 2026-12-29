import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { masterGames } from "./masterGames";
import { grandmasters } from "./masterArchive";

const id = "anand-gao-najdorf-2026";
const canonical = "8KjYJtSW";
const pack = masterGames.find((g) => g.id === id);
const sha = (value) => createHash("sha256").update(value).digest("hex");
const raw = readFileSync(
  "data/master-coaching/anand-najdorf-2026-evidence.jsonl",
  "utf8",
);
const rows = raw.trim().split("\n").map(JSON.parse);
const plies = [16, 18, 20, 24];
const alternatives = [["d1d3"], [], ["a2a3", "c3d5"], ["b3a5", "d2f2"]];

test("retains the exact licensed Anand–Gao score and recorded opening sequence", () => {
  const files = JSON.parse(
    gunzipSync(readFileSync("data/masters-pilot/targeted-coverage-v4.json.gz")),
  ).files;
  const game = JSON.parse(files["index.json"]).games.find(
    (g) => g.id === canonical,
  );
  const shard = files["events/" + (game.shard || game.event) + ".json"];
  expect(sha(shard)).toBe(
    "ae37f91c4dd27d9ddcd3181d9fd180cd851cf0cbae92aa43e49ef4822d2e6de7",
  );
  const score = JSON.parse(shard)[canonical];
  expect(sha(score)).toBe(
    "6541bcf09938316aba8c29a3ddb2efef64aa3907da4c2ac0665425e7581156c2",
  );
  expect(pack).toMatchObject({
    pgn: score,
    source: game.source,
    sourceGameId: canonical,
    sourceLicense: "CC BY-SA 4.0",
    sourceCorpusVersion:
      "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12",
  });
  expect(grandmasters.find((g) => g.id === "anand").gameIds).toContain(id);
  const board = new Chess();
  board.loadPgn(score);
  expect(board.getHeaders()).toMatchObject({
    WhiteFideId: "5000017",
    Result: "1-0",
    Date: "2026.06.20",
    ECO: "B90",
    TimeControl: "3+2",
  });
  const moves = board.history({ verbose: true });
  expect(moves).toHaveLength(81);
  expect(moves.slice(16, 26).map((m) => m.san)).toEqual([
    "Qd2",
    "O-O",
    "O-O-O",
    "Nbd7",
    "g4",
    "b5",
    "Rg1",
    "Nb6",
    "g5",
    "Nh5",
  ]);
  expect(pack.turningPoints).toHaveLength(4);
  for (const [i, ply] of plies.entries()) {
    expect(pack.turningPoints[i]).toMatchObject({
      ply,
      fen: moves[ply].before,
      side: "w",
      solutionUci: moves[ply].lan,
      playedSan: moves[ply].san,
      historicalChoice: true,
    });
    expect(pack.turningPoints[i].alternateUcis ?? []).toEqual(alternatives[i]);
  }
});

test("both completed-depth rankings independently replay and justify accepted alternatives", () => {
  expect(sha(raw)).toBe(
    "629ac8d010786fd263a898b44b0e35d79522937c7ec8484fb99b99da7238b49e",
  );
  expect(rows).toHaveLength(8);
  let legal = 0;
  for (const [i, ply] of plies.entries()) {
    const point = pack.turningPoints[i];
    const searches = rows.filter((r) => r.ply === ply);
    expect(searches.map((r) => r.depth)).toEqual([13, 14]);
    for (const row of searches) {
      expect(row.fen).toBe(point.fen);
      expect(row.uci).toBe(point.solutionUci);
      expect(row.lines).toHaveLength(6);
      expect(new Set(row.lines.map((l) => l.pv[0])).size).toBe(6);
      expect(row.lines[0].pv[0]).toBe(point.solutionUci);
      for (const line of row.lines) {
        expect(line.depth).toBe(row.depth);
        expect(line.kind).toBe("cp");
        const board = new Chess(row.fen);
        for (const uci of line.pv) {
          expect(board.move(uci)).toBeTruthy();
          legal++;
        }
      }
    }
    const stable = searches[0].lines
      .filter((l) => searches[0].lines[0].score - l.score <= 20)
      .map((l) => l.pv[0])
      .filter((uci) =>
        searches[1].lines.some(
          (l) => l.pv[0] === uci && searches[1].lines[0].score - l.score <= 20,
        ),
      );
    expect(stable.sort()).toEqual(
      [point.solutionUci, ...alternatives[i]].sort(),
    );
  }
  expect(legal).toBe(722);
});
