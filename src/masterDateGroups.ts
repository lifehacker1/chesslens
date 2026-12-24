/** PGN dates are civil dates, never timestamps in the viewer's timezone. */
type DatedGame = { id: string; date: string };
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const ALL_MASTER_DATES = "all";

function dateKey(date: string): string {
  // Current catalogue schema admits only verified exact dates. Keep a distinct
  // undated bucket (and preserve known year/month precision) for future schemas.
  const match =
    /^(\d{4})(?:-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?)?$/.exec(date);
  return match ? [match[1], match[2]].filter(Boolean).join("-") : "undated";
}

export function masterDateLabel(key: string): string {
  if (key === "undated") return "Undated";
  if (key.length === 4) return key + " · month unknown";
  return MONTHS[Number(key.slice(5)) - 1] + " " + key.slice(0, 4);
}

function newestKeyFirst(a: string, b: string): number {
  if (a === b) return 0;
  if (a === "undated") return 1;
  if (b === "undated") return -1;
  return b.localeCompare(a);
}

export function masterDateOptions(games: readonly DatedGame[]) {
  const keys = [...new Set(games.map((game) => dateKey(game.date)))].sort(
    newestKeyFirst,
  );
  const years = [
    ...new Set(
      keys.filter((key) => key !== "undated").map((key) => key.slice(0, 4)),
    ),
  ];
  return {
    years,
    months: keys.filter((key) => key !== "undated" && key.length === 7),
    undated: keys.includes("undated"),
  };
}

export function filterMasterDates<T extends DatedGame>(
  games: readonly T[],
  filter: string,
): T[] {
  return games
    .filter((game) => {
      if (filter === ALL_MASTER_DATES) return true;
      const key = dateKey(game.date);
      return (
        key === filter || (filter.length === 4 && key.startsWith(filter + "-"))
      );
    })
    .sort(
      (a, b) =>
        newestKeyFirst(dateKey(a.date), dateKey(b.date)) ||
        (dateKey(a.date) === "undated" ? 0 : b.date.localeCompare(a.date)) ||
        a.id.localeCompare(b.id),
    );
}

/** Group an already filtered, sorted page. Repeating a heading at each page
 * boundary means a page never starts with an unlabelled partial month. */
export function groupMasterDatePage<T extends DatedGame>(games: readonly T[]) {
  const groups: { key: string; label: string; games: T[] }[] = [];
  for (const game of games) {
    const key = dateKey(game.date);
    const previous = groups.at(-1);
    if (previous?.key === key) previous.games.push(game);
    else groups.push({ key, label: masterDateLabel(key), games: [game] });
  }
  return groups;
}

/** Download scopes use a whole year or month, never an inferred date. */
export function masterDateScopeLabel(scope?: string): string {
  return !scope
    ? "All dates"
    : scope.length === 4
      ? scope
      : masterDateLabel(scope);
}
