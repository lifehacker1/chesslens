import { describe, it, expect } from "vitest";
import {
  newPlaySession,
  advancePlay,
  resignPlay,
  playPgn,
  validatePlay,
} from "./playStorage";
import { newSession } from "./archiveLibrary";
import { canonicalPgn } from "./reviewStorage";
import { libraryRows, playDetails } from "./gameLibrary";
import { parseGame } from "./game";
function archived(s: ReturnType<typeof newPlaySession>) {
  const pgn = playPgn(s);
  return {
    id: canonicalPgn(pgn),
    name: "My review",
    session: {
      ...newSession(pgn, s.options),
      sessionType: s.sessionType,
      source: "pgn" as const,
    },
  };
}
describe("combined game library", () => {
  it("keeps a stable play ID through updates and joins only the matching review", () => {
    const first = newPlaySession(),
      other = newPlaySession();
    const moved = advancePlay(first, "e2e4");
    const done = resignPlay(moved);
    const review = archived(done);
    const rows = libraryRows([archived(moved), review], [done, other]);
    expect(rows).toHaveLength(2);
    expect(rows[0].id).toBe(libraryRows([], [first])[0].id);
    expect(rows[0]).toMatchObject({
      source: "ChessLens",
      status: "Completed",
      result: "0-1",
      control: "Untimed",
      saved: review,
    });
    expect(rows[1]).toMatchObject({ status: "In progress", saved: undefined });
    expect(playDetails(done).Termination).toBe("Resignation");
  });
  it("matches an untagged legacy archive while preserving its name and review state", () => {
    const old = newPlaySession();
    delete old.taggedPgn;
    delete old.sessionType;
    const play = validatePlay(resignPlay(advancePlay(old, "d2d4")));
    const saved = archived(play);
    saved.session.ply = 1;
    expect(libraryRows([saved], [play])).toMatchObject([
      {
        title: "My review",
        type: "Standard",
        saved: { session: { ply: 1 } },
        play: { moves: ["d2d4"] },
      },
    ]);
  });
  it("opens a finished zero-move game at its starting position", () => {
    const done = resignPlay(newPlaySession());
    expect(parseGame(playPgn(done)).fens).toEqual([done.startingFen]);
    expect(() => parseGame("*")).toThrow();
  });
});
