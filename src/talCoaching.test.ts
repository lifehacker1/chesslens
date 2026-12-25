import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { masterGames } from "./masterGames";

const botvinnik = masterGames.find(
  (g) => g.id === "tal-botvinnik-1960-game-6",
)!;
const smyslov = masterGames.find((g) => g.id === "tal-attack-1959")!;

test("historical coach correction preserves both existing score identities and all recorded checkpoints", () => {
  for (const [pack, sha, count] of [
    [
      botvinnik,
      "f634564777c9c3631e96a2e1873f486d7b36992d770f543a41eb4bc2224d8d82",
      93,
    ],
    [
      smyslov,
      "2c4ba5424d92e1a860eb2561f0bc8e5755689297df0ab4e9327987af7721ba73",
      45,
    ],
  ] as const) {
    expect(createHash("sha256").update(pack.pgn).digest("hex")).toBe(sha);
    const b = new Chess();
    b.loadPgn(pack.pgn);
    expect(b.history()).toHaveLength(count);
    for (const p of pack.turningPoints) {
      expect(b.history({ verbose: true })[p.ply]).toMatchObject({
        before: p.fen,
        san: p.playedSan,
        lan: p.solutionUci,
      });
    }
  }
  expect(botvinnik.turningPoints.every((p) => p.historicalChoice)).toBe(true);
  expect(smyslov.scoreExcerpt).toBe(true);
  expect(smyslov.source).toMatch(/^https:/);
});
test("engine audit supports historical risk labels and legal defence, not claims of a forced win", () => {
  const evidence = readFileSync(
    "data/master-coaching/tal-existing-audit-1m.jsonl",
    "utf8",
  );
  expect(createHash("sha256").update(evidence).digest("hex")).toBe(
    "5db4005f9999c8a5ee03eb9ec8b08f348061b64f49e4629875923c7e84495862",
  );
  const rows = evidence
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  expect(rows).toHaveLength(7);
  for (const row of rows) {
    const pack = masterGames.find((p) => p.id === row.id)!;
    const point = pack.turningPoints.find((p) => p.ply === row.ply)!;
    expect(point.fen).toBe(row.fen);
    expect(point.solutionUci).toBe(row.uci);
    for (const key of ["best", "recorded"]) {
      const b = new Chess(row.fen);
      const pv = row[key].pv;
      expect(pv[0]).toBe(row[key].best);
      if (key === "recorded") expect(pv[0]).toBe(row.uci);
      for (const uci of pv) b.move(uci);
    }
  }
  expect(rows[0].best.score).toBeGreaterThan(rows[0].recorded.score);
  expect(rows[1].best.score).toBeGreaterThan(rows[1].recorded.score);
  expect(botvinnik.turningPoints[0].explanation).toContain("23.a3");
  expect(botvinnik.turningPoints[1].explanation).toContain("25.Bxf3");
  const qg5 = smyslov.turningPoints.find((p) => p.ply === 28)!;
  const b = new Chess(qg5.fen);
  b.move(qg5.solutionUci);
  expect(b.moves()).toContain("g6");
  expect(qg5.explanation).toContain("15…g6");
  const nh6 = smyslov.turningPoints.find((p) => p.ply === 30)!;
  const c = new Chess(nh6.fen);
  c.move(nh6.solutionUci);
  expect(c.moves()).toEqual(["Kh8"]);
  const qxf7 = smyslov.turningPoints.find((p) => p.ply === 36)!;
  const d = new Chess(qxf7.fen);
  d.move(qxf7.solutionUci);
  d.move("Rxf7");
  d.move("Rxd8+");
  expect(d.isCheckmate()).toBe(false);
});
