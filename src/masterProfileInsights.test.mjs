import { expect, test } from "vitest";
import { deriveProfileInsights } from "../scripts/derive-profile-insights.mjs";
import {
  PROFILE_INSIGHTS_SOURCE,
  loadMasterProfileInsight,
  parseProfileInsight,
} from "./masterProfileInsights";

const base = new URL("https://example.test/data/master-packs/");
const roster = [
  { id: "1", gameCount: 2 },
  { id: "2", gameCount: 1 },
];
const files = {
  "index.json": JSON.stringify({
    players: roster,
    games: [
      {
        id: "g1",
        event: "e",
        players: ["1", "2"],
        result: "1-0",
        date: "2026-01-01",
        eco: "C20",
        opening: "King's Pawn Game",
      },
      {
        id: "g2",
        event: "e",
        players: ["1"],
        result: "1/2-1/2",
        date: "2026-01-02",
        eco: "D00",
        opening: "Queen's Pawn Game",
      },
    ],
  }),
  "events/e.json": JSON.stringify({
    g1: '[White "Alias"]\n[WhiteFideId "1"]\n[BlackFideId "2"]\n[Result "1-0"]\n[TimeControl "600+5"]\n',
    g2: '[BlackFideId "1"]\n[Result "1/2-1/2"]\n',
  }),
};
const built = deriveProfileInsights(files, PROFILE_INSIGHTS_SOURCE);
const expected = JSON.parse(built.output.get("profiles/1.json"));
const signal = () => new AbortController().signal;
function mock({ corrupt = false, offline = false } = {}) {
  const requests = [];
  const cache = new Map();
  const fakeCache = {
    match: async (key) =>
      cache.has(key) ? new Response(cache.get(key).slice()) : undefined,
    put: async (key, response) =>
      cache.set(key, new Uint8Array(await response.arrayBuffer())),
    delete: async (key) => cache.delete(key),
  };
  let network = !offline;
  const fetchFile = async (url) => {
    requests.push(url.pathname);
    if (!network) throw Error("Offline");
    if (
      url.pathname.endsWith(
        "profile-insights-" + PROFILE_INSIGHTS_SOURCE + ".json",
      )
    )
      return new Response(built.pointer);
    const path = url.pathname.split("/" + built.version + "/")[1];
    const bytes = built.output.get(path);
    if (!bytes) return new Response("", { status: 404 });
    const result = new Uint8Array(bytes);
    if (corrupt && path === "profiles/1.json") result[2] ^= 1;
    return new Response(result);
  };
  const read = (
    players = roster,
    version = PROFILE_INSIGHTS_SOURCE,
    id = "1",
    s = signal(),
  ) =>
    loadMasterProfileInsight(
      version,
      players,
      id,
      s,
      base,
      Promise.resolve(fakeCache),
      fetchFile,
    );
  return { requests, read, disableNetwork: () => (network = false) };
}
test("factual profile derives exact side from FIDE headers, known and unknown clock coverage", () => {
  expect(expected).toMatchObject({
    gameCount: 2,
    eventCount: 1,
    bySide: {
      white: { wins: 1, draws: 0, losses: 0 },
      black: { wins: 0, draws: 1, losses: 0 },
    },
    timeControls: { "600+5": 1, unknown: 1 },
  });
  expect(built.metadata.associationCount).toBe(3);
  expect(built.metadata.unresolvedSideAssociations).toBe(0);
});
test("only selected profile is fetched; previously viewed verified profile can open offline", async () => {
  const m = mock();
  expect(await m.read()).toEqual(expected);
  expect(m.requests).toHaveLength(3);
  expect(m.requests.at(-1)).toMatch(/profiles\/1\.json$/);
  expect(
    m.requests.some(
      (p) => p.includes("events/") || p.includes("profiles/2.json"),
    ),
  ).toBe(false);
  m.disableNetwork();
  expect(await m.read()).toEqual(expected);
  await expect(m.read(roster, PROFILE_INSIGHTS_SOURCE, "2")).rejects.toThrow();
});
test("reject corrupted profile and incompatible roster or catalogue, without score downloads", async () => {
  await expect(mock({ corrupt: true }).read()).rejects.toThrow("checksum");
  const m = mock();
  await expect(
    m.read([
      { id: "1", gameCount: 3 },
      { id: "2", gameCount: 1 },
    ]),
  ).rejects.toThrow("association");
  expect(m.requests).toHaveLength(2);
  const n = m.requests.length;
  await expect(m.read(roster, "0".repeat(64))).rejects.toThrow("edition");
  expect(m.requests).toHaveLength(n);
  const c = new AbortController();
  c.abort();
  await expect(
    m.read(roster, PROFILE_INSIGHTS_SOURCE, "1", c.signal),
  ).rejects.toThrow();
  expect(m.requests).toHaveLength(n);
});
test("reject invalid totals, outcome sides, opening counts or dates", () => {
  for (const bad of [
    { ...expected, timeControls: { unknown: 0 } },
    {
      ...expected,
      bySide: { ...expected.bySide, white: { wins: 3, losses: 0, draws: 0 } },
    },
    {
      ...expected,
      openings: {
        ...expected.openings,
        white: [{ eco: "C20", name: "X", games: 2 }],
      },
    },
    { ...expected, firstDate: "2026-02-30" },
  ])
    expect(() =>
      parseProfileInsight(bad, PROFILE_INSIGHTS_SOURCE, "1", 2),
    ).toThrow();
});

test("all actual profiles reproduce the pinned companion and pass the runtime parser", async () => {
  const { readFileSync } = await import("node:fs");
  const { gunzipSync } = await import("node:zlib");
  const { createHash } = await import("node:crypto");
  const archive = Buffer.concat(
    [0, 1, 2, 3].map((i) =>
      readFileSync(
        "data/masters-pilot/august-november-2026.v3.json.gz.part-" +
          String(i).padStart(2, "0"),
      ),
    ),
  );
  expect(createHash("sha256").update(archive).digest("hex")).toBe(
    "1c842f0973248a661533e3a5e55d75d8353d65080df9f80c4a14b1b5f5a7f775",
  );
  const real = deriveProfileInsights(
    JSON.parse(gunzipSync(archive, { maxOutputLength: 25 * 1024 * 1024 }))
      .files,
    PROFILE_INSIGHTS_SOURCE,
  );
  expect(real.version).toBe(
    "f99234a2a50d49f3d084ffb5fa4fd84eb53213d76c2eebe4962fdb843dace029",
  );
  expect(real.metadata).toMatchObject({
    profileCount: 399,
    associationCount: 13321,
    unresolvedSideAssociations: 0,
  });
  for (const r of real.metadata.profiles) {
    const v = JSON.parse(real.output.get(r.path));
    expect(
      parseProfileInsight(v, PROFILE_INSIGHTS_SOURCE, r.playerId, r.gameCount),
    ).toEqual(v);
  }
});

test("generator never guesses identity from player names and rejects duplicate roster IDs", () => {
  const changed = {
    ...files,
    "events/e.json": JSON.stringify({
      g1: '[White "1"]\n[BlackFideId "2"]\n[Result "1-0"]\n',
      g2: '[BlackFideId "1"]\n[Result "1/2-1/2"]\n',
    }),
  };
  const generated = deriveProfileInsights(changed, PROFILE_INSIGHTS_SOURCE);
  expect(generated.metadata.unresolvedSideAssociations).toBe(1);
  expect(JSON.parse(generated.output.get("profiles/1.json"))).toMatchObject({
    unresolvedSide: 1,
    bySide: { white: { wins: 0, draws: 0, losses: 0 } },
  });
  const index = JSON.parse(files["index.json"]);
  index.players.push(index.players[0]);
  expect(() =>
    deriveProfileInsights(
      { ...files, "index.json": JSON.stringify(index) },
      PROFILE_INSIGHTS_SOURCE,
    ),
  ).toThrow("roster");
});

test("profile support is restricted to verified current and historical editions", async () => {
  const {
    supportsProfileInsights,
    PROFILE_INSIGHTS_LATEST_SOURCE,
    PROFILE_INSIGHTS_V4_SOURCE,
  } = await import("./masterProfileInsights");
  expect(supportsProfileInsights(PROFILE_INSIGHTS_SOURCE)).toBe(true);
  expect(supportsProfileInsights(PROFILE_INSIGHTS_LATEST_SOURCE)).toBe(true);
  expect(supportsProfileInsights(PROFILE_INSIGHTS_V4_SOURCE)).toBe(true);
  expect(supportsProfileInsights("0".repeat(64))).toBe(false);
});

test("targeted delta preserves all distinct source IDs and existing FIDE roster identities", async () => {
  const { readFileSync } = await import("node:fs");
  const { gunzipSync } = await import("node:zlib");
  const { createHash } = await import("node:crypto");
  const bytes = readFileSync("data/masters-pilot/targeted-coverage-v4.json.gz");
  expect(bytes.length).toBe(63817);
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(
    "96e6a58ca7634bf2fd6b10ef4d72244a3d4c025f94b49a92970ad15e32564230",
  );
  const v4 = JSON.parse(
    gunzipSync(bytes, { maxOutputLength: 512 * 1024 }),
  ).files;
  const v3 = JSON.parse(
    gunzipSync(
      Buffer.concat(
        [0, 1, 2, 3].map((i) =>
          readFileSync(
            "data/masters-pilot/august-november-2026.v3.json.gz.part-" +
              String(i).padStart(2, "0"),
          ),
        ),
      ),
      { maxOutputLength: 25 * 1024 * 1024 },
    ),
  ).files;
  const base = JSON.parse(v3["index.json"]),
    delta = JSON.parse(v4["index.json"]);
  const knownIds = new Set(base.games.map((g) => g.id));
  const roster = new Map(base.players.map((p) => [p.id, p]));
  expect(delta.games).toHaveLength(142);
  expect(delta.players).toHaveLength(69);
  expect(
    delta.players.every(
      (p) => JSON.stringify(p) === JSON.stringify(roster.get(p.id)),
    ),
  ).toBe(true);
  const counts = new Map();
  for (const game of [...base.games, ...delta.games]) {
    for (const id of game.players) counts.set(id, (counts.get(id) || 0) + 1);
  }
  for (const g of delta.games) {
    expect(knownIds.has(g.id)).toBe(false);
    knownIds.add(g.id);
    expect(g.players.every((p) => roster.has(p))).toBe(true);
  }
  expect(knownIds.size).toBe(10142);
  expect([...counts.values()].filter((n) => n >= 50)).toHaveLength(101);
  expect(counts.get("5000017")).toBe(87);
});

test("V5 supplement keeps the previous 10,142 exact identities and expands the ten-player cohort", async () => {
  const { readFileSync } = await import("node:fs");
  const { gunzipSync } = await import("node:zlib");
  const { createHash } = await import("node:crypto");
  const dir = "data/masters-pilot/";
  const bytes = readFileSync(dir + "editorial-coverage-v5-supplement.json.gz");
  expect(bytes.length).toBe(55962);
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(
    "b1a0554e36664e5d5ad9f276f50824f7188526550b9bdc5b83683f8aa389811e",
  );
  const raw = gunzipSync(bytes, { maxOutputLength: 512 * 1024 });
  expect(raw.length).toBe(294022);
  expect(createHash("sha256").update(raw).digest("hex")).toBe(
    "280421d3e8b928511b264d0233862cad38e878bd8c656f70596a8a5fd136f932",
  );
  const v5 = JSON.parse(raw).files;
  expect(Object.keys(v5)).toHaveLength(38);
  expect(v5["NOTICE.txt"]).toBe(
    readFileSync(dir + "NOTICE-v5-supplement.txt", "utf8").replaceAll(
      "\r\n",
      "\n",
    ),
  );
  const v4 = JSON.parse(
    gunzipSync(readFileSync(dir + "targeted-coverage-v4.json.gz"), {
      maxOutputLength: 512 * 1024,
    }),
  ).files;
  const v3 = JSON.parse(
    gunzipSync(
      Buffer.concat(
        [0, 1, 2, 3].map((i) =>
          readFileSync(dir + "august-november-2026.v3.json.gz.part-0" + i),
        ),
      ),
      { maxOutputLength: 25 * 1024 * 1024 },
    ),
  ).files;
  const [base, preceding, added] = [v3, v4, v5].map((f) =>
    JSON.parse(f["index.json"]),
  );
  const roster = new Map(base.players.map((p) => [p.id, p]));
  expect(roster.size).toBe(399);
  expect(added.games).toHaveLength(126);
  expect(
    added.players.every(
      (p) => JSON.stringify(p) === JSON.stringify(roster.get(p.id)),
    ),
  ).toBe(true);
  const IDs = new Set(),
    counts = new Map();
  for (const game of [...base.games, ...preceding.games, ...added.games]) {
    expect(IDs.has(game.id)).toBe(false);
    IDs.add(game.id);
    for (const player of game.players) {
      expect(roster.has(player)).toBe(true);
      counts.set(player, (counts.get(player) || 0) + 1);
    }
  }
  expect(IDs.size).toBe(10268);
  expect([...counts.values()].reduce((a, b) => a + b, 0)).toBe(13776);
  expect([...counts.values()].filter((n) => n >= 50)).toHaveLength(103);
  expect([...counts.values()].filter((n) => n >= 100)).toHaveLength(13);
  expect(
    [
      "5000017",
      "1503014",
      "46616543",
      "5008123",
      "5091756",
      "13708694",
      "8608059",
      "2020009",
      "14100010",
      "12401137",
    ].map((id) => counts.get(id)),
  ).toEqual([90, 100, 74, 75, 75, 99, 75, 151, 75, 75]);
});
