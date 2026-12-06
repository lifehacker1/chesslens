import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { cachedEvaluation, positionKey } from "./cache.mjs";
import { flaggedPlies, selectGames } from "./selection.mjs";

test("resume keeps completed searches across failures and preserves repetition history", async () => {
  const results = new URL("./results/", import.meta.url);
  await mkdir(results, { recursive: true });
  const dir = await mkdtemp(fileURLToPath(new URL("checkpoint-test-", results)));
  try {
    const key = positionKey("lite", "start", []);
    const repeated = positionKey("lite", "start", ["g1f3", "g8f6", "f3g1", "f6g8"]);
    assert.notEqual(key, repeated);
    assert.notEqual(key, positionKey("full", "start", []));
    const value = { cp: 15, depth: 12 };
    assert.deepEqual(await cachedEvaluation(dir, key, () => value), { value, reused: false });
    await assert.rejects(cachedEvaluation(dir, repeated, () => { throw Error("interrupted"); }), /interrupted/);
    assert.deepEqual(await cachedEvaluation(dir, key, assert.fail), { value, reused: true });
    assert.deepEqual(await cachedEvaluation(dir, repeated, () => value), { value, reused: false });
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("pilot and development keep the final validation games untouched", () => {
  const rows = ["holdout", "development", "development", "development"].map((split, i) => (
    { id: i, split, pilot: i === 1, ratingBand: "mid" }
  ));
  assert.deepEqual(selectGames(rows, "pilot").map(g => g.id), [1]);
  assert.deepEqual(selectGames(rows, "development").map(g => g.group), ["pilot", "representative", "targeted"]);
  assert.deepEqual(selectGames(rows, "holdout").map(g => g.id), [0]);
  assert.deepEqual(flaggedPlies([{color:"w"}, {color:"b"}, {color:"w"}],
    [0, -100, 50, 500].map(cp => ({cp}))), [2, 1]);
});
