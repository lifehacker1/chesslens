import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

test("first Anand review batch is source-pinned, legally replayed and provisional", () => {
  const root = "benchmarks/data/anand-editorial-v1";
  const sums = readFileSync(root + "/SHA256SUMS", "utf8")
    .trim()
    .split("\n");
  expect(sums).toHaveLength(11);
  for (const line of sums) {
    const [sha, path] = line.split("  ");
    expect(
      createHash("sha256")
        .update(readFileSync(resolve(root, path)))
        .digest("hex"),
    ).toBe(sha);
  }
  const run = spawnSync(
    process.execPath,
    ["benchmarks/verify-anand-editorial.mjs"],
    {
      encoding: "utf8",
    },
  );
  expect(run.status, run.stderr).toBe(0);
  expect(run.stdout).toContain("10 provisional reviews; 0 approved");
}, 30000);
