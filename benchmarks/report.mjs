import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { Chess } from "chess.js";
import { classifyReview, compareMove, expectedAccuracy, REVIEW_MODEL } from "../src/review.ts";

const method = "https://lichess.org/page/accuracy";
const limit = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const oneDecimal = (value) => Math.round(value * 10) / 10;
const sides = ["w", "b"];

// Use the measured initial position and the same White-relative position scores
// as the ChessLens calculation. Mate evaluations carry a signed cp sentinel.
// Formula and window alignment: lichess-org/lila AccuracyPercent.gameAccuracy.
export function lichessAccuracy(evals, moves) {
  if (evals.length !== moves.length + 1 || moves.length < 2 ||
      Array.from(evals).some((e) => !Number.isFinite(e?.cp))) return null;
  const win = evals.map(({cp, mate}) => {
    const capped = mate == null ? limit(cp, -1000, 1000) : Math.sign(cp) * 1000;
    return 100 / (1 + Math.exp(-0.00368208 * capped));
  });
  const size = limit(Math.floor(moves.length / 10), 2, 8);
  const samples = {w: [], b: []};
  for (const [i, move] of moves.entries()) {
    // Repeat the first complete window for moves before the window fills.
    const start = Math.max(0, i + 2 - size);
    const window = win.slice(start, start + size);
    const mean = window.reduce((a, b) => a + b, 0) / window.length;
    const variance = window.reduce((a, b) => a + (b - mean) ** 2, 0) / window.length;
    const weight = limit(Math.sqrt(variance), 0.5, 12);
    const drop = (win[i] - win[i + 1]) * (move.color === "w" ? 1 : -1);
    const score = drop <= 0 ? 100 : limit(
      103.1668100711649 * Math.exp(-0.04354415386753951 * drop) - 3.166924740191411 + 1,
      0, 100);
    samples[move.color].push({score, weight});
  }
  return Object.fromEntries(sides.map((side) => {
    const rows = samples[side];
    const harmonic = rows.length / rows.reduce((n, {score}) => n + 1 / Math.max(score, 1), 0);
    const weighted = rows.reduce((n, {score, weight}) => n + score * weight, 0) /
      rows.reduce((n, row) => n + row.weight, 0);
    return [side, oneDecimal((harmonic + weighted) / 2)];
  }));
}

function scoreMoves(moves, evaluations) {
  return moves.map((move, index) => {
    const before = evaluations[index], after = evaluations[index + 1];
    const previous = evaluations[index - 1];
    if (!before || !after || (index > 0 && !previous)) return null;
    const white = move.color === "w";
    return {
      label: classifyReview(before, after, move.lan, white, {move, previous}),
      loss: compareMove(before, after, white, move.lan).loss,
    };
  });
}

function accuracy(moves, rows, evals) {
  if (!rows.length || rows.some((r) => !r)) return null;
  const chesslens = Object.fromEntries(sides.map((side) =>
    [side, expectedAccuracy(rows.flatMap((r, i) => moves[i].color === side ? [r.loss] : []))]));
  return {chesslens, lichess: lichessAccuracy(evals, moves)};
}

function analyseGame(game, groups) {
  const board = new Chess();
  board.loadPgn(game.pgn);
  const moves = board.history({verbose: true});
  if (!moves.length) throw new Error(`Game ${game.id} has no moves`);
  const lite = scoreMoves(moves, game.lite);
  if (lite.some((r) => !r)) throw new Error(`Game ${game.id} has incomplete Lite analysis`);
  const full = scoreMoves(moves, game.full ?? []);
  const group = groups[game.group] ??= {
    games: 0, comparedMoves: 0, labelsDiffer: 0, bestMovesDiffer: 0, examples: [],
  };
  group.games++;
  const targets = game.targetedPlies ? new Set(game.targetedPlies) : null;
  for (const [i, row] of full.entries()) {
    if (!row || (targets && !targets.has(i + 1))) continue;
    group.comparedMoves++;
    const liteBest = game.lite[i].best, fullBest = game.full[i].best;
    if (liteBest !== fullBest) group.bestMovesDiffer++;
    if (lite[i].label === row.label) continue;
    group.labelsDiffer++;
    const move = moves[i];
    group.examples.push({
      gameId: game.id, ply: i + 1,
      move: move.before.split(" ")[5] + (move.color === "w" ? ". " : "... ") + move.san,
      fen: move.before, liteLabel: lite[i].label, fullLabel: row.label,
      lossGapPoints: oneDecimal(Math.abs(lite[i].loss - row.loss) * 100),
      liteBest, fullBest,
    });
  }
  return {id: game.id, ratingBand: game.ratingBand, group: game.group, plies: moves.length,
    lite: accuracy(moves, lite, game.lite), full: accuracy(moves, full, game.full)};
}

export function summarize({games, scope}) {
  if (!["pilot", "development", "holdout"].includes(scope)) throw new Error("Invalid benchmark scope");
  const groups = {};
  const rows = games.map((game) => {
    if ((game.split === "holdout") !== (scope === "holdout") ||
        (game.group === "holdout") !== (scope === "holdout") ||
        (scope === "pilot" && !game.pilot)) throw new Error(`Game ${game.id} is outside ${scope}`);
    return analyseGame(game, groups);
  });
  for (const group of Object.values(groups)) {
    group.examples.sort((a,b) => b.lossGapPoints - a.lossGapPoints);
    group.examples = group.examples.slice(0, 5);
  }
  return {scope, scoring: REVIEW_MODEL, baseline: method, gameCount: rows.length, groups, games: rows};
}

const escape = (v) => String(v).replace(/[&<>"']/g,
  (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const pair = (score) => score ? `${score.w ?? "—"} / ${score.b ?? "—"}` : "—";
const cell = (value) => `<td>${escape(value)}</td>`;
function table(headers, rows) {
  return `<div class="scroll"><table><thead><tr>${headers.map((h) => `<th>${escape(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map(cell).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function render(report) {
  const rows = report.games.map((g) => [g.id, g.ratingBand, g.plies, pair(g.lite.chesslens), pair(g.lite.lichess),
    pair(g.full?.chesslens), pair(g.full?.lichess)]);
  const sections = Object.entries(report.groups).map(([name, group]) => {
    const examples = group.examples.map((r) => [r.gameId,r.move,r.liteLabel,r.fullLabel,r.lossGapPoints]);
    return `<h3>${escape(name)}</h3><p>${group.games} games · ${group.comparedMoves} comparable moves ·
      ${group.labelsDiffer} label differences · ${group.bestMovesDiffer} best-move differences</p>
      ${examples.length ? table(["Game", "Move", "Lite label", "Full label", "Loss gap (points)"], examples) : ""}`;
  });
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ChessLens benchmark</title><style>
  :root{color-scheme:dark}body{max-width:72rem;margin:2rem auto;padding:0 1rem;background:#12181e;color:#edf2f0;font:1rem/1.5 system-ui}
  h2{margin-top:2rem}h3{text-transform:capitalize}.scroll{overflow:auto}table{border-collapse:collapse;width:100%}
  th,td{padding:.45rem .65rem;border-bottom:1px solid #46505a;white-space:nowrap;text-align:left}a{color:#83e6bc}
  </style><main><h1>ChessLens benchmark</h1><p>${escape(report.scope)} · ${report.gameCount} games · ${escape(report.scoring)}</p>
  <h2>Game accuracy</h2><p>Scores show White / Black. A dash indicates insufficient coverage for a whole-game score.
  Both methods use the stored engine evaluations. The <a href="${method}">Lichess accuracy method</a> supplies the comparison formula.</p>
  ${table(["Game", "Rating band", "Plies", "Lite · ChessLens", "Lite · Lichess", "Full · ChessLens", "Full · Lichess"], rows)}
  <h2>Engine disagreements</h2><p>Label counts use the ChessLens classifier. Examples have the largest differences in expected-score loss.
  Targeted positions were selected for investigation and can have higher disagreement rates.</p>${sections.join("")}</main></html>\n`;
}

export async function writeReport({games, outputDir, scope}) {
  const report = summarize({games, scope});
  const htmlPath = join(outputDir, "report.html"), jsonPath = join(outputDir, "report.json");
  await mkdir(outputDir, {recursive:true});
  for (const [path, content] of [[htmlPath, render(report)], [jsonPath, JSON.stringify(report,null,2) + "\n"]]) {
    const temporary = path + "." + randomUUID() + ".tmp";
    await writeFile(temporary, content);
    await rename(temporary, path);
  }
  return {htmlPath, jsonPath};
}
