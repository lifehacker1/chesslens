import { describe, expect, test } from "vitest";
import type { ChessComGame } from "./chesscom";
import {
  dateGroupLabel,
  gameDateGroup,
  gameLocalDay,
  loadLocalMonth,
  localArchiveOptions,
  relevantArchiveMonths,
  validateArchiveMonths,
} from "./chesscomDateIndex";
const base = "https://api.chess.com/pub/player/dateuser/games/";
const archive = validateArchiveMonths("DateUser", [
  base + "2026/09",
  base + "2026/10",
  base + "2026/11",
  base + "2026/10",
]);
const game = (id: string, end_time: number): ChessComGame => ({
  url: "https://www.chess.com/game/live/" + id,
  pgn: "1. e4 e5 *",
  end_time,
  time_class: "rapid",
  time_control: "600",
  rated: true,
  rules: "chess",
  white: { username: "dateuser", rating: 1000, result: "win" },
  black: { username: "opponent", rating: 1000, result: "resigned" },
});
describe("local dated archives", () => {
  test("validates exact public index URLs and deduplicates source months", () => {
    expect(archive.map((x) => x.key)).toEqual([
      "2026-11",
      "2026-10",
      "2026-09",
    ]);
    for (const invalid of [
      "https://other.example/games/2026/10",
      base + "2026/13",
      base + "2026/10?user=other",
      base + "2026/10#hash",
      "https://api.chess.com/pub/player/another/games/2026/10",
      "https://test@api.chess.com/pub/player/dateuser/games/2026/10",
    ])
      expect(() => validateArchiveMonths("dateuser", [invalid])).toThrow();
    expect(() => validateArchiveMonths("bad name", [])).toThrow();
    expect(localArchiveOptions(archive)).toContain("2026-10");
    expect(localArchiveOptions(archive, new Date(2026, 10, 15))[0]).toBe(
      "2026-11",
    );
    expect(localArchiveOptions(archive, new Date(2026, 10, 15))).not.toContain(
      "2026-12",
    );
    expect(relevantArchiveMonths("2026-10", archive)[0].key).toBe("2026-10");
  });
  test("local date grouping uses finish date; invalid date never becomes 1970", () => {
    const local = new Date(2026, 9, 1, 0, 30).getTime() / 1000;
    expect(gameLocalDay(game("local", local))).toBe("2026-10-01");
    expect(gameDateGroup(game("local", local), true)).toBe("2026-10");
    for (const invalid of [0, -1, NaN, Infinity, Number.MAX_VALUE]) {
      expect(gameLocalDay(game("unknown", invalid))).toBeNull();
      expect(gameDateGroup(game("unknown", invalid), true)).toBe("unknown");
    }
    expect(dateGroupLabel("unknown", true)).toBe("Date unknown");
  });
  test("serial load is bounded, deduplicated, filters local month and preserves missing dates only in selected source month", async () => {
    const current = new Date(2026, 9, 2, 10).getTime() / 1000;
    const other = new Date(2026, 10, 1, 0, 5).getTime() / 1000;
    const calls: string[] = [];
    let concurrent = 0;
    let peak = 0;
    const selected = game("count", current);
    const result = await loadLocalMonth(
      "2026-10",
      archive,
      undefined,
      async (url) => {
        calls.push(url);
        concurrent++;
        peak = Math.max(peak, concurrent);
        await Promise.resolve();
        concurrent--;
        if (url.endsWith("2026/10"))
          return [selected, game("unknown", 0), game("other", other), selected];
        return [selected, game("adjacent-unknown", 0)];
      },
    );
    expect(peak).toBe(1);
    expect(calls.length).toBeLessThanOrEqual(3);
    expect(result.games.map((g) => g.url.split("/").at(-1))).toEqual([
      "count",
      "unknown",
    ]);
    expect(result.failed).toEqual([]);
    expect(result.loaded.length).toBe(calls.length);
  });
  test("failure is explicit partial coverage and an aborted response cannot return an empty complete month", async () => {
    const p = await loadLocalMonth("2026-10", archive, undefined, async () => {
      throw Error("unavailable");
    });
    expect(p.failed.length).toBeGreaterThan(0);
    expect(p.loaded).toEqual([]);
    expect(p.games).toEqual([]);
    const c = new AbortController();
    await expect(
      loadLocalMonth("2026-10", archive, c.signal, async () => {
        c.abort();
        return [];
      }),
    ).rejects.toThrow();
  });
});
