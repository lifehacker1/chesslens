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
