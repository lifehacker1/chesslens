import { expect, test } from "vitest";
import type { ChessComGame } from "./chesscom";
import { monthActivity } from "./chesscomActivity";

function game(id: string, date?: Date): ChessComGame {
  return {
    url: "https://www.chess.com/game/live/" + id,
    end_time: date ? date.getTime() / 1000 : 0,
    pgn: "1. e4 e5 *",
    rules: "chess",
    time_control: "600",
    time_class: "rapid",
    rated: true,
    white: { username: "calendaruser", rating: 1000, result: "win" },
    black: { username: "other", rating: 1000, result: "resigned" },
  };
}
test("calendar aligns weekdays, leap days, distinct URLs and fixed count bins", () => {
  const records = [
    game("first", new Date(2024, 1, 1)),
    game("first", new Date(2024, 1, 1)),
    game("outside", new Date(2024, 2, 1)),
  ];
  for (const [day, count] of [
    [2, 2],
    [3, 4],
    [4, 5],
    [29, 10],
  ]) {
    for (let i = 0; i < count; i++)
      records.push(game(day + "-" + i, new Date(2024, 1, day, 12)));
  }
  const a = monthActivity("2024-02", records, true);
  expect(a.leading).toBe(4);
  expect(a.cells).toHaveLength(29);
  expect(a.knownGames).toBe(22);
  expect(a.cells.slice(0, 5).map((c) => [c.count, c.intensity])).toEqual([
    [1, 1],
    [2, 2],
    [4, 2],
    [5, 3],
    [0, 0],
  ]);
  expect(a.cells.at(-1)).toMatchObject({
    key: "2024-02-29",
    count: 10,
    intensity: 4,
    complete: true,
  });
  expect(monthActivity("2023-02", [], true).cells).toHaveLength(28);
  expect(() => monthActivity("0024-02", [], true)).toThrow();
  expect(() => monthActivity("2024-13", [], true)).toThrow();
});
test("partial and undated coverage give lower bounds, never false zero", () => {
  const dated = game("a", new Date(2026, 9, 1, 0, 30));
  const partial = monthActivity("2026-10", [dated, game("a")], false);
  expect(partial.undated).toBe(0);
  expect(partial.cells[0]).toMatchObject({ count: 1, complete: false });
  expect(partial.cells[1]).toMatchObject({ count: 0, complete: false });
  const unknown = monthActivity(
    "2026-10",
    [game("a"), dated, game("unknown")],
    true,
  );
  expect(unknown.knownGames).toBe(1);
  expect(unknown.undated).toBe(1);
  expect(unknown.complete).toBe(false);
  expect(monthActivity("2026-10", [], true).complete).toBe(true);
});
