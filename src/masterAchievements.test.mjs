import { expect, test } from "vitest";
import {
  getMasterAchievements,
  masterAchievementSource,
} from "./masterAchievements";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

test("selected achievements use exact verified identities, dated FIDE sources and no ability claims", () => {
  const source = masterAchievementSource;
  expect(source.schemaVersion).toBe(1);
  expect(source.profileCount).toBe(10);
  expect(source.profiles).toHaveLength(10);
  const base = JSON.parse(
    gunzipSync(
      Buffer.concat(
        [0, 1, 2, 3].map((i) =>
          readFileSync(
            "data/masters-pilot/august-november-2026.v3.json.gz.part-0" + i,
          ),
        ),
      ),
      { maxOutputLength: 25 * 1024 * 1024 },
    ),
  ).files;
  const roster = new Map(
    JSON.parse(base["index.json"]).players.map((p) => [p.id, p.name]),
  );
  const ids = new Set(),
    categories = new Set();
  let achievements = 0;
  for (const p of source.profiles) {
    expect(ids.has(p.playerId)).toBe(false);
    ids.add(p.playerId);
    expect(roster.get(p.playerId)).toBe(p.displayName);
    expect(p.fideProfileUrl).toBe(
      "https://ratings.fide.com/profile/" + p.playerId,
    );
    expect(p.strengthWeaknessClaims).toEqual([]);
    expect(p.playingStyleAssessment).toMatch(/^Not established/);
    const seen = new Set();
    for (const item of p.achievements) {
      expect(Number.isInteger(item.year)).toBe(true);
      expect(item.year).toBeGreaterThanOrEqual(1900);
      expect(item.year).toBeLessThanOrEqual(2026);
      expect(item.label.length).toBeGreaterThan(1);
      const url = new URL(item.sourceUrl);
      expect(url.protocol).toBe("https:");
      expect(
        url.hostname === "fide.com" || url.hostname.endsWith(".fide.com"),
      ).toBe(true);
      expect(url.username + url.password).toBe("");
      expect(seen.has(item.year + ":" + item.label)).toBe(false);
      seen.add(item.year + ":" + item.label);
      categories.add(item.category);
      achievements++;
    }
    const sorted = getMasterAchievements(p.playerId).achievements;
    expect(sorted.map((x) => x.year)).toEqual(
      [...sorted.map((x) => x.year)].sort((a, b) => b - a),
    );
  }
  expect(achievements).toBe(32);
  expect(categories.has("world-classical-title")).toBe(true);
  expect(categories.has("women-world-rapid-title")).toBe(true);
  expect(categories.has("team-event")).toBe(true);
  expect(getMasterAchievements("unverified")).toBeUndefined();
  expect(
    getMasterAchievements("5000017").achievements.find((x) => x.year === 2000)
      .detail,
  ).toMatch(/split-title/);
});
