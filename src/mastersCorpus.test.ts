import { describe, expect, it } from "vitest";
import {
  buildOpeningMatcher,
  canonicalGameFingerprint,
  isExactPgnDate,
  shardEventGames,
  stripThirdPartyAnnotations,
  verifyAndNormalizeScore,
} from "../scripts/corpusUtils.mjs";
import openings from "./openings.json";

describe("Safe 1,000s-of-games corpus ingestion utilities", () => {
  it("strips third-party comments, recursive variations, and NAGs while keeping factual moves", () => {
    const annotated = `[Event "Open Broadcast"]
[White "Player A"]
[Black "Player B"]
[Result "1-0"]

1. e4! {copyrighted prose comment} e5 $1 (1... c5 {nested (sub-variation) note} 2. Nf3) 2. Nf3?! Nc6 3. Bb5 ; trailing comment
3... a6 1-0`;

    const cleaned = stripThirdPartyAnnotations(annotated);
    expect(cleaned).not.toContain("copyrighted");
    expect(cleaned).not.toContain("nested");
    expect(cleaned).not.toContain("$1");
    expect(cleaned).not.toContain("!");

    const verified = verifyAndNormalizeScore(annotated, "1-0");
    expect(verified.plies).toBe(6);
    expect(verified.ucis).toEqual([
      "e2e4",
      "e7e5",
      "g1f3",
      "b8c6",
      "f1b5",
      "a7a6",
    ]);

    const matchOpening = buildOpeningMatcher(openings);
    const matched = matchOpening(verified.fens);
    expect(matched?.eco).toBe("C70");
  });

  it("validates civil dates and preserves distinct games with identical moves", () => {
    expect(isExactPgnDate("2024.02.29")).toBe(true);
    expect(isExactPgnDate("2026.02.29")).toBe(false);
    expect(isExactPgnDate("2024.02.??")).toBe(false);
    const headers = {
      WhiteFideId: "123",
      BlackFideId: "456",
      Date: "2024.02.29",
      Event: "Fixture",
      Round: "1",
    };
    const key = canonicalGameFingerprint(headers, "same-moves");
    expect(
      canonicalGameFingerprint({ ...headers, White: "Alias" }, "same-moves"),
    ).toBe(key);
    for (const variation of [
      { Round: "2" },
      { Date: "2024.03.01" },
      { BlackFideId: "789" },
    ])
      expect(
        canonicalGameFingerprint({ ...headers, ...variation }, "same-moves"),
      ).not.toBe(key);
  });

  it("deduplicates canonical move hashes and splits large events into bounded static shards", () => {
    const a = verifyAndNormalizeScore("1. d4 d5 2. c4 e6 1/2-1/2", "1/2-1/2");
    const b = verifyAndNormalizeScore(
      "1. d4 {comment} d5 (1...Nf6) 2. c4! e6 1/2-1/2",
      "1/2-1/2",
    );
    expect(a.moveHash).toBe(b.moveHash);

    const entries = Array.from({ length: 5 }, (_, i) => ({
      metadata: { id: `g${i}`, event: "mega-open" },
      pgn: `1. e4 e5 *`,
    }));
    const { shards, games } = shardEventGames(entries, 2);
    expect(shards.size).toBe(3);
    expect(games.map((g) => g.shard)).toEqual([
      "mega-open-p1",
      "mega-open-p1",
      "mega-open-p2",
      "mega-open-p2",
      "mega-open-p3",
    ]);
  });
});
