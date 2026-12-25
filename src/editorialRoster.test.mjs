import { createHash } from "node:crypto";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
const path = "data/master-curation/editorial-roster-v1.json";
test("frozen first cohort rebuilds exactly from the reviewed public score archive", () => {
  const temp = mkdtempSync(join(tmpdir(), "chesslens-editorial-"));
  try {
    const output = join(temp, "roster.json");
    const run = spawnSync(
      process.execPath,
      ["scripts/build-editorial-roster-v1.mjs", output],
      { encoding: "utf8" },
    );
    expect(run.status, run.stderr).toBe(0);
    const bytes = readFileSync(output);
    expect(bytes.equals(readFileSync(path))).toBe(true);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      createHash("sha256").update(readFileSync(path)).digest("hex"),
    );
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  // Rebuilds the pinned 10,142-score inventory in a child process.
}, 30000);
test("the ten-player queue is not reviewed/approved and keeps thin coverage and reserves visible", () => {
  const r = JSON.parse(readFileSync(path, "utf8"));
  expect(r.profiles.map((p) => p.playerId)).toEqual([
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
  ]);
  expect(r).toMatchObject({
    uniquePublicGames: 10142,
    formalGMProfiles: 399,
    candidateAssignments: 473,
    distinctCandidateGames: 453,
    reviewed: 0,
    approved: 0,
  });
  expect(r.profiles.find((p) => p.playerId === "46616543")).toMatchObject({
    collected: 23,
    additionalAppearancesFor50: 27,
    additionalAppearancesFor75: 52,
  });
  expect(r.profiles.find((p) => p.playerId === "5008123").reserveIds).toEqual(
    [],
  );
  for (const p of r.profiles) {
    expect(p.reviewStatus).toBe("pending");
    expect(p.approved).toBe(0);
    expect(p.reviewed).toBe(0);
    const all = [...p.candidateIds, ...p.reserveIds];
    expect(new Set(all).size).toBe(p.collected);
    expect(p.candidateIds.length).toBe(Math.min(50, p.collected));
    expect(Object.values(p.colors).reduce((a, b) => a + b, 0)).toBe(
      p.collected,
    );
    expect(Object.values(p.outcomes).reduce((a, b) => a + b, 0)).toBe(
      p.collected,
    );
    expect(Object.values(p.timeControls).reduce((a, b) => a + b, 0)).toBe(
      p.collected,
    );
    expect(Object.values(p.eventCounts).reduce((a, b) => a + b, 0)).toBe(
      p.collected,
    );
    expect(p.cohortOpponentsAbsent).not.toContain(p.playerId);
  }
  expect(r.profiles.reduce((n, p) => n + p.additionalAppearancesFor75, 0)).toBe(
    110,
  );
});
