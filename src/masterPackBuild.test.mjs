import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";

test("builds deterministic immutable pack and separate date/player group indexes; conflicts leave pointer untouched", () => {
  const output = mkdtempSync(join(tmpdir(), "chesslens-packs-"));
  const build = () =>
    execFileSync(
      process.execPath,
      [
        "scripts/prepare-master-packs.mjs",
        "--source=" + resolve("public/data/masters"),
        "--output=" + output,
      ],
      { stdio: "pipe" },
    );
  const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
  try {
    build();
    const latest = join(output, "latest.json");
    const before = readFileSync(latest);
    const pointer = JSON.parse(before);
    const root = join(output, "versions", pointer.version);
    const manifestBytes = readFileSync(join(root, "manifest.json"));
    expect(manifestBytes.length).toBe(pointer.manifest.bytes);
    expect(sha(manifestBytes)).toBe(pointer.manifest.sha256);
    const manifest = JSON.parse(manifestBytes);
    expect(manifest.version).toBe(pointer.version);
    expect(manifest.gameCount).toBe(100);
    expect(manifest.playerCount).toBe(20);
    for (const ref of [
      manifest.index,
      manifest.groups,
      manifest.notice,
      ...manifest.shards,
    ]) {
      const bytes = readFileSync(join(root, ref.path));
      expect(bytes.length).toBe(ref.bytes);
      expect(sha(bytes)).toBe(ref.sha256);
    }
    const { games } = JSON.parse(readFileSync(join(root, manifest.index.path)));
    const groups = JSON.parse(readFileSync(join(root, manifest.groups.path)));
    const byId = new Map(games.map((g) => [g.id, g]));
    expect(groups.month["2026-11"]).toHaveLength(100);
    for (const [player, ids] of Object.entries(groups.player)) {
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every((id) => byId.get(id).players.includes(player))).toBe(
        true,
      );
      expect(ids.map((id) => byId.get(id).date)).toEqual(
        ids
          .map((id) => byId.get(id).date)
          .sort()
          .reverse(),
      );
    }
    build();
    expect(readFileSync(latest)).toEqual(before);
    writeFileSync(join(root, manifest.shards[0].path), "{}");
    expect(() => build()).toThrow();
    expect(readFileSync(latest)).toEqual(before);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}, 30000);
