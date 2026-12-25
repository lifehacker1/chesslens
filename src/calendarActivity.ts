import { monthActivity } from "./chesscomActivity";
import {
  gameLocalDay,
  relevantArchiveMonths,
  type ArchiveMonth,
} from "./chesscomDateIndex";
import type { ActivityRecord, ActivitySource } from "./calendarActivityStore";

export function activityForMonth(
  month: string,
  index: ArchiveMonth[],
  sources: Record<string, ActivitySource>,
  saved: readonly ActivityRecord[] = [],
) {
  const relevant = relevantArchiveMonths(month, index);
  let complete = relevant.length > 0;
  const records: ActivityRecord[] = [];
  for (const entry of relevant) {
    const source = sources[entry.url];
    if (!source) {
      complete = false;
      continue;
    }
    if (source.invalid) complete = false;
    for (const record of source.records) {
      const day = gameLocalDay(record);
      if (day ? day.startsWith(month + "-") : entry.key === month)
        records.push(record);
    }
  }
  if (!complete)
    records.push(
      ...saved.filter((g) => gameLocalDay(g)?.startsWith(month + "-")),
    );
  return monthActivity(month, records, complete);
}
export function missingActivitySources(
  keys: string[],
  index: ArchiveMonth[],
  sources: Record<string, ActivitySource>,
  force = false,
) {
  const unique = new Map<string, ArchiveMonth>();
  for (const key of keys)
    for (const entry of relevantArchiveMonths(key, index)) {
      if (force || !sources[entry.url] || sources[entry.url].invalid)
        unique.set(entry.url, entry);
    }
  return [...unique.values()].sort((a, b) => b.key.localeCompare(a.key));
}

// Only a missing or invalid source should keep Load year available. A fully
// fetched archive may still contain a game with no usable finish date.
export function activityYearTotals(
  keys: string[],
  summaries: Record<string, ReturnType<typeof monthActivity>>,
) {
  return keys.reduce(
    (totals, key) => {
      const summary = summaries[key];
      return {
        fetched: totals.fetched + (summary?.archiveComplete ? 1 : 0),
        dated: totals.dated + (summary?.knownGames ?? 0),
        unplaced: totals.unplaced + (summary?.undated ?? 0),
      };
    },
    { fetched: 0, dated: 0, unplaced: 0 },
  );
}
