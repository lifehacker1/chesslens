import { Chess } from "chess.js";

/** Scores are centipawns from the root mover's perspective, at one search budget.
 * The adapter must flag any mating score instead of converting it to centipawns. */
export type StyleCandidate = {
  uci: string;
  cp: number;
  mate?: number;
  affinity: number;
};

export type StyleCase = {
  gameId: string;
  fen: string;
  played: string;
  candidates: readonly StyleCandidate[];
};

export function scoreStyleCase(input: StyleCase, maxLoss: number) {
  if (!Number.isFinite(maxLoss) || maxLoss < 0)
    throw Error("A finite, non-negative loss budget is required.");
  const legal = new Set(
    new Chess(input.fen)
      .moves({ verbose: true })
      .map((move) => move.from + move.to + (move.promotion ?? "")),
  );
  if (!input.gameId || !legal.has(input.played))
    throw Error("Invalid recorded move.");
  const distinct = new Set<string>();
  for (const c of input.candidates) {
    if (
      !legal.has(c.uci) ||
      distinct.has(c.uci) ||
      !Number.isFinite(c.cp) ||
      !Number.isFinite(c.affinity) ||
      (c.mate !== undefined && (!Number.isInteger(c.mate) || c.mate === 0))
    )
      throw Error("Invalid candidate line.");
    distinct.add(c.uci);
  }
  const baseline = input.candidates[0];
  if (!baseline) throw Error("Missing ranked engine candidates.");
  if (
    input.candidates.every((c) => c.mate === undefined) &&
    input.candidates.some((c) => c.cp > baseline.cp)
  )
    throw Error("The engine's best candidate must be first.");

  // No reranking of forcing mate positions, even if another move looks stylistic.
  const eligible = input.candidates.some((c) => c.mate !== undefined)
    ? [baseline]
    : input.candidates.filter((c) => baseline.cp - c.cp <= maxLoss);
  const chosen = eligible.reduce(
    (best, c) => (c.affinity > best.affinity ? c : best),
    baseline,
  );
  return {
    baseline: baseline.uci,
    chosen: chosen.uci,
    comparable: eligible.length > 1,
    coverage: eligible.some((c) => c.uci === input.played),
    loss: baseline.cp - chosen.cp,
  };
}

/** Evaluation only. Input must be separately sourced and held out by whole game. */
export function compareStyle(cases: readonly StyleCase[], maxLoss: number) {
  const byGame = new Map<
    string,
    { positions: number; baselineHits: number; styleHits: number }
  >();
  const positions = new Set<string>();
  let covered = 0,
    excluded = 0,
    totalLoss = 0;
  for (const input of cases) {
    const root = new Chess(input.fen).fen().split(" ").slice(0, 4).join(" ");
    if (positions.has(root)) throw Error("Duplicate benchmark position.");
    positions.add(root);
    const result = scoreStyleCase(input, maxLoss);
    if (!result.comparable) {
      excluded++;
      continue;
    }
    covered += Number(result.coverage);
    totalLoss += result.loss;
    const game = byGame.get(input.gameId) ?? {
      positions: 0,
      baselineHits: 0,
      styleHits: 0,
    };
    game.positions++;
    game.baselineHits += Number(result.baseline === input.played);
    game.styleHits += Number(result.chosen === input.played);
    byGame.set(input.gameId, game);
  }
  const games = Array.from(byGame, ([id, value]) => ({ id, ...value }));
  const comparable = cases.length - excluded;
  return {
    positions: cases.length,
    comparable,
    covered,
    excluded,
    games,
    baselineHits: games.reduce((total, g) => total + g.baselineHits, 0),
    styleHits: games.reduce((total, g) => total + g.styleHits, 0),
    meanCpLoss: comparable ? totalLoss / comparable : null,
  };
}
