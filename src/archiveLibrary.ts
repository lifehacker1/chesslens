import { jobCheckpoint, jobProgress } from "./jobs";
import { withBackgroundJob } from "./backgroundJobs";
import { parseGame } from "./game";
import { analyse, type AnalysisOptions } from "./engine";
import {
  cacheGameAnalysis,
  canonicalPgn,
  getSavedGame,
  listCollectionGameIds,
  listArchiveUrlLocators,
  listSavedGames,
  loadGameAnalysis,
  removeGameCollection,
  sameOptions,
  saveArchiveDownload,
  saveCollectionAnalysis,
  type ReviewSession,
} from "./reviewStorage";
import type { ChessComGame } from "./chesscom";
import {
  makeActivitySource,
  storeCalendarIndex,
  storeCalendarSource,
} from "./calendarActivityStore";
export interface Collection {
  version: 1;
  id: string;
  username: string;
  archives: string[];
  finished: string[];
  state: "paused" | "downloading" | "complete" | "error";
  analysis: "paused" | "running" | "complete" | "error";
  updatedAt: number;
  error: string;
  skipped: number;
  analysisOptions?: AnalysisOptions;
}
async function db() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("chesslens-downloads", 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore("collections", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function collections(): Promise<Collection[]> {
  const d = await db();
  try {
    return await new Promise((resolve, reject) => {
      const r = d
        .transaction("collections")
        .objectStore("collections")
        .getAll();
      r.onsuccess = () =>
        resolve(
          r.result.filter(
            (c) =>
              c.version === 1 &&
              typeof c.id === "string" &&
              Array.isArray(c.finished) &&
              Array.isArray(c.archives),
          ),
        );
      r.onerror = () => reject(r.error);
    });
  } finally {
    d.close();
  }
}
export async function storeCollection(c: Collection) {
  const d = await db();
  try {
    await new Promise<void>((resolve, reject) => {
      const t = d.transaction("collections", "readwrite");
      t.objectStore("collections").put(c);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  } finally {
    d.close();
  }
}
export function newSession(
  pgn: string,
  options: AnalysisOptions,
): ReviewSession {
  parseGame(pgn);
  return {
    version: 1,
    pgn,
    ply: 0,
    flipped: false,
    view: "review",
    source: "chesscom",
    options,
    evaluations: {},
    running: false,
    updatedAt: Date.now(),
    branch: null,
    branchMove: null,
    branchCaptures: null,
    betterMovesOpen: false,
  };
}
export function archiveUrl(url: string, username: string) {
  const u = new URL(url);
  if (
    u.origin !== "https://api.chess.com" ||
    !u.pathname.startsWith(
      "/pub/player/" + encodeURIComponent(username.toLowerCase()) + "/games/",
    ) ||
    !/^\d{4}\/\d{2}$/.test(u.pathname.split("/games/")[1] || "")
  )
    throw new Error("Invalid archive address.");
  return u.href;
}
async function json(url: string, signal: AbortSignal) {
  const r = await fetch(url, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (r.status === 429)
    throw new Error(
      "Chess.com rate limit reached. Progress is saved; retry later" +
        (r.headers.get("Retry-After")
          ? " (Retry-After: " + r.headers.get("Retry-After") + ")"
          : "") +
        ".",
    );
  if (!r.ok)
    throw new Error(
      "Chess.com request failed (" + r.status + "). Progress is saved.",
    );
  return r.json();
}
function stopped(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("Paused", "AbortError");
}
async function downloadCollectionUnlocked(
  username: string,
  options: AnalysisOptions,
  signal: AbortSignal,
  onProgress: (c: Collection) => void,
) {
  const user = username.trim().toLowerCase();
  if (!/^[a-z0-9_-]{1,100}$/.test(user))
    throw new Error("Enter a valid Chess.com username.");
  let c = (await collections()).find((x) => x.id === user) || {
    version: 1 as const,
    id: user,
    username: user,
    archives: [],
    finished: [],
    state: "paused" as const,
    analysis: "paused" as const,
    updatedAt: Date.now(),
    error: "",
    skipped: 0,
  };
  const publish = async () => {
    c = { ...c, updatedAt: Date.now() };
    await storeCollection(c);
    onProgress(c);
  };
  try {
    c = { ...c, state: "downloading", error: "" };
    await publish();
    const data = await json(
      "https://api.chess.com/pub/player/" +
        encodeURIComponent(user) +
        "/games/archives",
      signal,
    );
    if (!Array.isArray(data.archives))
      throw new Error("Invalid archive response.");
    c.archives = [
      ...new Set<string>(data.archives.map((u: string) => archiveUrl(u, user))),
    ].sort();
    await publish();
    // Reuse the already requested archive index for the local activity calendar.
    // Calendar storage failure must not prevent saving the actual games.
    await storeCalendarIndex(user, c.archives).catch(() => undefined);
    const byUrl = await listArchiveUrlLocators(signal);
    // A canonical game can acquire a second archive URL during this job.
    // Preserve the prior URL alias only while the record still has the
    // source URL that this job last wrote.
    const lastWrittenUrl = new Map<string, string>();
    for (const url of c.archives) {
      await jobCheckpoint(signal);
      stopped(signal);
      if (c.finished.includes(url) && url !== c.archives.at(-1)) continue;
      const response = await json(url, signal);
      if (!Array.isArray(response.games))
        throw new Error("Invalid monthly games response.");
      // The response itself proves source coverage. Persist compact activity
      // metadata before parsing/storing PGNs; avoid a second calendar fetch.
      try {
        const calendarGames = (response.games as ChessComGame[]).filter(
          (g) => g?.pgn && g.rules === "chess",
        );
        await storeCalendarSource(makeActivitySource(user, url, calendarGames));
      } catch {
        /* Activity storage is optional; game download continues. */
      }
      for (const g of response.games as ChessComGame[]) {
        await jobCheckpoint(signal);
        stopped(signal);
        if (g.rules !== "chess" || typeof g.pgn !== "string") {
          c.skipped++;
          continue;
        }
        let session: ReviewSession;
        try {
          canonicalPgn(g.pgn);
          session = newSession(g.pgn, options);
        } catch {
          c.skipped++;
          continue;
        }
        const sourceUrl = typeof g.url === "string" ? g.url : undefined;
        const metadata = {
          collections: [user],
          sourceUrl,
          playedAt: g.end_time * 1000,
          timeClass: g.time_class,
        };
        let savedId: string | null = null;
        if (sourceUrl) {
          for (const id of byUrl.get(sourceUrl) || []) {
            await jobCheckpoint(signal);
            savedId = await saveArchiveDownload(session, metadata, signal, {
              id,
              expectedUrl: lastWrittenUrl.get(id) || sourceUrl,
            });
            if (savedId !== null) break;
          }
        }
        if (savedId === null) {
          await jobCheckpoint(signal);
          savedId = await saveArchiveDownload(session, metadata, signal);
        }
        if (sourceUrl && savedId !== null) {
          byUrl.set(sourceUrl, [savedId]);
          lastWrittenUrl.set(savedId, sourceUrl);
        }
      }
      c.finished = [...new Set([...c.finished, url])];
      c.analysis = "paused";
      await publish();
    }
    c.state = "complete";
    await publish();
    return c;
  } catch (e) {
    c.state = signal.aborted ? "paused" : "error";
    c.error = signal.aborted
      ? ""
      : e instanceof Error
        ? e.message
        : "Download failed.";
    await publish();
    if (!signal.aborted) throw e;
    return c;
  }
}
async function analyseCollectionUnlocked(
  c: Collection,
  options: AnalysisOptions,
  signal: AbortSignal,
  onProgress: (message: string) => void,
) {
  c = {
    ...c,
    analysis: "running",
    analysisOptions: options,
    error: "",
    updatedAt: Date.now(),
  };
  await storeCollection(c);
  try {
    const games = await listCollectionGameIds(c.id, signal);
    let done = 0,
      skipped = 0;
    for (const id of games) {
      await jobCheckpoint(signal);
      const item = await getSavedGame(id);
      await jobCheckpoint(signal);
      if (!item?.collections?.includes(c.id)) {
        skipped++;
        done++;
        onProgress("Skipped removed game " + done + "/" + games.length);
        continue;
      }
      const game = parseGame(item.session.pgn);
      let evaluations = sameOptions(item.session.options, options)
        ? { ...item.session.evaluations }
        : await loadGameAnalysis(item.session.pgn, options);
      const make = () => ({
        ...item.session,
        options,
        evaluations: { ...evaluations },
        running: false,
        updatedAt: Date.now(),
      });
      if (!sameOptions(item.session.options, options))
        await cacheGameAnalysis(item.session);
      let checkpoint = Promise.resolve(),
        failure: unknown;
      let received = 0;
      try {
        await analyse(
          game.fens,
          (i, e) => {
            evaluations[i] = e;
            received++;
            onProgress(
              "Game " +
                (done + 1) +
                "/" +
                games.length +
                " · " +
                Object.keys(evaluations).length +
                "/" +
                game.fens.length +
                " positions",
            );
            if (received % 5 === 0) {
              const snapshot = make();
              checkpoint = checkpoint
                .then(() =>
                  saveCollectionAnalysis(id, c.id, snapshot).then(() => {}),
                )
                .catch((e) => {
                  failure = e;
                });
            }
          },
          signal,
          options,
          evaluations,
        );
      } finally {
        await checkpoint;
        if (failure) throw failure;
        const latest = make();
        if (await saveCollectionAnalysis(id, c.id, latest))
          await cacheGameAnalysis(latest);
        else skipped++;
      }
      done++;
      onProgress(
        skipped
          ? "Processed " +
              done +
              "/" +
              games.length +
              " games (" +
              skipped +
              " removed)"
          : "Analysed " + done + "/" + games.length + " games",
      );
    }
    c.analysis = "complete";
  } catch (e) {
    c.analysis = signal.aborted ? "paused" : "error";
    c.error = signal.aborted
      ? ""
      : e instanceof Error
        ? e.message
        : "Analysis failed.";
    if (!signal.aborted) throw e;
  } finally {
    c.updatedAt = Date.now();
    await storeCollection(c);
  }
}
async function removeCollectionUnlocked(c: Collection) {
  for (const g of await listSavedGames()) {
    if (!g.collections?.includes(c.id)) continue;
    await removeGameCollection(g.id, c.id);
  }
  const d = await db();
  try {
    await new Promise<void>((resolve, reject) => {
      const t = d.transaction("collections", "readwrite");
      t.objectStore("collections").delete(c.id);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
  } finally {
    d.close();
  }
}
export function downloadFile(
  name: string,
  text: string | Blob,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCollection(
  username: string,
  options: AnalysisOptions,
  signal: AbortSignal,
  onProgress: (c: Collection) => void,
) {
  return withBackgroundJob(
    signal,
    (managed) =>
      downloadCollectionUnlocked(username, options, managed, onProgress),
    "Download games: " + username,
    true,
  );
}
export function analyseCollection(
  c: Collection,
  options: AnalysisOptions,
  signal: AbortSignal,
  onProgress: (message: string) => void,
) {
  onProgress("Waiting for background work to finish...");
  return withBackgroundJob(
    signal,
    async (managed) => {
      const current = (await collections()).find((item) => item.id === c.id);
      if (!current)
        throw new Error(
          "This download was removed in another tab. Refresh the download list.",
        );
      return analyseCollectionUnlocked(current, options, managed, (text) => {
        jobProgress(managed, text);
        onProgress(text);
      });
    },
    "Analyse collection: " + c.username,
    true,
  );
}
export function removeCollection(c: Collection) {
  return withBackgroundJob(new AbortController().signal, () =>
    removeCollectionUnlocked(c),
  );
}
