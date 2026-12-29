import { Chess } from "chess.js";
import { expect, it } from "vitest";
import { buildChampionshipPack, championshipPacks } from "./championshipPack";
import {
  canPlayFullChampionshipGame,
  championshipFormats,
  championshipSparringHandoff,
  championshipFullGameHandoff,
  isChampionshipFormatId,
} from "./championshipSparring";
import { playTimeControls } from "./playClock";
import { newPlaySession, playPgn, validatePlay } from "./playStorage";

it("uses the exact blitz, rapid and classical tuples including increment", () => {
  expect(championshipFormats.every((f) => isChampionshipFormatId(f.id))).toBe(
    true,
  );
  for (const invalid of ["daily", "sixty", null, 3, {}])
    expect(isChampionshipFormatId(invalid)).toBe(false);
  expect(
    championshipFormats.map(({ id }) => {
      const p = playTimeControls.find((p) => p.id === id)!;
      return [id, p.initialMs, p.incrementMs];
    }),
  ).toEqual([
    ["three-two", 180000, 2000],
    ["fifteen-ten", 900000, 10000],
    ["thirty", 1800000, 0],
    ["sixty-thirty", 3600000, 30000],
  ]);
});

it.each(championshipPacks.map((p) => p.id))(
  "each format preserves every original checkpoint in %s",
  (id) => {
    const pack = buildChampionshipPack(id);
    // Replay each PGN prefix once, rather than repeatedly calculating the same
    // chess position for each of four clock choices.
    const chess = new Chess(pack.game.fens[0]);
    const priorMoves: string[] = [];
    let cursor = 0;
    for (const point of pack.checkpoints) {
      while (cursor < point.ply) {
        const m = pack.game.moves[cursor++];
        const uci = m.from + m.to + (m.promotion ?? "");
        priorMoves.push(uci);
        chess.move(uci);
      }
      expect(chess.fen()).toBe(point.fen);
      for (const format of championshipFormats) {
        expect(championshipSparringHandoff(pack, point, format.id)).toEqual({
          fen: point.fen,
          sessionType: "position-practice",
          preferredSide: point.recorded.color,
          initialTimeControl: format.id,
          priorFen: pack.game.fens[0],
          priorMoves,
          practiceSource: {
            kind: "championship",
            packId: pack.id,
            checkpointId: point.id,
            label: point.title,
          },
        });
      }
    }
  },
);

it.each(championshipFormats)(
  "keeps saved session validation and PGN for $label",
  (format) => {
    const pack = buildChampionshipPack();
    const point = pack.checkpoints[0];
    const handoff = championshipSparringHandoff(pack, point, format.id);
    const preset = playTimeControls.find((p) => p.id === format.id)!;
    const session = newPlaySession(
      handoff.fen,
      handoff.preferredSide!,
      undefined,
      preset.initialMs,
      preset.incrementMs,
      "master",
      {
        sessionType: "position-practice",
        practiceSource: handoff.practiceSource,
        priorFen: handoff.priorFen,
        priorMoves: handoff.priorMoves,
      },
    );
    expect(validatePlay(session).practiceSource).toEqual(
      handoff.practiceSource,
    );
    const base = preset.initialMs / 1000;
    const tag = preset.incrementMs
      ? `${base}+${preset.incrementMs / 1000}`
      : String(base);
    expect(playPgn(session)).toContain(`[TimeControl "${tag}"]`);
  },
);

it.each(championshipPacks.map((p) => p.id))(
  "full-game practice starts at move one and preserves every return checkpoint in %s",
  (id) => {
    const pack = buildChampionshipPack(id);
    expect(pack.game.fens[0]).toBe(new Chess().fen());
    for (const point of pack.checkpoints) {
      for (const format of championshipFormats) {
        const handoff = championshipFullGameHandoff(pack, point, format.id);
        expect(handoff).toEqual({
          fen: pack.game.fens[0],
          sessionType: "position-practice",
          preferredSide: point.recorded.color,
          initialTimeControl: format.id,
          practiceSource: {
            kind: "championship",
            label: `Full-game practice · ${pack.title}`,
            packId: pack.id,
            checkpointId: point.id,
          },
        });
        const preset = playTimeControls.find((p) => p.id === format.id)!;
        const session = newPlaySession(
          handoff.fen,
          handoff.preferredSide!,
          undefined,
          preset.initialMs,
          preset.incrementMs,
          "master",
          {
            sessionType: handoff.sessionType,
            practiceSource: handoff.practiceSource,
          },
        );
        const saved = validatePlay(JSON.parse(JSON.stringify(session)));
        expect(saved.startingFen).toBe(pack.game.fens[0]);
        expect(saved.moves).toEqual([]);
        expect(saved.priorMoves ?? []).toEqual([]);
        expect(saved.practiceSource).toEqual(handoff.practiceSource);
        expect(saved.clock).toMatchObject({ initialMs: preset.initialMs });
      }
    }
  },
);

it("does not label a midgame excerpt as full-game practice", () => {
  const pack = buildChampionshipPack();
  const excerpt = {
    ...pack,
    game: { ...pack.game, fens: pack.game.fens.slice(1) },
  };
  expect(canPlayFullChampionshipGame(excerpt)).toBe(false);
  expect(() =>
    championshipFullGameHandoff(excerpt, pack.checkpoints[0], "fifteen-ten"),
  ).toThrow("does not start at move one");
});
