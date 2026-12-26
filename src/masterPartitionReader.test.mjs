import { expect, test } from "vitest";
import { partitionMasterCatalogue } from "../scripts/partition-masters-corpus.mjs";
import { openPartitionedMasters } from "./masterPartitionReader";
import { createMasterMetadataCache } from "./masterMetadataCache";
const players = [
  { id: "1", name: "Example A", country: "IND", rating: 2500 },
  { id: "2", name: "Example B", country: "USA", rating: 2500 },
];
const game = (id, date, players, event = "example") => ({
  id,
  date,
  players,
  event,
  eventName: event,
  result: "1-0",
  white: "Example A",
  black: "Example B",
  source: "https://lichess.org/broadcast/test-fixture/" + id,
});
const fixture = {
  ratingMonth: "2026-12",
  ratingSource: "https://ratings.fide.com/download_lists.phtml",
  players,
  games: [
    game("g1", "2026-10-03", ["1"]),
    game("g2", "2026-11-03", ["1", "2"]),
    game("g3", "2026-11-02", ["2"]),
    game("g4", "2026-11-01", ["1"], "other"),
  ],
};
const scores = new Map([
  ["example", { g1: "score1", g2: "score2", g3: "score3" }],
  ["other", { g4: "score4" }],
]);
const notice = "Creative Commons Attribution-ShareAlike 4.0";
test("schema 2 opens only the directory, then selected player/month pages and exactly one score shard", async () => {
  const build = partitionMasterCatalogue(fixture, scores, notice, 2);
  const requests = [];
  const controller = new AbortController();
  const read = async (ref) => {
    requests.push(ref.path);
    return new Uint8Array(build.files.get(ref.path));
  };
  const session = await openPartitionedMasters(
    build.pointer,
    read,
    controller.signal,
  );
  expect(requests).toEqual(["manifest.json", "directory.json"]);
  expect(session.directory.gameCount).toBe(4);
  expect(session.directory.players[0].gameCount).toBe(3);
  const page = await session.loadPlayerPage(
    "1",
    0,
    30,
    controller.signal,
    "2026-10",
  );
  expect(page.total).toBe(1);
  expect(page.games.map((g) => g.id)).toEqual(["g1"]);
  expect(requests).toEqual([
    "manifest.json",
    "directory.json",
    "players/1.json",
    "metadata/2026-10-p001.json",
  ]);
  expect(await session.loadGameScore(page.games[0], controller.signal)).toBe(
    "score1",
  );
  expect(requests.slice(-3)).toEqual([
    "scores-index.json",
    "members/example.json",
    "events/example.json",
  ]);
  controller.abort();
  const n = requests.length;
  await expect(
    session.loadPlayerPage("1", 0, 30, controller.signal),
  ).rejects.toThrow();
  expect(requests).toHaveLength(n);
});
test("player page reads only selected distinct metadata pages with bounded concurrency and preserves group order", async () => {
  const batchFixture = {
    ...fixture,
    players: [players[0]],
    games: Array.from({ length: 10 }, (_, i) =>
      game(
        "batch-" + i,
        "2026-11-" + String(i + 1).padStart(2, "0"),
        ["1"],
        "batch",
      ),
    ),
  };
  const batchScores = new Map([
    [
      "batch",
      Object.fromEntries(
        batchFixture.games.map((g) => [g.id, "score-" + g.id]),
      ),
    ],
  ]);
  const build = partitionMasterCatalogue(batchFixture, batchScores, notice, 1);
  const paths = [];
  let pending = 0,
    maxPending = 0;
  const controller = new AbortController();
  const session = await openPartitionedMasters(
    build.pointer,
    async (ref) => {
      paths.push(ref.path);
      if (ref.path.startsWith("metadata/")) {
        pending++;
        maxPending = Math.max(maxPending, pending);
        await new Promise((resolve) => setTimeout(resolve, 5));
        pending--;
      }
      return new Uint8Array(build.files.get(ref.path));
    },
    controller.signal,
  );
  const page = await session.loadPlayerPage("1", 1, 7, controller.signal);
  expect(page.total).toBe(10);
  expect(page.games.map((g) => g.id)).toEqual([
    "batch-8",
    "batch-7",
    "batch-6",
    "batch-5",
    "batch-4",
    "batch-3",
    "batch-2",
  ]);
  const metadata = paths.filter((p) => p.startsWith("metadata/"));
  expect(metadata).toHaveLength(7);
  expect(new Set(metadata).size).toBe(7);
  expect(maxPending).toBe(4);
  expect(paths.some((p) => p.startsWith("events/"))).toBe(false);
});

test("aborting player metadata stops before another bounded batch", async () => {
  const batchFixture = {
    ...fixture,
    players: [players[0]],
    games: Array.from({ length: 10 }, (_, i) =>
      game(
        "abort-" + i,
        "2026-11-" + String(i + 1).padStart(2, "0"),
        ["1"],
        "abort",
      ),
    ),
  };
  const batchScores = new Map([
    [
      "abort",
      Object.fromEntries(
        batchFixture.games.map((g) => [g.id, "score-" + g.id]),
      ),
    ],
  ]);
  const build = partitionMasterCatalogue(batchFixture, batchScores, notice, 1);
  const controller = new AbortController();
  const metadata = [];
  const session = await openPartitionedMasters(
    build.pointer,
    async (ref) => {
      if (ref.path.startsWith("metadata/")) {
        metadata.push(ref.path);
        if (metadata.length === 1) controller.abort();
      }
      return new Uint8Array(build.files.get(ref.path));
    },
    controller.signal,
  );
  await expect(
    session.loadPlayerPage("1", 0, 10, controller.signal),
  ).rejects.toThrow();
  expect(metadata.length).toBeGreaterThanOrEqual(1);
  expect(metadata.length).toBeLessThanOrEqual(4);
});

test("schema 2 rejects tampered selected metadata and invalid date scope without reading score shards", async () => {
  const build = partitionMasterCatalogue(fixture, scores, notice, 2);
  const requests = [];
  const read = async (ref) => {
    requests.push(ref.path);
    const bytes = new Uint8Array(build.files.get(ref.path));
    if (ref.path.startsWith("metadata/")) bytes[2] = 32;
    return bytes;
  };
  const signal = new AbortController().signal;
  const session = await openPartitionedMasters(build.pointer, read, signal);
  await expect(
    session.loadPlayerPage("1", 0, 30, signal, "2026-10"),
  ).rejects.toThrow("checksum");
  expect(requests.some((p) => p.startsWith("events/"))).toBe(false);
  await expect(
    session.loadPlayerPage("1", 0, 30, signal, "../"),
  ).rejects.toThrow("Invalid player page");
});
test("catalogue pagination reads only intersecting metadata pages and exact date counts", async () => {
  const build = partitionMasterCatalogue(fixture, scores, notice, 2);
  const requests = [];
  const signal = new AbortController().signal;
  const session = await openPartitionedMasters(
    build.pointer,
    async (ref) => {
      requests.push(ref.path);
      return new Uint8Array(build.files.get(ref.path));
    },
    signal,
  );
  expect(
    await session.loadCataloguePage(2, 2, signal, "2026-11"),
  ).toMatchObject({
    total: 3,
    games: [{ id: "g4" }],
  });
  expect(requests.slice(2)).toEqual(["metadata/2026-11-p002.json"]);
  expect(await session.loadCataloguePage(2, 2, signal, "2026")).toMatchObject({
    total: 4,
    games: [{ id: "g4" }, { id: "g1" }],
  });
  expect(requests.slice(-2)).toEqual([
    "metadata/2026-11-p002.json",
    "metadata/2026-10-p001.json",
  ]);
  const n = requests.length;
  expect(await session.loadCataloguePage(0, 30, signal, "2025")).toEqual({
    total: 0,
    games: [],
  });
  expect(requests).toHaveLength(n);
});
test("filtered global search reports exact verified scope coverage, never fetches scores", async () => {
  const { searchPartitionGames } = await import("./masterPartitionSearch");
  const build = partitionMasterCatalogue(fixture, scores, notice, 2);
  const requests = [],
    coverage = [];
  const signal = new AbortController().signal;
  const session = await openPartitionedMasters(
    build.pointer,
    async (ref) => {
      requests.push(ref.path);
      return new Uint8Array(build.files.get(ref.path));
    },
    signal,
  );
  const results = await searchPartitionGames(
    session,
    "other",
    "1-0",
    signal,
    "2026-11",
    (c) => coverage.push(c),
  );
  expect(results.games.map((g) => g.id)).toEqual(["g4"]);
  expect(results.coverage).toEqual({ scanned: 3, total: 3, matched: 1 });
  expect(coverage.map((c) => c.scanned)).toEqual([0, 2, 3]);
  expect(requests).toEqual([
    "manifest.json",
    "directory.json",
    "metadata/2026-11-p001.json",
    "metadata/2026-11-p002.json",
  ]);
});

test("opt-in browsing cache shares verified groups, retains warm pages, and does not substitute for offline verification", async () => {
  const build = partitionMasterCatalogue(fixture, scores, notice, 2);
  const requests = [];
  let corruptMetadata = false;
  const signal = new AbortController().signal;
  const read = async (ref) => {
    requests.push(ref.path);
    const bytes = new Uint8Array(build.files.get(ref.path));
    if (corruptMetadata && ref.path.startsWith("metadata/")) bytes[2] = 32;
    return bytes;
  };
  const session = await openPartitionedMasters(build.pointer, read, signal, {
    cacheBrowsingMetadata: true,
  });
  const [group, page, plan] = await Promise.all([
    session.loadPlayerGroup("1", signal),
    session.loadPlayerPage("1", 0, 30, signal),
    session.planPlayerPack("1", signal),
  ]);
  expect(group.map((e) => e.id)).toEqual(page.games.map((g) => g.id));
  expect(plan.gameCount).toBe(3);
  expect(requests.filter((p) => p === "players/1.json")).toHaveLength(1);
  expect(requests.filter((p) => p === "scores-index.json")).toHaveLength(1);
  expect(requests.some((p) => p.startsWith("events/"))).toBe(false);
  const n = requests.length;
  expect(await session.loadPlayerPage("1", 0, 30, signal)).toEqual(page);
  expect(await session.loadPlayerGroup("1", signal)).toBe(group);
  expect(await session.planPlayerPack("1", signal)).toEqual(plan);
  expect(requests).toHaveLength(n);
  expect(session.browsingCacheStats()).toMatchObject({ pending: 0, shared: 2 });
  expect(session.browsingCacheStats().estimatedBytes).toBeLessThan(
    8 * 1024 * 1024,
  );
  // Direct raw page reads belong to explicit full-catalogue search.
  const first = group[0].page;
  await session.loadPage(first, signal);
  expect(requests.at(-1)).toBe("metadata/" + first + ".json");
  // Browsing can reuse content that was verified earlier in this exact session.
  // The pin verifier must actually re-read disk and detect corruption.
  corruptMetadata = true;
  expect(await session.loadPlayerPage("1", 0, 30, signal)).toEqual(page);
  await expect(session.verifyPlayerPack("1", signal)).rejects.toThrow(
    "checksum",
  );
  corruptMetadata = false;
  expect(await session.verifyPlayerPack("1", signal)).toEqual(plan);
  const afterVerification = requests.length;
  await session.loadGameScore(page.games[0], signal);
  await session.loadGameScore(page.games[0], signal);
  expect(
    requests.slice(afterVerification).filter((p) => p.startsWith("events/")),
  ).toHaveLength(2);
});

test("a distinct verified edition starts with an independent decoded cache", async () => {
  const first = partitionMasterCatalogue(fixture, scores, notice, 2);
  const secondFixture = {
    ...fixture,
    games: fixture.games.map((g) => ({
      ...g,
      eventName: g.eventName + " second",
    })),
  };
  const second = partitionMasterCatalogue(secondFixture, scores, notice, 2);
  const signal = new AbortController().signal;
  const sessions = [];
  const counts = [];
  for (const build of [first, second]) {
    const requests = [];
    sessions.push(
      await openPartitionedMasters(
        build.pointer,
        async (ref) => {
          requests.push(ref.path);
          return new Uint8Array(build.files.get(ref.path));
        },
        signal,
        { cacheBrowsingMetadata: true },
      ),
    );
    counts.push(requests);
  }
  const original = await sessions[0].loadPlayerPage("1", 0, 30, signal);
  const changed = await sessions[1].loadPlayerPage("1", 0, 30, signal);
  expect(first.pointer.version).not.toBe(second.pointer.version);
  expect(changed.games[0].eventName).toBe(
    original.games[0].eventName + " second",
  );
  expect(counts[1]).toContain("players/1.json");
  expect(await sessions[0].loadPlayerPage("1", 0, 30, signal)).toEqual(
    original,
  );
});

test("shared browsing cache survives new verified sessions, isolating editions and offline access", async () => {
  const first = partitionMasterCatalogue(fixture, scores, notice, 2);
  const second = partitionMasterCatalogue(
    {
      ...fixture,
      games: fixture.games.map((g) => ({
        ...g,
        eventName: g.eventName + " new edition",
      })),
    },
    scores,
    notice,
    2,
  );
  const cache = createMasterMetadataCache();
  const signal = new AbortController().signal;
  async function open(build, access, corrupt = false) {
    const reads = [];
    const session = await openPartitionedMasters(
      build.pointer,
      async (ref) => {
        reads.push(ref.path);
        const bytes = new Uint8Array(build.files.get(ref.path));
        if (corrupt && ref.path.startsWith("metadata/")) bytes[2] = 32;
        return bytes;
      },
      signal,
      { sharedBrowsingMetadata: { cache, access } },
    );
    return { session, reads };
  }
  const cold = await open(first, "online");
  const original = await cold.session.loadPlayerPage("1", 0, 30, signal);
  const plan = await cold.session.planPlayerPack("1", signal);
  expect(cold.reads).toContain("players/1.json");
  expect(cold.reads).toContain("scores-index.json");
  expect(cold.reads.some((p) => p.startsWith("events/"))).toBe(false);

  // A fresh session must validate the manifest/directory. It may then use
  // the exact verified browsing objects already retained by the document.
  const warm = await open(first, "online", true);
  expect(warm.reads).toEqual(["manifest.json", "directory.json"]);
  const page = await warm.session.loadPlayerPage("1", 0, 30, signal);
  expect(page.games).toEqual(original.games);
  expect(await warm.session.planPlayerPack("1", signal)).toEqual(plan);
  expect(warm.reads).toEqual(["manifest.json", "directory.json"]);
  // Durable pin and explicit full-search operations still re-read bytes.
  await expect(warm.session.verifyPlayerPack("1", signal)).rejects.toThrow(
    "checksum",
  );
  await expect(
    warm.session.loadPage(plan.entries[0].page, signal),
  ).rejects.toThrow("checksum");
  const beforeScores = warm.reads.length;
  await warm.session.loadGameScore(page.games[0], signal);
  await warm.session.loadGameScore(page.games[0], signal);
  expect(
    warm.reads.slice(beforeScores).filter((p) => p.startsWith("events/")),
  ).toHaveLength(2);

  // Never let an offline fallback borrow an online read, or vice versa.
  const offline = await open(first, "offline");
  expect(await offline.session.loadPlayerPage("1", 0, 30, signal)).toEqual(
    original,
  );
  expect(offline.reads).toContain("players/1.json");
  const offlineWarm = await open(first, "offline");
  expect(await offlineWarm.session.loadPlayerPage("1", 0, 30, signal)).toEqual(
    original,
  );
  expect(offlineWarm.reads).toEqual(["manifest.json", "directory.json"]);

  const newer = await open(second, "online");
  const changed = await newer.session.loadPlayerPage("1", 0, 30, signal);
  expect(changed.games[0].eventName).toBe(
    original.games[0].eventName + " new edition",
  );
  expect(newer.reads).toContain("players/1.json");
  expect(await cold.session.loadPlayerPage("1", 0, 30, signal)).toEqual(
    original,
  );
  expect(cache.stats().entries).toBeLessThanOrEqual(64);
  expect(cache.stats().estimatedBytes).toBeLessThanOrEqual(8 * 1024 * 1024);
});

test("one shared LRU cap applies across several verified edition and access namespaces", async () => {
  const first = partitionMasterCatalogue(fixture, scores, notice, 2);
  const second = partitionMasterCatalogue(
    {
      ...fixture,
      games: fixture.games.map((g) => ({
        ...g,
        eventName: g.eventName + " alternate",
      })),
    },
    scores,
    notice,
    2,
  );
  const signal = new AbortController().signal;
  const cache = createMasterMetadataCache(8 * 1024 * 1024, 2);
  const sessions = [];
  for (const [build, access] of [
    [first, "online"],
    [first, "offline"],
    [second, "online"],
  ]) {
    const reads = [];
    const session = await openPartitionedMasters(
      build.pointer,
      async (ref) => {
        reads.push(ref.path);
        return new Uint8Array(build.files.get(ref.path));
      },
      signal,
      { sharedBrowsingMetadata: { cache, access } },
    );
    await session.loadPlayerGroup("1", signal);
    sessions.push({ session, reads });
  }
  expect(cache.stats()).toMatchObject({ entries: 2, evictions: 1, pending: 0 });
  const earlier = sessions[0];
  await earlier.session.loadPlayerGroup("1", signal);
  expect(earlier.reads.filter((v) => v === "players/1.json")).toHaveLength(2);
  expect(cache.stats()).toMatchObject({ entries: 2, evictions: 2 });
});
