import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";

test("reviewed compressed expanded corpus has pinned bytes, attribution and a distinct 1,150-game catalogue", () => {
  const bytes = readFileSync("data/masters-pilot/november-2026.v1.json.gz");
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(
    "02e592fa1c73d1649ec3fff74369851c3923a1d6affb52386a591a036dd3179f",
  );
  const { schemaVersion, files } = JSON.parse(
    gunzipSync(bytes, { maxOutputLength: 5 * 1024 * 1024 }),
  );
  expect(schemaVersion).toBe(1);
  expect(Object.keys(files)).toHaveLength(50);
  expect(files["NOTICE.txt"]).toContain(
    "Creative Commons Attribution-ShareAlike 4.0",
  );
  const idx = JSON.parse(files["index.json"]);
  expect(idx.games).toHaveLength(1150);
  expect(new Set(idx.games.map((g) => g.id)).size).toBe(1150);
  expect(idx.players).toHaveLength(67);
  expect(idx.games.filter((g) => g.players.includes("1503014"))).toHaveLength(
    43,
  );
  expect(
    JSON.parse(readFileSync("public/data/masters/index.json", "utf8")).games,
  ).toHaveLength(100);
});

test("new collected edition preserves every earlier canonical ID and expands the verified roster", () => {
  const old = JSON.parse(
    gunzipSync(readFileSync("data/masters-pilot/november-2026.v1.json.gz"), {
      maxOutputLength: 5 * 1024 * 1024,
    }),
  );
  const bytes = readFileSync(
    "data/masters-pilot/august-november-2026.v2.json.gz",
  );
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(
    "cbef8589e728c1f0503ab0f06a81f8cb7d04dea13033c091a3d984ddbd24212f",
  );
  const { schemaVersion, files } = JSON.parse(
    gunzipSync(bytes, { maxOutputLength: 9 * 1024 * 1024 }),
  );
  expect(schemaVersion).toBe(1);
  expect(Object.keys(files)).toHaveLength(121);
  expect(files["NOTICE.txt"]).toBe(
    readFileSync("data/masters-pilot/NOTICE-v2.txt", "utf8").replaceAll(
      "\r\n",
      "\n",
    ),
  );
  const a = JSON.parse(old.files["index.json"]),
    b = JSON.parse(files["index.json"]);
  const ids = new Set(b.games.map((g) => g.id));
  expect(ids.size).toBe(3350);
  expect(b.games).toHaveLength(3350);
  expect(b.players).toHaveLength(174);
  expect(a.games.every((game) => ids.has(game.id))).toBe(true);
  const oldPlayerIds = new Set(b.players.map((p) => p.id));
  expect(a.players.every((p) => oldPlayerIds.has(p.id))).toBe(true);
  expect(b.games.filter((g) => g.players.includes("1503014"))).toHaveLength(55);
  expect(b.games.filter((g) => g.players.includes("5000017"))).toHaveLength(10);
  for (const [path, file] of Object.entries(files))
    if (path.startsWith("events/"))
      expect(Buffer.byteLength(file)).toBeLessThanOrEqual(150 * 1024);
});
