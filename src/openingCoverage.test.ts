import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import records from "./openingCoverageScores.json";
import { masterOpenings } from "./openingCatalogue";
import { openingIds, isKnownOpeningId } from "./openingIds";

const sha = (value: string) => createHash("sha256").update(value).digest("hex");
const expected = {
  C57: ["BEMR74Qd", 89, ["Ng5", "d5", "Nd4", "c3"]],
  C25: ["pRu999UG", 103, ["Nc6", "a3", "d3", "Nf3"]],
  C30: ["mWD4hkDy", 105, ["f4", "Bc5", "d6", "c3"]],
  B70: ["HM3q3bz2", 78, ["g6", "g3", "Bg7", "Nc6"]],
  C02: ["kLjwGbOa", 130, ["e5", "c5", "c3", "Bd7"]],
  B12: ["ZLEcLbcn", 143, ["e5", "Bf5", "e6", "c5"]],
  D53: ["A7y47QTa", 96, ["Nf6", "Bg5", "Be7", "exd5"]],
  D58: ["6pAWIcsQ", 62, ["h6", "b6", "exd5", "Bb7"]],
  E20: ["OyWC9M8Q", 72, ["Bb4", "f3", "c5", "Bxc3+"]],
  D85: ["39A7MQlC", 98, ["d5", "e4", "bxc3", "c5"]],
  E15: ["yEo7tWop", 46, ["b6", "Ba6", "Nbd2", "d5"]],
  A57: ["L97YkRXg", 177, ["b5", "cxb5", "a6", "Qa5+"]],
} as const;
type Archive = { files: Record<string, string> };
const archives = new Map<string, Archive>();
function archive(file: string) {
  if (!archives.has(file)) {
    const bytes = file.endsWith(".v3.json.gz")
      ? Buffer.concat(
          [0, 1, 2, 3].map((i) => readFileSync(file + ".part-0" + i)),
        )
      : readFileSync(file);
    archives.set(file, JSON.parse(gunzipSync(bytes).toString("utf8")));
  }
  return archives.get(file)!;
}

describe("Exact opening coverage", () => {
  it("contains all 12 missing ECO codes while preserving the original 26 IDs and order", () => {
    expect(openingIds).toEqual(masterOpenings.map((o) => o.id));
    expect(openingIds.every(isKnownOpeningId)).toBe(true);
    expect(isKnownOpeningId("not-an-opening")).toBe(false);
    expect(masterOpenings.slice(0, 26).map((o) => o.id)).toEqual([
      "italian",
      "ruy-lopez",
      "ruy-lopez-closed",
      "evans-gambit",
      "kings-gambit",
      "vienna-game",
      "scotch",
      "petrov-defense",
      "sicilian",
      "sicilian-najdorf",
      "sicilian-dragon",
      "caro-kann",
      "french-classical",
      "french-winawer",
      "scandinavian",
      "pirc-defense",
      "queens-gambit",
      "qgd-orthodox",
      "slav",
      "london",
      "catalan",
      "nimzo-indian",
      "grunfeld-defense",
      "kings-indian",
      "english",
      "reti-opening",
    ]);
    expect(records.map((r) => r.eco).sort()).toEqual(
      Object.keys(expected).sort(),
    );
    expect(
      masterOpenings
        .slice(26)
        .map((o) => o.eco)
        .sort(),
    ).toEqual(Object.keys(expected).sort());
  });
  it.each(records)(
    "matches the licensed archive and replays $eco ($id)",
    (r) => {
      const [id, plies, checkpointMoves] =
        expected[r.eco as keyof typeof expected];
      const shard = archive(r.archive).files[r.archiveShard];
      expect(sha(shard)).toBe(r.archiveShardSha256);
      expect(JSON.parse(shard)[id]).toBe(r.pgn);
      expect(sha(r.pgn)).toBe(r.pgnSha256);
      expect(r.id).toBe(id);
      expect(r.sourceLicense).toBe("CC BY-SA 4.0");
      const opening = masterOpenings.find((o) => o.eco === r.eco)!;
      expect(opening.model).toMatchObject({
        pgn: r.pgn,
        source: r.source,
        sourceLicense: r.sourceLicense,
      });
      const board = new Chess();
      board.loadPgn(r.pgn);
      expect(board.getHeaders()).toMatchObject({
        ECO: r.eco,
        Opening: r.opening,
        White: r.white,
        Black: r.black,
        Date: r.date,
        Result: r.result,
        GameURL: r.source,
      });
      expect(opening.replay.moves).toHaveLength(plies);
      expect(
        opening.checkpoints.map(({ ply }) => opening.line[ply - 1].san),
      ).toEqual(checkpointMoves);
      expect(opening.checkpoints.at(-1)?.ply).toBe(opening.line.length);
      expect(opening.fens).toEqual(
        opening.replay.fens.slice(0, opening.line.length + 1),
      );
    },
  );
});
