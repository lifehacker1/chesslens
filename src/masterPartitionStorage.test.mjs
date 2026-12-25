import { expect, test } from "vitest";
import { partitionMasterCatalogue } from "../scripts/partition-masters-corpus.mjs";
import {
  loadPartitionedRelease,
  partitionStorage,
} from "./masterPartitionStorage";
const base = new URL("https://example.test/chesslens/data/master-packs/");
const player = { id: "1", name: "Example", country: "IND", rating: 2500 };
const game = {
  id: "g1",
  white: "Example",
  black: "Opponent",
  players: ["1"],
  event: "event-one",
  eventName: "Event",
  date: "2026-10-01",
  result: "1-0",
  source: "https://lichess.org/broadcast/example/g1",
};
const build = partitionMasterCatalogue(
  {
    ratingMonth: "2026-12",
    ratingSource: "https://ratings.fide.com/test",
    players: [player],
    games: [game],
  },
  new Map([["event-one", { g1: "score" }]]),
  "Creative Commons Attribution-ShareAlike 4.0",
);
const latest = new URL("partitioned.json", base).href;
const root = new URL("versions/" + build.pointer.version + "/", base).href;
function memoryCache(failWrites = false) {
  const entries = new Map();
  return {
    entries,
    match: async (url) => entries.get(String(url))?.clone(),
    put: async (url, response) => {
      if (failWrites) throw Error("Quota exceeded");
      entries.set(String(url), response.clone());
    },
    delete: async (url) => entries.delete(String(url)),
  };
}
function transport() {
  const requests = [];
  const fetchFile = async (url) => {
    requests.push(url.href);
    if (url.href === latest) return new Response(JSON.stringify(build.pointer));
    const bytes = build.files.get(url.href.slice(root.length));
    return bytes ? new Response(bytes) : new Response("", { status: 404 });
  };
  return { requests, fetchFile };
}
test("verified storage persists only bootstrap and requested parts, then opens exact cached edition offline", async () => {
  const cache = memoryCache(),
    online = transport();
  const signal = new AbortController().signal;
  const release = await loadPartitionedRelease(
    signal,
    base,
    Promise.resolve(cache),
    online.fetchFile,
  );
  expect(online.requests).toEqual([
    latest,
    root + "manifest.json",
    root + "directory.json",
  ]);
  const page = await release.loadPlayerPage("1", 0, 30, signal);
  expect(await release.loadGameScore(page.games[0], signal)).toEqual("score");
  const offlineRequests = [];
  const offline = await loadPartitionedRelease(
    signal,
    base,
    Promise.resolve(cache),
    async (url) => {
      offlineRequests.push(url.href);
      throw Error("offline");
    },
  );
  expect(offline.cachedCatalogue).toBe(true);
  const cached = await offline.loadPlayerPage("1", 0, 30, signal);
  expect(await offline.loadGameScore(cached.games[0], signal)).toEqual("score");
  expect(offlineRequests).toEqual([latest]);
});
test("corrupt storage is evicted, only repaired online; no newest pointer after quota failure", async () => {
  const cache = memoryCache(),
    online = transport();
  const signal = new AbortController().signal;
  await loadPartitionedRelease(
    signal,
    base,
    Promise.resolve(cache),
    online.fetchFile,
  );
  const directory = root + "directory.json";
  cache.entries.set(directory, new Response("corrupt"));
  await expect(
    loadPartitionedRelease(signal, base, Promise.resolve(cache), async () => {
      throw Error("offline");
    }),
  ).rejects.toThrow("not available offline");
  expect(cache.entries.has(directory)).toBe(false);
  await loadPartitionedRelease(
    signal,
    base,
    Promise.resolve(cache),
    online.fetchFile,
  );
  expect(cache.entries.has(directory)).toBe(true);
  const quota = memoryCache(true);
  const release = await loadPartitionedRelease(
    signal,
    base,
    Promise.resolve(quota),
    online.fetchFile,
  );
  expect(release.directory.gameCount).toBe(1);
  expect(quota.entries.has(latest)).toBe(false);
  const read = partitionStorage(
    base,
    build.pointer.version,
    cache,
    false,
    online.fetchFile,
  ).read;
  const count = online.requests.length;
  await expect(
    read({ path: "../latest.json", bytes: 8, sha256: "a".repeat(64) }, signal),
  ).rejects.toThrow("Invalid partition storage");
  expect(online.requests).toHaveLength(count);
});

test("versioned scoped pins reopen without latest pointer; removing one retains shared score bytes", async () => {
  const { partitionDownloads } = await import("./masterPartitionDownloads");
  const cache = memoryCache();
  cache.keys = async () =>
    [...cache.entries.keys()].map((url) => new Request(url));
  const online = transport(),
    signal = new AbortController().signal;
  const lock = async (s, task) => {
    s.throwIfAborted();
    return task();
  };
  const downloads = partitionDownloads(base, cache, lock, online.fetchFile);
  await downloads.download(build.pointer, "1", signal);
  await downloads.download(build.pointer, "1", signal, "2026-10");
  expect(await downloads.status(build.pointer, "1", signal)).toBe("ready");
  expect(await downloads.status(build.pointer, "1", signal, "2026-10")).toBe(
    "ready",
  );
  expect(
    (await downloads.list(signal)).players.map((p) => p.gameCount),
  ).toEqual([1, 1]);
  expect(cache.entries.has(latest)).toBe(false);
  const noNetwork = partitionDownloads(base, cache, lock, async () => {
    throw Error("offline");
  });
  expect(await noNetwork.remove(build.pointer, "1", signal)).toEqual({
    freedBytes: 0,
    retained: false,
  });
  expect(cache.entries.has(root + "events/event-one.json")).toBe(true);
  const remaining = (await noNetwork.list(signal)).players[0];
  expect(remaining.dateScope).toBe("2026-10");
  expect(await remaining.release.loadGameScore(game, signal)).toBe("score");
  const result = await noNetwork.remove(build.pointer, "1", signal, "2026-10");
  expect(result.freedBytes).toBeGreaterThan(0);
  expect(cache.entries.has(root + "events/event-one.json")).toBe(false);
  expect((await noNetwork.list(signal)).players).toEqual([]);
});

test("partition pin cancellation and quota failure never record completion; corrupt sibling retains shared bytes", async () => {
  const { partitionDownloads } = await import("./masterPartitionDownloads");
  const lock = async (signal, task) => {
    signal.throwIfAborted();
    return task();
  };
  function cacheWithKeys(failWrites = false) {
    const cache = memoryCache(failWrites);
    cache.keys = async () =>
      [...cache.entries.keys()].map((url) => new Request(url));
    return cache;
  }
  const online = transport();
  const cache = cacheWithKeys();
  const controller = new AbortController();
  const downloads = partitionDownloads(base, cache, lock, online.fetchFile);
  await expect(
    downloads.download(
      build.pointer,
      "1",
      controller.signal,
      undefined,
      (done) => {
        if (done === 0) controller.abort();
      },
    ),
  ).rejects.toThrow();
  expect((await downloads.list(new AbortController().signal)).players).toEqual(
    [],
  );
  const signal = new AbortController().signal;
  const quota = cacheWithKeys(true);
  await expect(
    partitionDownloads(base, quota, lock, online.fetchFile).download(
      build.pointer,
      "1",
      signal,
    ),
  ).rejects.toThrow("local storage");
  expect(quota.entries.size).toBe(0);
  await downloads.download(build.pointer, "1", signal);
  await downloads.download(build.pointer, "1", signal, "2026-10");
  const monthKey = [...cache.entries.keys()].find(
    (url) =>
      url.includes("/partition-pins/") && url.endsWith("-date-2026-10.json"),
  );
  cache.entries.set(monthKey, new Response("corrupted"));
  expect(await downloads.remove(build.pointer, "1", signal)).toEqual({
    freedBytes: 0,
    retained: true,
  });
  expect(cache.entries.has(root + "events/event-one.json")).toBe(true);
  expect(await downloads.status(build.pointer, "1", signal, "2026-10")).toBe(
    "incomplete",
  );
});

test("removing a month pin keeps the full-player pack's shared score", async () => {
  const { partitionDownloads } = await import("./masterPartitionDownloads");
  const cache = memoryCache(),
    online = transport(),
    signal = new AbortController().signal;
  cache.keys = async () =>
    [...cache.entries.keys()].map((url) => new Request(url));
  const downloads = partitionDownloads(
    base,
    cache,
    async (s, fn) => {
      s.throwIfAborted();
      return fn();
    },
    online.fetchFile,
  );
  await downloads.download(build.pointer, "1", signal);
  await downloads.download(build.pointer, "1", signal, "2026-10");
  expect(await downloads.remove(build.pointer, "1", signal, "2026-10")).toEqual(
    { freedBytes: 0, retained: false },
  );
  expect(await downloads.status(build.pointer, "1", signal)).toBe("ready");
  expect(await downloads.status(build.pointer, "1", signal, "2026-10")).toBe(
    "not-downloaded",
  );
});
