/** No production entry imports this file. The explicit, prepared synthetic
 * fixture supplies an already-open DB. No opening/upgrade/rebuild here. */
import {
  readStagedPgnDisplayPage,
  summarizeJoinedIndexPrototypeQuery,
  readJoinedIndexPrototypeGame,
  prepareJoinedIndexPrototypePgn,
  repairIndexPrototype,
} from "./libraryIndexPrototype";
import type { StagedSavedReader } from "./stagedSavedReader";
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
    async read(query, requested, currentId, signal) {
      signal.throwIfAborted();
      const q = { ...query },
        identity = JSON.stringify(q);
      if (q.source !== "PGN import") return null;
      const currentHash = await compactHash(currentId);
      // Reuse the same compact key list for paging; one retry may repair a
      // proven compatible point mutation or discard stale Play context.
      for (let attempt = 0; attempt < 2; attempt++) {
        signal.throwIfAborted();
        let summary =
          cached?.identity === identity ? cached.summary : undefined;
        let failed = false;
        if (!summary) {
          const result = await summarizeJoinedIndexPrototypeQuery(
            db,
            q,
            Date.now(),
            signal,
            true,
          );
          if (!result.available || !result.keys) {
            if (!result.available && result.reason !== "incomplete-or-stale")
              return null;
            failed = true;
          } else {
            signal.throwIfAborted();
            summary = result;
            cached = { identity, summary };
          }
        }
        if (!failed && summary?.keys) {
          const keys = summary.keys;
          const page = Math.min(
            Math.max(0, requested),
            Math.max(0, Math.ceil(keys.length / 30) - 1),
          );
          const result = await readStagedPgnDisplayPage(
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
              currentSaved: result.currentSaved,
              currentIndex: keys.indexOf(currentHash),
              page,
              rows: result.rows.map((r) => ({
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
                current: r.identity === currentHash,
              })),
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
      if (!view.keys.includes(id)) return null;
      const r = await readJoinedIndexPrototypeGame(
        db,
        view.snapshot,
        "PGN import",
        id,
        signal,
      );
      return r.available && !r.play ? (r.saved ?? null) : null;
    },
    async export(view, selected, signal) {
      const request =
        selected === null
          ? {
              mode: "filtered" as const,
              query: view.query,
              snapshot: view.snapshot,
            }
          : {
              mode: "selected" as const,
              source: "PGN import" as const,
              keys: [...selected],
              snapshot: view.snapshot,
            };
      const r = await prepareJoinedIndexPrototypePgn(db, request, signal);
      return r.available ? r.blob : null;
    },
  };
}
