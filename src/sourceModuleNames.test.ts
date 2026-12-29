import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("portable module names", () => {
  it("keeps source module stems unique without relying on case or extension", () => {
    const names = readdirSync(new URL(".", import.meta.url), {
      recursive: true,
      encoding: "utf8",
    })
      .filter((name) => /\.(tsx?|jsx?)$/i.test(name))
      .sort();
    const seen = new Map<string, string>();
    const collisions: string[] = [];
    for (const name of names) {
      const stem = name
        .replace(/\\/g, "/")
        .replace(/\.(tsx?|jsx?)$/i, "")
        .toLowerCase();
      const previous = seen.get(stem);
      if (previous) collisions.push(`${previous} / ${name}`);
      seen.set(stem, name);
    }
    expect(collisions).toEqual([]);
  });
});
