import { type RecordedGame } from "./masterPack";
import { type openPartitionedMasters } from "./masterPartitionReader";

export function masterSearchText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/,/g, "")
    .toLowerCase();
}
type Session = Awaited<ReturnType<typeof openPartitionedMasters>>;
export interface MasterSearchCoverage {
  scanned: number;
  total: number;
  matched: number;
}
// Explicit, cancellable scan of only the selected date scope. No PGNs
// requested. Results are complete only when every selected page is verified.
export async function searchPartitionGames(
  release: Session,
  query: string,
  result: "all" | "1-0" | "0-1" | "1/2-1/2",
  signal: AbortSignal,
  dateScope?: string,
  progress?: (coverage: MasterSearchCoverage) => void,
) {
  if (
    dateScope !== undefined &&
    !/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/.test(dateScope)
  )
    throw Error("Invalid catalogue search date scope");
  const normalized = masterSearchText(query.trim());
  const months = release.directory.months.filter(
    (month) =>
      !dateScope ||
      month.month === dateScope ||
      month.month.startsWith(dateScope + "-"),
  );
  const total = months.reduce((sum, month) => sum + month.gameCount, 0);
  const games: RecordedGame[] = [],
    seen = new Set<string>();
  let scanned = 0;
  progress?.({ scanned, total, matched: 0 });
  for (const month of months) {
    for (const page of month.pages) {
      signal.throwIfAborted();
      const rows = await release.loadPage(page.id, signal);
      for (const row of rows) {
        if (seen.has(row.id)) throw Error("Duplicate catalogue game");
        seen.add(row.id);
        if (
          (result === "all" || row.result === result) &&
          masterSearchText(
            `${row.white} ${row.black} ${row.eventName} ${row.date} ${row.eco ?? ""} ${row.opening ?? ""}`,
          ).includes(normalized)
        )
          games.push(row);
      }
      scanned += rows.length;
      progress?.({ scanned, total, matched: games.length });
    }
  }
  signal.throwIfAborted();
  if (scanned !== total) throw Error("Incomplete catalogue search");
  return { games, coverage: { scanned, total, matched: games.length } };
}
