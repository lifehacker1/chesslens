import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { Chess } from "chess.js";

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const dir = process.argv[2] || "benchmarks/data/anand-editorial-v1";
const read = (name) => readFileSync(join(dir, name));
const json = (name) => JSON.parse(read(name));
const lines = (name) => read(name).toString().trim().split("\n").map(JSON.parse);
const keys = ["id", "ply", "fen", "uci", "playedSan", "phase", "legalCount"];
const ledger = json("provisional-reviews-v1.json");
const roster = JSON.parse(readFileSync("data/master-curation/editorial-roster-v1.json"));
assert.equal(ledger.sourceEdition, roster.sourceEdition || roster.edition);
const ids = roster.profiles.find((p) => p.playerId === "5000017").candidateIds.slice(0, 10);
assert.deepEqual(ledger.reviews.map((r) => r.gameId), ids);
assert.equal(ledger.reviewed, 10);
assert.equal(ledger.approved, 0);
assert.equal(ledger.deepEvidenceSha256, sha(read("deep-results.jsonl")));

const scores = new Map();
for (const [names, pin] of [
  [[0, 1, 2, 3].map((i) => "august-november-2026.v3.json.gz.part-0" + i), "1c842f0973248a661533e3a5e55d75d8353d65080df9f80c4a14b1b5f5a7f775"],
  [["targeted-coverage-v4.json.gz"], "96e6a58ca7634bf2fd6b10ef4d72244a3d4c025f94b49a92970ad15e32564230"],
]) {
  const bytes = Buffer.concat(names.map((name) => readFileSync("data/masters-pilot/" + name)));
  assert.equal(sha(bytes), pin);
  const files = JSON.parse(gunzipSync(bytes, { maxOutputLength: 25 * 1024 * 1024 })).files;
  const index = JSON.parse(files["index.json"]);
  assert.equal(index.license, "CC BY-SA 4.0");
  for (const g of index.games.filter((g) => ids.includes(g.id))) {
    assert(!scores.has(g.id));
    const pgn = JSON.parse(files["events/" + (g.shard || g.event) + ".json"])[g.id];
    const board = new Chess();
    board.loadPgn(pgn);
    const history = board.history({ verbose: true });
    const headers = board.getHeaders();
    assert.equal(history.length, g.plies);
    assert.equal(headers.Result, g.result);
    const side = headers.WhiteFideId === "5000017" ? "w" : "b";
    assert.equal(side === "w" ? headers.WhiteFideId : headers.BlackFideId, "5000017");
    scores.set(g.id, { g, pgn, history, side });
  }
}
assert.equal(scores.size, 10);
function checkBatch(positions, results, expectedCount) {
  assert.equal(positions.length, expectedCount);
  assert.equal(results.length, expectedCount);
  assert.equal(new Set(positions.map((p) => p.id + ":" + p.ply)).size, expectedCount);
  let pvPlies = 0, missing = 0;
  for (const [i, p] of positions.entries()) {
    const row = results[i];
    for (const k of keys) assert.equal(row[k], p[k]);
    const score = scores.get(p.id);
    assert(score, p.id);
    const played = score.history[p.ply];
    // FEN from the independent python replay includes the midpoint for
    // every double pawn push, even when no en-passant capture is legal.
    const supplied = p.fen.split(" ");
    const canonical = played.before.split(" ");
    if (supplied[3] !== canonical[3]) {
      assert.equal(canonical[3], "-");
      const prior = score.history[p.ply - 1];
      assert(prior && prior.piece === "p" && prior.from[0] === prior.to[0]);
      assert.equal(Math.abs(Number(prior.from[1]) - Number(prior.to[1])), 2);
      assert.equal(supplied[3], prior.from[0] + (Number(prior.from[1]) + Number(prior.to[1])) / 2);
      assert.equal(new Chess(p.fen).fen(), played.before);
      supplied[3] = canonical[3];
    }
    assert.deepEqual(supplied, canonical, p.id + ":" + p.ply);
    assert.equal(played.lan, p.uci);
    assert.equal(played.san, p.playedSan);
    assert.equal(played.color, score.side);
    assert.equal(new Chess(p.fen).moves().length, p.legalCount);
    for (const [name, ev] of [["best", row.best], ["recorded", row.recorded]]) {
      const board = new Chess(p.fen);
      assert(board.move(ev.best));
      board.undo();
      if (name === "recorded") assert.equal(ev.best, p.uci);
      if (ev.kind === "missing") {
        assert.equal(ev.score, null);
        assert.equal(ev.depth, null);
        assert.deepEqual(ev.pv, []);
        missing++;
      } else {
        assert(["cp", "mate"].includes(ev.kind));
        assert(Number.isInteger(ev.score) && ev.depth > 0);
        assert.equal(ev.pv[0], ev.best);
        for (const move of ev.pv) {
          assert(board.move(move));
          pvPlies++;
        }
      }
    }
  }
  return { pvPlies, missing };
}
const shallow = lines("screen-results.jsonl");
const deep = lines("deep-results.jsonl");
assert.deepEqual(checkBatch(json("screen-positions.json"), shallow, 87), {pvPlies:2451,missing:3});
assert.deepEqual(checkBatch(json("deep-positions.json"), deep, 20), {pvPlies:875,missing:0});
for (const review of ledger.reviews) {
  const { g, pgn } = scores.get(review.gameId);
  assert.equal(review.sourceScoreSha256, sha(pgn));
  assert.equal(review.source, g.source);
  assert.equal(review.sourceLicense, "CC BY-SA 4.0");
  assert.equal(review.date, g.date);
  assert.equal(review.event, g.eventName);
  assert.equal(review.result, g.result);
  assert.equal(review.playerFideId, "5000017");
  assert.equal(review.sourceEdition, ledger.sourceEdition);
  assert.equal(review.reviewStatus, "provisional_reviewed_not_approved");
  const evidence = deep.filter((r) => r.id === review.gameId);
  assert.equal(evidence.length, 2);
  const row = evidence.find((r) => r.ply === review.ply);
  assert(row);
  assert.equal(review.fen, row.fen);
  assert.equal(review.playedUci, row.uci);
  assert.equal(review.playedSan, row.playedSan);
  assert.equal(review.engineRootUci, row.best.best);
  assert.equal(review.engineRootSan, new Chess(row.fen).move(row.best.best).san);
  assert.equal(review.engineRootCP, row.best.score);
  assert.equal(review.engineRecordedCP, row.recorded.score);
  assert.equal(review.engineAlternativeIfDifferent, row.best.best === row.uci ? null : row.best.best);
  assert.deepEqual(Object.keys(review.scores).sort(), ["decisionQuality", "historicalSignificance", "instructionalClarity"]);
  assert(Object.values(review.scores).every((n) => Number.isInteger(n) && n >= 0 && n <= 2));
  for (const key of ["takeaway", "secondaryPointReview", "historicalScoreNote", "approvalBlocker", "reviewer"]) {
    assert(typeof review[key] === "string" && review[key].length > 0);
  }
}
console.log("10 archived source scores; 87 shallow/20 deep positions; 3 explicit shallow missing scores; 3326 legal PV plies; 10 provisional reviews; 0 approved");
