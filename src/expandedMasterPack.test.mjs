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
