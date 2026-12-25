import type { ChessComGame } from "./chesscom";
import type { SavedGame } from "./reviewStorage";

export type ActivityRecord = Pick<ChessComGame, "url" | "end_time">;
export type ActivitySource = {
  version: 1;
  user: string;
  url: string;
  observedAt: number;
  records: ActivityRecord[];
  invalid: number;
};
export type ActivityArchiveIndex = {
  version: 1;
  user: string;
  urls: string[];
  observedAt: number;
};
const DB = "chesslens-calendar-activity";
const usernamePattern = /^[a-z0-9_-]{1,100}$/;
function cleanUser(user: string) {
  const value = user.trim().toLowerCase();
  if (!usernamePattern.test(value)) throw Error("Invalid calendar account.");
  return value;
}
function validSource(user: string, address: string) {
  try {
    const url = new URL(address);
    return (
      url.origin === "https://api.chess.com" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password &&
      url.pathname.startsWith(`/pub/player/${user}/games/`) &&
      /^\d{4}\/(0[1-9]|1[0-2])$/.test(
        url.pathname.slice(`/pub/player/${user}/games/`.length),
      )
    );
  } catch {
    return false;
  }
}
export function makeActivitySource(
  username: string,
  url: string,
  games: readonly ChessComGame[],
  observedAt = Date.now(),
): ActivitySource {
  const user = cleanUser(username);
  if (!validSource(user, url) || !Number.isFinite(observedAt))
    throw Error("Invalid calendar archive source.");
  const byIdentity = new Map<string, ActivityRecord>();
  let invalid = 0;
  for (const g of games) {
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
    const identity = g.url.trim();
    const time = Number.isFinite(g.end_time) && g.end_time > 0 ? g.end_time : 0;
    const previous = byIdentity.get(identity);
    if (!previous || (!previous.end_time && time))
      byIdentity.set(identity, { url: identity, end_time: time });
  }
  return {
    version: 1,
    user,
    url,
    observedAt,
    records: [...byIdentity.values()],
    invalid,
  };
}
function validRecord(value: unknown): value is ActivityRecord {
  const r = value as ActivityRecord;
  return (
    !!r &&
    typeof r.url === "string" &&
    !!r.url.trim() &&
    Number.isFinite(r.end_time) &&
    r.end_time >= 0
  );
}
export function checkedActivitySource(
  value: unknown,
  username: string,
): ActivitySource | null {
  const user = cleanUser(username),
    s = value as ActivitySource;
  if (
    !s ||
    s.version !== 1 ||
    s.user !== user ||
    typeof s.url !== "string" ||
    !validSource(user, s.url) ||
    !Number.isFinite(s.observedAt) ||
    !Number.isSafeInteger(s.invalid) ||
    s.invalid < 0 ||
    !Array.isArray(s.records) ||
    !s.records.every(validRecord)
  )
    return null;
  if (new Set(s.records.map((r) => r.url)).size !== s.records.length)
    return null;
  return s;
}
function checkedIndex(
  value: unknown,
  user: string,
): ActivityArchiveIndex | null {
  const i = value as ActivityArchiveIndex;
  if (
    !i ||
    i.version !== 1 ||
    i.user !== user ||
    !Number.isFinite(i.observedAt) ||
    !Array.isArray(i.urls) ||
    !i.urls.every((u) => typeof u === "string" && validSource(user, u))
  )
    return null;
  return i;
}
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("indexes", { keyPath: "user" });
      const sources = db.createObjectStore("sources", {
        keyPath: ["user", "url"],
      });
      sources.createIndex("account", "user");
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error("Calendar storage is busy."));
    request.onsuccess = () => resolve(request.result);
  });
}
function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function readCalendarActivity(username: string) {
  const user = cleanUser(username),
    db = await openDatabase();
  try {
    const tx = db.transaction(["indexes", "sources"]);
    const [index, sources] = await Promise.all([
      requestResult(tx.objectStore("indexes").get(user)),
      requestResult(tx.objectStore("sources").index("account").getAll(user)),
    ]);
    return {
      index: checkedIndex(index, user),
      sources: Object.fromEntries(
        sources.flatMap((source) => {
          const checked = checkedActivitySource(source, user);
          return checked ? [[checked.url, checked]] : [];
        }),
      ) as Record<string, ActivitySource>,
    };
  } finally {
    db.close();
  }
}
// Commit only after the entire response is received; never promote a partial
// or invalid refresh over a previously valid source record. Concurrent tabs
// also cannot replace a newer snapshot with an older response.
async function putNewest(
  storeName: "indexes" | "sources",
  key: IDBValidKey,
  value: ActivityArchiveIndex | ActivitySource,
) {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName),
        request = store.get(key);
      request.onsuccess = () => {
        const old = request.result as
          ActivityArchiveIndex | ActivitySource | undefined;
        const older =
          old &&
          Number.isFinite(old.observedAt) &&
          old.observedAt > value.observedAt;
        const partialOverComplete =
          old &&
          "invalid" in old &&
          old.invalid === 0 &&
          "invalid" in value &&
          value.invalid > 0;
        if (!older && !partialOverComplete) store.put(value);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || Error("Calendar save aborted."));
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function storeCalendarIndex(username: string, urls: string[]) {
  const user = cleanUser(username),
    value: ActivityArchiveIndex = {
      version: 1,
      user,
      urls: [...new Set(urls)],
      observedAt: Date.now(),
    };
  if (!checkedIndex(value, user))
    throw Error("Invalid calendar archive index.");
  await putNewest("indexes", user, value);
  return value;
}
export async function storeCalendarSource(value: ActivitySource) {
  if (!checkedActivitySource(value, value.user))
    throw Error("Invalid calendar activity source.");
  await putNewest("sources", [value.user, value.url], value);
}
// Only exact Chess.com game links, recorded finish timestamps, and a verified
// matching collection or PGN player tag are eligible. A saved game is never a
// completeness proof; the UI uses these records only as known lower bounds.
export function savedActivityRecords(
  username: string,
  games: readonly SavedGame[],
): ActivityRecord[] {
  const user = username.trim().toLowerCase();
  if (!usernamePattern.test(user)) return [];
  const byUrl = new Map<string, ActivityRecord>();
  for (const game of games) {
    if (
      game.session.source !== "chesscom" ||
      !game.sourceUrl ||
      !Number.isFinite(game.playedAt) ||
      game.playedAt! <= 0
    )
      continue;
    let url: URL;
    try {
      url = new URL(game.sourceUrl);
    } catch {
      continue;
    }
    if (
      !/^https:\/\/(www\.)?chess\.com$/.test(url.origin) ||
      !/^\/game\/(live|daily)\/[^/]+$/.test(url.pathname) ||
      url.search ||
      url.hash
    )
      continue;
    const names = [
      ...game.session.pgn.matchAll(/^\[(?:White|Black) "([^"\r\n]+)"\]/gm),
    ].map((m) => m[1].trim().toLowerCase());
    if (
      !game.collections?.some((id) => id.toLowerCase() === user) &&
      !names.includes(user)
    )
      continue;
    byUrl.set(game.sourceUrl.trim(), {
      url: game.sourceUrl.trim(),
      end_time: game.playedAt! / 1000,
    });
  }
  return [...byUrl.values()];
}
