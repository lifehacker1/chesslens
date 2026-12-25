import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { masterGames } from "./masterGames";
import { grandmasters, championships } from "./masterArchive";

const id = "anand-petrov-passed-pawn-2026";
const canonical = "lkZJ8nmn";
const pack = masterGames.find((g) => g.id === id);
const evidence = JSON.parse(
  readFileSync(
    "data/master-coaching/anand-passed-pawn-2026-evidence.json",
    "utf8",
  ),
);

test("Anand pawn lesson preserves historical licensed score and exact connected positions", () => {
  const arc = Buffer.concat(
    [0, 1, 2, 3].map((i) =>
      readFileSync(
        "data/masters-pilot/august-november-2026.v3.json.gz.part-0" + i,
      ),
    ),
  );
  const v3 = JSON.parse(gunzipSync(arc)).files;
  const v4 = JSON.parse(
    gunzipSync(readFileSync("data/masters-pilot/targeted-coverage-v4.json.gz")),
  ).files;
  const matches = [v3, v4].flatMap((files) =>
    JSON.parse(files["index.json"])
      .games.filter((g) => g.id === canonical)
      .map((game) => ({
        game,
        score: JSON.parse(
          files["events/" + (game.shard || game.event) + ".json"],
        )[canonical],
      })),
  );
  expect(matches).toHaveLength(1);
  const { game, score } = matches[0];
  expect(pack.pgn).toBe(score);
  expect(createHash("sha256").update(score).digest("hex")).toBe(
    evidence.sourceScoreSha256,
  );
  expect(pack.sourceGameId).toBe(canonical);
  expect(pack.sourceLicense).toBe("CC BY-SA 4.0");
  expect(pack.sourceCorpusVersion).toBe(evidence.sourceCorpusVersion);
  expect(pack.source).toBe(game.source);
  expect(grandmasters.find((g) => g.id === "anand").gameIds).toContain(id);
  expect(championships.every((g) => !g.gameIds.includes(id))).toBe(true);
  const board = new Chess();
  board.loadPgn(score);
  expect(board.getHeaders()).toMatchObject({
    WhiteFideId: "5000017",
    Result: "1-0",
    Date: "2026.06.18",
  });
  const h = board.history({ verbose: true });
  expect(h).toHaveLength(205);
  expect(h.slice(76, 82).map((m) => m.san)).toEqual([
    "Qxe5",
    "dxe5",
    "Ng4",
    "Rf7",
    "Be4",
    "Kg8",
  ]);
  for (const [i, ply] of [76, 78].entries()) {
    expect(pack.turningPoints[i]).toMatchObject({
      ply,
      fen: h[ply].before,
      side: "w",
      solutionUci: h[ply].lan,
      playedSan: h[ply].san,
    });
  }
  expect(pack.turningPoints[0].alternateUcis ?? []).toEqual([]);
  expect(pack.turningPoints[1].historicalChoice).toBe(true);
  expect(pack.turningPoints[1].alternateUcis).toEqual(["d5d6"]);
});

test("two-budget evaluation preserves strongest alternative without relabelling recorded Ng4", () => {
  expect(evidence.engine).toBe("Stockfish 19.0.1 Full WASM single");
  expect(evidence.nodesPerSearch).toEqual([1000000, 2000000]);
  let legalPlies = 0;
  for (const [i, ply] of [76, 78].entries()) {
    const rows = evidence.records.filter((r) => r.ply === ply);
    expect(rows.map((r) => r.nodes)).toEqual(evidence.nodesPerSearch);
    for (const row of rows) {
      expect(row.status).toBe("complete");
      expect(row.fen).toBe(pack.turningPoints[i].fen);
      expect(row.lines).toHaveLength(6);
      expect(new Set(row.lines.map((l) => l.depth)).size).toBe(1);
      expect(new Set(row.lines.map((l) => l.pv[0])).size).toBe(6);
      expect(row.lines[0].pv[0]).toBe(row.root);
      for (const line of row.lines) {
        const b = new Chess(row.fen);
        expect(line.kind).toBe("cp");
        for (const move of line.pv) {
          expect(b.move(move)).toBeTruthy();
          legalPlies++;
        }
      }
    }
    const stable = rows[0].lines
      .filter(
        (l) => rows[0].lines[0].score - l.score <= evidence.acceptedThresholdCP,
      )
      .map((l) => l.pv[0])
      .filter((u) =>
        rows[1].lines.some(
          (l) =>
            l.pv[0] === u &&
            rows[1].lines[0].score - l.score <= evidence.acceptedThresholdCP,
        ),
      );
    expect(stable).toEqual(evidence.qualifiedMoves[ply]);
  }
  expect(legalPlies).toBe(evidence.independentLegalPVPlies);
  expect(evidence.qualifiedMoves[76]).toEqual(["e3e5"]);
  expect(evidence.qualifiedMoves[78]).toEqual(["d5d6"]);
  expect(evidence.recordedMoves[78]).toBe("h2g4");
});
