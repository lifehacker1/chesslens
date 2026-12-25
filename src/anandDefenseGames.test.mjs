import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { masterGames } from "./masterGames";
import { grandmasters } from "./masterArchive";
const deltaBytes = readFileSync(
  "data/masters-pilot/targeted-coverage-v4.json.gz",
);
const files = JSON.parse(gunzipSync(deltaBytes)).files;
const catalogue = JSON.parse(files["index.json"]);
const evidence = JSON.parse(
  readFileSync("data/master-coaching/anand-defense-2026-evidence.json", "utf8"),
);
const expected = [
  {
    id: "anand-nie-blitz-2026",
    canonical: "X48w7T7e",
    plies: 59,
    ply: 42,
    side: "w",
    move: "Bxc3",
    reply: "bxc3",
    sha: "552e09b3620c5675d0386c748b6142070183d198e36a869ba3cc14a1537a64ac",
  },
  {
    id: "erigaisi-anand-blitz-2026",
    canonical: "zLHj5psC",
    plies: 87,
    ply: 31,
    side: "b",
    move: "Bxd6",
    reply: "Bxd6",
    sha: "e1b1bcd5e3c74abd39148ffc8c3a5625776ef7fd281f7a9162caf2993dcf4a6e",
  },
];
test("coaching records preserve exact licensed normalized source PGN, identity, color and recorded turning point", () => {
  const profile = grandmasters.find((p) => p.id === "anand");
  for (const e of expected) {
    const source = catalogue.games.find((g) => g.id === e.canonical);
    const pgn = JSON.parse(
      files["events/" + (source.shard || source.event) + ".json"],
    )[e.canonical];
    const pack = masterGames.find((g) => g.id === e.id);
    expect(profile.gameIds).toContain(e.id);
    expect(pack.sourceGameId).toBe(source.id);
    expect(pack.sourceCorpusVersion).toBe(evidence.sourceCorpusVersion);
    expect(pack.sourceLicense).toBe("CC BY-SA 4.0");
    expect(pack.source).toBe(source.source);
    expect(pack.pgn).toBe(pgn);
    expect(createHash("sha256").update(pgn).digest("hex")).toBe(e.sha);
    const b = new Chess();
    b.loadPgn(pgn);
    expect(b.getHeaders()[e.side === "w" ? "WhiteFideId" : "BlackFideId"]).toBe(
      "5000017",
    );
    expect(b.getHeaders().TimeControl).toBe("3+2");
    expect(b.getHeaders().Result).toBe("1-0");
    const hist = b.history({ verbose: true });
    expect(hist).toHaveLength(e.plies);
    expect(pack.turningPoints[0]).toMatchObject({
      ply: e.ply,
      side: e.side,
      fen: hist[e.ply].before,
      playedSan: e.move,
      solutionUci: hist[e.ply].lan,
    });
    expect(hist[e.ply + 1].san).toBe(e.reply);
  }
});
test("every legal check evasion is backed by a recorded engine evaluation and replayable alternative", () => {
  expect(evidence.nodesPerRestrictedMove).toBe(1000000);
  for (const e of expected) {
    const r = evidence.records.find((p) => p.gameId === e.canonical);
    const pack = masterGames.find((g) => g.id === e.id);
    expect(r.fen).toBe(pack.turningPoints[0].fen);
    const b = new Chess(r.fen);
    expect(b.inCheck()).toBe(true);
    expect(
      b
        .board()
        .flat()
        .filter((p) => p && p.type !== "p" && p.type !== "k"),
    ).toHaveLength(12);
    const legal = b
      .moves({ verbose: true })
      .map((m) => m.lan)
      .sort();
    expect(legal).toHaveLength(5);
    expect(r.checks.map((m) => m.move).sort()).toEqual(legal);
    const best = [...r.checks].sort((a, b) =>
      e.side === "w" ? b.cp - a.cp : a.cp - b.cp,
    )[0];
    expect(best.move).toBe(pack.turningPoints[0].solutionUci);
    expect(best.cp).toBe(e.side === "w" ? 144 : 328);
    for (const l of r.checks) {
      const replay = new Chess(r.fen);
      expect(l.pv[0]).toBe(l.move);
      for (const m of l.pv) {
        expect(
          replay.move({
            from: m.slice(0, 2),
            to: m.slice(2, 4),
            promotion: m[4],
          }),
        ).toBeTruthy();
      }
    }
  }
});
