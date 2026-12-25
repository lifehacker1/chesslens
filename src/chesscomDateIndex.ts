import {
  fetchMonthGames,
  fetchPlayerArchives,
  type ChessComGame,
} from "./chesscom";

export interface ArchiveMonth {
  key: string;
  url: string;
}
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const playerPattern = /^[a-z0-9_-]{1,100}$/;
const keyFromDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
function parseMonth(key: string) {
  if (!monthPattern.test(key)) throw Error("Invalid calendar month.");
  const [year, month] = key.split("-").map(Number);
  if (year < 1900 || year > 9998) throw Error("Invalid calendar year.");
  return { year, month };
}
export function gameLocalDay(game: Pick<ChessComGame, "end_time">) {
  if (!Number.isFinite(game.end_time) || game.end_time <= 0) return null;
  const d = new Date(game.end_time * 1000);
  if (!Number.isFinite(d.getTime())) return null;
  return `${keyFromDate(d)}-${String(d.getDate()).padStart(2, "0")}`;
}
export function gameDateGroup(game: ChessComGame, byMonth: boolean) {
  const day = gameLocalDay(game);
  return day ? (byMonth ? day.slice(0, 7) : day) : "unknown";
}
export function dateGroupLabel(key: string, byMonth: boolean) {
  if (key === "unknown") return "Date unknown";
  const [year, month, day = 1] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(
    undefined,
    byMonth ? { year: "numeric", month: "long" } : undefined,
  );
}
export function validateArchiveMonths(username: string, archives: string[]) {
  const clean = username.trim().toLowerCase();
  if (!playerPattern.test(clean))
    throw Error("Enter a valid Chess.com username.");
  const months = new Map<string, ArchiveMonth>();
  for (const address of archives) {
    const url = new URL(address);
    const match = url.pathname.match(
      /^\/pub\/player\/([a-z0-9_-]{1,100})\/games\/(\d{4})\/(0[1-9]|1[0-2])$/,
    );
    if (
      url.origin !== "https://api.chess.com" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !match ||
      match[1] !== clean
    )
      throw Error("Invalid archive address.");
    const key = match[2] + "-" + match[3];
    parseMonth(key);
    months.set(key, { key, url: url.href });
  }
  return [...months.values()].sort((a, b) => b.key.localeCompare(a.key));
}
export function localArchiveOptions(months: ArchiveMonth[], now = new Date()) {
  const keys = new Set<string>();
  for (const m of months) {
    const { year, month } = parseMonth(m.key);
    keys.add(m.key);
    keys.add(keyFromDate(new Date(Date.UTC(year, month - 1, 1))));
    keys.add(keyFromDate(new Date(Date.UTC(year, month, 1) - 1)));
  }
  return [...keys]
    .filter((key) => key >= "1900-01" && key <= keyFromDate(now))
    .sort()
    .reverse();
}
export function relevantArchiveMonths(month: string, archives: ArchiveMonth[]) {
  const { year, month: m } = parseMonth(month);
  // Intersect local month [start,end) with UTC archive months. Include the
  // requested source month as a bounded fallback (undated records).
  const from = new Date(year, m - 1, 1),
    to = new Date(new Date(year, m, 1).getTime() - 1);
  const utc = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const keys = new Set([month, utc(from), utc(to)]);
  return archives
    .filter((a) => keys.has(a.key))
    .sort((a, b) =>
      a.key === month ? -1 : b.key === month ? 1 : b.key.localeCompare(a.key),
    );
}
export interface MonthCoverage {
  month: string;
  games: ChessComGame[];
  loaded: string[];
  failed: string[];
  invalid: number;
}
export async function loadArchiveIndex(username: string, signal?: AbortSignal) {
  const clean = username.trim().toLowerCase();
  if (!playerPattern.test(clean))
    throw Error("Enter a valid Chess.com username.");
  return validateArchiveMonths(
    clean,
    await fetchPlayerArchives(clean, true, signal),
  );
}
export async function loadLocalMonth(
  month: string,
  archives: ArchiveMonth[],
  signal?: AbortSignal,
  fetcher = fetchMonthGames,
): Promise<MonthCoverage> {
  const sources = relevantArchiveMonths(month, archives);
  const games = new Map<string, ChessComGame>(),
    loaded: string[] = [],
    failed: string[] = [];
  let invalid = 0;
  for (const source of sources) {
    signal?.throwIfAborted();
    try {
      const records = await fetcher(source.url, true, signal);
      signal?.throwIfAborted();
      if (!Array.isArray(records)) throw Error("Invalid archive data.");
      for (const g of records) {
        if (
          !g ||
          typeof g.url !== "string" ||
          !g.url.trim() ||
          typeof g.pgn !== "string" ||
          !g.pgn.trim()
        ) {
          invalid++;
          continue;
        }
        const day = gameLocalDay(g);
        if (day ? day.slice(0, 7) !== month : source.key !== month) continue;
        const identity = g.url.trim();
        const previous = games.get(identity);
        if (!previous || (!gameLocalDay(previous) && day))
          games.set(identity, g);
      }
      loaded.push(source.key);
    } catch (e) {
      signal?.throwIfAborted();
      failed.push(source.key);
    }
  }
  signal?.throwIfAborted();
  return {
    month,
    games: [...games.values()].sort((a, b) => {
      const ad = gameLocalDay(a),
        bd = gameLocalDay(b);
      if (ad && bd)
        return b.end_time - a.end_time || a.url.localeCompare(b.url);
      if (ad) return -1;
      if (bd) return 1;
      return a.url.localeCompare(b.url);
    }),
    loaded,
    failed,
    invalid,
  };
}
