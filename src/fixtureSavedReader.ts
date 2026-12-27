/** No production entry imports this file. The explicit, prepared synthetic
 * fixture supplies an already-open DB. No opening/upgrade/rebuild here. */
import {
  readStagedJoinedDisplayPage,
  readJoinedIndexPrototypePage,
  summarizeJoinedIndexPrototypeQuery,
  readJoinedIndexPrototypeGame,
  prepareJoinedIndexPrototypePgn,
  repairIndexPrototype,
} from "./libraryIndexPrototype";
import type { StagedSavedPage, StagedSavedReader } from "./stagedSavedReader";
type JoinedDisplayRow = Extract<
  Awaited<ReturnType<typeof readJoinedIndexPrototypePage>>,
  { available: true }
>["rows"][number];
function displayRows(rows: JoinedDisplayRow[], currentHash: string) {
  return rows.map((r) => ({
    id: r.identity,
    title: r.title,
    players: r.players,
    white: r.display.white,
    black: r.display.black,
    status: r.status,
    result: r.result,
    dateLabel: r.display.dateLocal
      ? new Date(r.date).toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        })
      : (r.display.dateText ?? undefined),
    control: r.control,
    analysed: r.analysisCount >= r.positionCount,
    current: r.savedKeyHash === currentHash,
    saved: !!r.savedKeyHash,
    playId: r.playId,
    hasMoves: r.hasMoves,
  }));
}
async function compactHash(pgn: string) {
  return [
    ...new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pgn)),
    ),
  ]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
export function createFixtureSavedReader(db: IDBDatabase): StagedSavedReader {
  let cached:
    | {
        identity: string;
        summary: Extract<
          Awaited<ReturnType<typeof summarizeJoinedIndexPrototypeQuery>>,
          { available: true }
        >;
      }
    | undefined;
  // Serialize only the bounded compatible repair if two staged requests
  // overlap. Never start a backfill or upgrade from a reader.
  let repairing: ReturnType<typeof repairIndexPrototype> | undefined;
  const refreshDerived = () => {
    if (!repairing)
      repairing = repairIndexPrototype(db).finally(() => {
        repairing = undefined;
      });
    return repairing;
  };
  return {
    async read(query, requested, currentId, signal, publishFirst) {
      signal.throwIfAborted();
      const q = { ...query },
        identity = JSON.stringify(q);
      if (!["PGN import", "ChessLens", "Chess.com"].includes(q.source))
        return null;
      const currentHash = await compactHash(currentId);
      // Reuse the same compact key list for paging; one retry may repair a
      // proven compatible point mutation or discard stale Play context.
      for (let attempt = 0; attempt < 2; attempt++) {
        signal.throwIfAborted();
        let summary =
          cached?.identity === identity ? cached.summary : undefined;
        let failed = false;
        let first: StagedSavedPage | undefined;
        // Only the dense unfiltered cold first page gets this fast path.
        // Sparse queries may need to traverse the entire source anyway.
        if (
          (q.source === "PGN import" || q.source === "Chess.com") &&
          !summary &&
          attempt === 0 &&
          requested === 0 &&
          publishFirst &&
          !q.search?.trim() &&
          !q.status &&
          !q.type &&
          !q.result &&
          !q.control &&
          q.dateFrom === undefined &&
          (!q.review || q.review === "all") &&
          (!q.collection || q.collection === "all")
        ) {
          const initial = await readJoinedIndexPrototypePage(
            db,
            q,
            Date.now(),
            null,
            signal,
            currentHash,
          );
          if (!initial.available) {
            if (initial.reason !== "incomplete-or-stale") return null;
            failed = true;
          } else {
            const currentIndex = initial.rows.findIndex(
              (r) => r.identity === currentHash,
            );
            // Don't show a page that would mislocate a saved current review.
            if (!initial.currentMatches || currentIndex >= 0) {
              first = {
                snapshot: initial.snapshot,
                query: q,
                rows: displayRows(initial.rows, currentHash),
                currentSaved: initial.currentSaved,
                currentIndex,
                page: 0,
              };
              signal.throwIfAborted();
              await publishFirst(first);
              signal.throwIfAborted();
            }
          }
        }
        if (!summary && !failed) {
          const result = await summarizeJoinedIndexPrototypeQuery(
            db,
            q,
            first?.snapshot.now ?? Date.now(),
            signal,
            true,
            first?.snapshot ?? null,
          );
          if (!result.available || !result.keys) {
            // A stale provisional page cannot remain while repairing the index.
            // The caller discards it and falls back to complete legacy data.
            if (first) return null;
            if (!result.available && result.reason !== "incomplete-or-stale")
              return null;
            failed = true;
          } else {
            signal.throwIfAborted();
            summary = result;
            if (first) {
              const keys = result.keys;
              if (
                first.rows.length !== Math.min(30, keys.length) ||
                first.rows.some((r, i) => r.id !== keys[i])
              )
                return null;
              cached = { identity, summary };
              return {
                ...first,
                keys,
                total: summary.total,
                reviewed: summary.reviewed,
                controls: summary.controls,
                collectionTotals: summary.collectionTotals,
                currentIndex: keys.indexOf(currentHash),
              };
            }
            cached = { identity, summary };
          }
        }
        if (!failed && summary?.keys) {
          const keys = summary.keys;
          const page = Math.min(
            Math.max(0, requested),
            Math.max(0, Math.ceil(keys.length / 30) - 1),
          );
          const result = await readStagedJoinedDisplayPage(
            db,
            q,
            summary.snapshot,
            keys.slice(page * 30, page * 30 + 30),
            currentHash,
            signal,
          );
          if (result.available) {
            signal.throwIfAborted();
            return {
              snapshot: result.snapshot,
              query: q,
              keys,
              total: summary.total,
              reviewed: summary.reviewed,
              controls: summary.controls,
              collectionTotals: summary.collectionTotals,
              currentSaved: result.currentSaved,
              currentIndex: keys.findIndex((key) =>
                result.currentIdentities.includes(key),
              ),
              page,
              rows: displayRows(result.rows, currentHash),
            };
          }
          if (result.reason !== "incomplete-or-stale") return null;
        }
        signal.throwIfAborted();
        if (cached?.summary === summary) cached = undefined;
        if (attempt !== 0) return null;
        const repair = await refreshDerived();
        signal.throwIfAborted();
        if (!repair.applied && repair.reason !== "already-current") return null;
      }
      return null;
    },
    async open(view, id, signal) {
      if (!(view.keys?.includes(id) ?? view.rows.some((r) => r.id === id)))
        return null;
      const r = await readJoinedIndexPrototypeGame(
        db,
        view.snapshot,
        view.query.source,
        id,
        signal,
      );
      return r.available && (r.saved || r.play)
        ? { saved: r.saved, play: r.play }
        : null;
    },
    async export(view, selected, signal) {
      if (!view.keys) return null;
      const request =
        selected === null
          ? {
              mode: "filtered" as const,
              query: view.query,
              snapshot: view.snapshot,
            }
          : {
              mode: "selected" as const,
              source: view.query.source,
              keys: [...selected],
              snapshot: view.snapshot,
            };
      const r = await prepareJoinedIndexPrototypePgn(db, request, signal);
      return r.available ? r.blob : null;
    },
  };
}
