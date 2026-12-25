import type { ChessComGame } from "./chesscom";
import { gameLocalDay } from "./chesscomDateIndex";

export type ActivityCell = {
  key: string;
  day: number;
  count: number;
  complete: boolean;
  intensity: 0 | 1 | 2 | 3 | 4;
};

// Same local finish date and URL identity as the loaded archive list. A
// missing finish date cannot be assigned to any calendar cell.
export function monthActivity(
  month: string,
  games: Pick<ChessComGame, "url" | "end_time">[],
  archiveComplete: boolean,
) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    throw Error("Invalid calendar month.");
  const [year, m] = month.split("-").map(Number);
  if (year < 1900 || year > 9998) throw Error("Invalid calendar year.");
  const first = new Date(year, m - 1, 1);
  const days = new Date(year, m, 0).getDate();
  const identities = new Map<string, string | null>();
  for (const game of games) {
    const id = game.url?.trim();
    if (!id) continue;
    const key = gameLocalDay(game);
    if (key && !key.startsWith(month + "-")) continue;
    if (!identities.has(id) || (!identities.get(id) && key))
      identities.set(id, key);
  }
  const counts = new Map<string, number>();
  let undated = 0;
  for (const key of identities.values()) {
    if (!key) undated++;
    else counts.set(key, (counts.get(key) || 0) + 1);
  }
  const complete = archiveComplete && undated === 0;
  const cells: ActivityCell[] = Array.from({ length: days }, (_, i) => {
    const day = i + 1,
      key = month + "-" + String(day).padStart(2, "0"),
      count = counts.get(key) || 0;
    return {
      key,
      day,
      count,
      complete,
      intensity:
        count === 0 ? 0 : count === 1 ? 1 : count < 5 ? 2 : count < 10 ? 3 : 4,
    };
  });
  return {
    leading: first.getDay(),
    cells,
    undated,
    knownGames: identities.size - undated,
    // Source coverage and date placement are independent.
    archiveComplete,
    complete,
  };
}
