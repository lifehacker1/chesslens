import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import {
  parseIndex,
  parseManifest,
  parsePointer,
  parseShard,
  planMasterPlayerPack,
  verifyBytes,
} from "./masterPack";

const version = "a".repeat(64);
const ref = (path: string, bytes = 50) => ({
  path,
  bytes,
  sha256: "b".repeat(64),
});
const pointer = { schemaVersion: 1, version, manifest: ref("manifest.json") };
const metadata = {
  schemaVersion: 1,
  version,
  compatibleCatalogueSchema: 1,
  license: "CC-BY-SA-4.0",
  ratingMonth: "2026-12",
  playerCount: 1,
  gameCount: 1,
  index: ref("index.json"),
  groups: ref("groups.json"),
  notice: ref("NOTICE.txt"),
  shards: [{ id: "event", gameCount: 1, ...ref("events/event.json") }],
};
const player = { id: "123", name: "Example, A", country: "IND", rating: 2500 };
const game = {
  id: "gameA",
  white: "A",
  black: "B",
  players: ["123"],
  event: "event",
  eventName: "Event",
  date: "2026-11-30",
  result: "1-0",
  source: "https://lichess.org/broadcast/example/round/id/gameA",
};
const catalogue = {
  ratingMonth: "2026-12",
  ratingSource: "https://ratings.fide.com",
  players: [player],
  games: [game],
};
const valid = {
  ...catalogue,
  ratingSource: "https://ratings.fide.com/top_lists.phtml",
};

describe("versioned master packs", () => {
  test("validates pointer, version, compatible schema, license and bounded immutable paths", () => {
    expect(parsePointer(pointer).version).toBe(version);
    expect(() => parsePointer({ ...pointer, version: "../other" })).toThrow();
    expect(() =>
      parsePointer({
        ...pointer,
        manifest: ref("https://elsewhere.example/manifest.json"),
      }),
    ).toThrow();
    expect(() =>
      parseManifest({ ...metadata, schemaVersion: 2 }, version),
    ).toThrow();
    expect(() =>
      parseManifest({ ...metadata, license: "unknown" }, version),
    ).toThrow();
    expect(() => parseManifest(metadata, "b".repeat(64))).toThrow();
    expect(() =>
      parseManifest(
        {
          ...metadata,
          shards: [
            {
              id: "event",
              gameCount: 1,
              ...ref("events/event.json", 150 * 1024 + 1),
            },
          ],
        },
        version,
      ),
    ).toThrow();
    expect(() =>
      parseManifest({ ...metadata, gameCount: 2 }, version),
    ).toThrow();
  });
  test("requires legal civil date shape, valid player references, source and exact shard membership", () => {
    const manifest = parseManifest(metadata, version);
    const index = parseIndex(valid, manifest);
    const release = { manifest, index };
    expect(parseShard({ gameA: "1. e4" }, release, "event")).toEqual({
      gameA: "1. e4",
    });
    expect(() => parseShard({ wrong: "1. e4" }, release, "event")).toThrow();
    expect(() =>
      parseShard({ gameA: "1. e4", other: "1. d4" }, release, "event"),
    ).toThrow();
    for (const change of [
      { date: "2026-11-31" },
      { players: ["unknown"] },
      { shard: "other" },
      { source: "https://invalid.example/" },
      { eco: {} },
      { plies: -1 },
    ]) {
      expect(() =>
        parseIndex({ ...valid, games: [{ ...game, ...change }] }, manifest),
      ).toThrow();
    }
    expect(() =>
      parseIndex({ ...valid, ratingSource: "javascript:alert(1)" }, manifest),
    ).toThrow();
  });
  test("player download plans count only the player's games and deduplicate shared score shards", () => {
    const manifest = parseManifest(
      {
        ...metadata,
        playerCount: 2,
        gameCount: 3,
        shards: [
          { id: "event", gameCount: 2, ...ref("events/event.json", 80) },
          { id: "second", gameCount: 1, ...ref("events/second.json", 90) },
        ],
      },
      version,
    );
    const index = parseIndex(
      {
        ...valid,
        players: [player, { ...player, id: "456", name: "Other, B" }],
        games: [
          { ...game, players: ["123", "456"] },
          { ...game, id: "gameB", date: "2026-10-22", players: ["123"] },
          {
            ...game,
            id: "gameC",
            date: "2026-10-22",
            players: ["456"],
            event: "second",
          },
        ],
      },
      manifest,
    );
    expect(planMasterPlayerPack({ manifest, index }, "123")).toEqual({
      playerId: "123",
      gameCount: 2,
      scoreBytes: 80,
      shardIds: ["event"],
    });
    expect(planMasterPlayerPack({ manifest, index }, "456")).toEqual({
      playerId: "456",
      gameCount: 2,
      scoreBytes: 170,
      shardIds: ["event", "second"],
    });
    expect(planMasterPlayerPack({ manifest, index }, "123", "2026-10")).toEqual(
      {
        playerId: "123",
        dateScope: "2026-10",
        gameCount: 1,
        scoreBytes: 80,
        shardIds: ["event"],
      },
    );
    expect(planMasterPlayerPack({ manifest, index }, "456", "2026-10")).toEqual(
      {
        playerId: "456",
        dateScope: "2026-10",
        gameCount: 1,
        scoreBytes: 90,
        shardIds: ["second"],
      },
    );
    expect(
      planMasterPlayerPack({ manifest, index }, "456", "2026").gameCount,
    ).toBe(2);
    for (const invalid of [
      "2026-13",
      "all",
      "../2026-10",
      "2025-01",
      "undated",
    ]) {
      expect(() =>
        planMasterPlayerPack({ manifest, index }, "123", invalid),
      ).toThrow();
    }
    expect(() => planMasterPlayerPack({ manifest, index }, "other")).toThrow();
  });
  test("verifies exact bytes and SHA-256, rejects same-size alteration and cancelled reads", async () => {
    const bytes = new TextEncoder().encode('{"ok":true}\n');
    const descriptor = {
      path: "index.json",
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
    const controller = new AbortController();
    expect(await verifyBytes(bytes, descriptor, controller.signal)).toEqual({
      ok: true,
    });
    const changed = bytes.slice();
    changed[changed.length - 1] = 32;
    await expect(
      verifyBytes(changed, descriptor, controller.signal),
    ).rejects.toThrow("checksum");
    await expect(
      verifyBytes(bytes.slice(1), descriptor, controller.signal),
    ).rejects.toThrow("byte count");
    controller.abort();
    await expect(
      verifyBytes(bytes, descriptor, controller.signal),
    ).rejects.toThrow();
  });
});
