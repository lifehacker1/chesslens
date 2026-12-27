import { expect, it } from "vitest";
import { Chess } from "chess.js";
import { defaultOptions } from "./engine";
import { canonicalPgn, type SavedGame } from "./reviewStorage";
import { validateSavedSourceRecord } from "./backupSavedSourcePrototype";

function record(): SavedGame {
  const pgn =
    '[White "Synthetic"]\n[Black "Opponent"]\n\n1. e4 e5 2. Nf3 Nc6 *';
  const branch = new Chess();
  branch.move("d4");
  return {
    id: canonicalPgn(pgn),
    name: "అనంద్ ♞",
    collections: ["a", "b"],
    downloadOnly: true,
    sourceUrl: "https://www.chess.com/game/live/123",
    playedAt: 123,
    timeClass: "rapid",
    session: {
      version: 1,
      pgn,
      ply: 3,
      flipped: true,
      view: "review",
      source: "chesscom",
      options: { ...defaultOptions, cpuMode: "single" },
      evaluations: {
        0: {
          cp: 7,
          depth: 12,
          best: "e2e4",
          pv: ["e2e4"],
          lines: [{ cp: 2, depth: 12, best: "d2d4" }],
          cached: true,
        },
      },
      running: true,
      updatedAt: 123,
      branch: branch.fen(),
      branchMove: { from: "d2", to: "d4" },
      branchCaptures: { w: ["p"], b: ["n"] },
      betterMovesOpen: true,
      alternativeCursor: { best: "d2d4", step: 1 },
      filters: { speed: "rapid", result: "all", search: "test" },
      sessionType: "position-practice",
      practiceSourceLabel: "Synthetic",
    },
  };
}

it("preserves every populated Saved field against the real v1 validator; only pauses running", () => {
  const raw = record(),
    result = validateSavedSourceRecord(raw.id, raw);
  expect(result.game).toEqual({
    ...raw,
    session: { ...raw.session, running: false },
  });
  expect(result.bytes).toBe(new Blob([JSON.stringify(result.game)]).size);
  expect(raw.session.running).toBe(true);
});
it("accepts only documented missing legacy defaults", () => {
  const raw = record();
  delete raw.collections;
  delete raw.downloadOnly;
  delete raw.session.filters;
  delete raw.session.options.cpuMode;
  const result = validateSavedSourceRecord(raw.id, raw);
  expect(result.game.collections).toEqual([]);
  expect(result.game.downloadOnly).toBe(false);
  expect(result.game.session.options.cpuMode).toBe("single");
  expect(result.game.session.filters).toEqual({
    speed: "all",
    result: "all",
    search: "",
  });
});
it.each([
  [
    "ID mismatch",
    (g: SavedGame) => {
      g.id = "wrong";
    },
  ],
  [
    "canonical mismatch",
    (g: SavedGame) => {
      g.session.pgn = "1. d4 d5 *";
    },
  ],
  [
    "clamped ply",
    (g: SavedGame) => {
      g.session.ply = 999;
    },
  ],
  [
    "bad branch",
    (g: SavedGame) => {
      g.session.branch = "invalid";
    },
  ],
  [
    "dropped move",
    (g: SavedGame) => {
      g.session.branchMove = { from: "z9", to: "h8" };
    },
  ],
  [
    "dropped analysis",
    (g: SavedGame) => {
      g.session.evaluations[1000] = g.session.evaluations[0];
    },
  ],
  [
    "invalid timestamp",
    (g: SavedGame) => {
      g.session.updatedAt = NaN;
    },
  ],
  [
    "invalid download flag",
    (g: SavedGame) => {
      Object.assign(g, { downloadOnly: "yes" });
    },
  ],
  [
    "unexpected metadata",
    (g: SavedGame) => {
      Object.assign(g, { unknown: "retained?" });
    },
  ],
  [
    "non JSON",
    (g: SavedGame) => {
      Object.assign(g, { other: new Date() });
    },
  ],
  [
    "unknown view",
    (g: SavedGame) => {
      Object.assign(g.session, { view: "future" });
    },
  ],
] as const)("rejects %s instead of silently losing data", (_name, mutate) => {
  const raw = record();
  const key = raw.id;
  mutate(raw);
  expect(() => validateSavedSourceRecord(key, raw)).toThrow();
});
it("rejects unsafe exact UTF-8 record size without truncating", () => {
  const raw = record();
  const result = validateSavedSourceRecord(raw.id, raw);
  const originalSize = new Blob([JSON.stringify(raw)]).size;
  // running:true -> false adds one byte. Both original and normalized payload must fit.
  expect(result.bytes).toBe(originalSize + 1);
  expect(() =>
    validateSavedSourceRecord(raw.id, raw, result.bytes),
  ).not.toThrow();
  expect(() =>
    validateSavedSourceRecord(raw.id, raw, result.bytes - 1),
  ).toThrow("record byte limit");
  Object.assign(raw, { extra: "x".repeat(4 * 1024 * 1024) });
  expect(() => validateSavedSourceRecord(raw.id, raw)).toThrow(
    "record byte limit",
  );
});
