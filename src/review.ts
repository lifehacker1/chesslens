import { Chess, type Move } from "chess.js";
import type { Evaluation, Grade } from "./game";
import { pieceValues } from "./material.ts";
export interface ReviewContext {
  move: Move;
  previous?: Evaluation;
}
/** Transparent fixed-strength estimate; not Chess.com's rating-trained model. */
export function expectedPoints(evaluation: Evaluation, white = true) {
  const whitePoints =
    evaluation.mate !== undefined
      ? evaluation.cp >= 0
        ? 1
        : 0
      : 1 /
        (1 + Math.exp(-Math.max(-10000, Math.min(10000, evaluation.cp)) / 250));
  return white ? whitePoints : 1 - whitePoints;
}
export const REVIEW_MODEL = "chesslens-expected-score-v3";
/** Compare alternatives from the same search before falling back to two searches. */
export function compareMove(
  before: Evaluation,
  after: Evaluation,
  white: boolean,
  uci?: string,
) {
  const candidate =
    uci &&
    before.lines?.find(
      (line) =>
        line.best === uci &&
        line.depth === before.depth &&
        Number.isFinite(line.cp) &&
        (!line.pv?.length || line.pv[0] === uci),
    );
  const best = !!uci && before.best === uci;
  const played = best ? before : candidate || after;
  const source = best
    ? "best-move"
    : candidate
      ? "same-position"
      : "position-pair";
  return {
    loss: Math.max(
      0,
      expectedPoints(before, white) - expectedPoints(played, white),
    ),
    source,
    depth:
      source === "position-pair"
        ? Math.min(before.depth, after.depth)
        : before.depth,
    depthGap:
      source === "position-pair" ? Math.abs(before.depth - after.depth) : 0,
    engineMismatch:
      source === "position-pair" &&
      !!before.engine &&
      !!after.engine &&
      before.engine !== after.engine,
    played,
  };
}
export function expectedPointLoss(
  before: Evaluation,
  after: Evaluation,
  white: boolean,
  uci?: string,
) {
  return compareMove(before, after, white, uci).loss;
}
export function expectedAccuracy(losses: number[]) {
  return losses.length
    ? Math.round(
        losses.reduce(
          (sum, loss) =>
            sum + 100 * Math.exp(-6 * Math.max(0, Math.min(1, loss))),
          0,
        ) / losses.length,
      )
    : null;
}
export function classifyExpectedLoss(value: number): Grade {
  return value <= 0.02
    ? "Excellent"
    : value <= 0.05
      ? "Good"
      : value <= 0.1
        ? "Inaccuracy"
        : value <= 0.2
          ? "Mistake"
          : "Blunder";
}
function verifiedSacrifice(
  before: Evaluation,
  after: Evaluation,
  uci: string,
  white: boolean,
  context: ReviewContext,
) {
  if (
    context.move.lan !== uci ||
    context.move.color !== (white ? "w" : "b") ||
    context.move.piece === "p"
  )
    return false;
  const comparison = compareMove(before, after, white, uci);
  if (
    expectedPoints(comparison.played, white) < 0.5 ||
    comparison.engineMismatch
  )
    return false;
  const sameEngine =
    !before.engine || !after.engine || before.engine === after.engine;
  const comparable = sameEngine && after.depth >= before.depth;
  if (comparable && expectedPoints(after, white) < 0.45) return false;
  const line =
    before.lines?.find(
      (candidate) =>
        candidate.depth === before.depth &&
        candidate.best === uci &&
        candidate.pv?.[0] === uci,
    ) ?? (before.best === uci && before.pv?.[0] === uci ? before : undefined);
  const continuation = line?.pv?.[1]
    ? line.pv.slice(1)
    : comparable && after.best && after.pv?.[0] === after.best
      ? after.pv
      : undefined;
  // Exclude replies elsewhere before building a board for every reviewed ply.
  if (!continuation?.length || continuation[0].slice(2, 4) !== context.move.to)
    return false;
  const alternatives =
    before.lines?.filter(
      (candidate) => candidate.depth === before.depth && candidate.best !== uci,
    ) || [];
  if (
    alternatives.length
      ? alternatives.every(
          (candidate) => expectedPoints(candidate, white) > 0.85,
        )
      : expectedPoints(before, white) > 0.85
  )
    return false;
  try {
    const board = new Chess(context.move.before);
    const offered = board.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    });
    if (offered.piece === "p") return false;
    const reply = continuation[0];
    const taken = board.move({
      from: reply.slice(0, 2),
      to: reply.slice(2, 4),
      promotion: reply[4],
    });
    if (taken.to !== offered.to || !taken.captured) return false;
    let cost =
      pieceValues[taken.captured] -
      (offered.captured ? pieceValues[offered.captured] : 0);
    // Discount immediate material recovery, including a capture elsewhere.
    if (continuation[1]) {
      const recovery = board.move(continuation[1]);
      if (recovery.captured) cost -= pieceValues[recovery.captured];
    }
    return cost >= 2;
  } catch {
    return false;
  }
}
export function classifyReview(
  before: Evaluation,
  after: Evaluation,
  uci: string,
  white: boolean,
  context?: ReviewContext,
): Grade {
  const comparison = compareMove(before, after, white, uci);
  const played = comparison.played;
  const delta = comparison.loss,
    best = before.best === uci;
  if (
    context &&
    delta <= 0.02 &&
    verifiedSacrifice(before, after, uci, white, context)
  )
    return "Brilliant";
  if (best) {
    const runners =
      before.lines?.filter(
        (line) => line.depth === before.depth && line.best !== uci,
      ) || [];
    if (context && runners.length && expectedPoints(played, white) >= 0.5) {
      const second = Math.max(
        ...runners.map((line) => expectedPoints(line, white)),
      );
      const top = expectedPoints(before, white);
      if (top >= 0.5 && second < 0.45 && top - second >= 0.15) return "Great";
    }
    return "Best";
  }
  const previous = context?.previous;
  if (
    previous &&
    delta >= 0.1 &&
    !comparison.engineMismatch &&
    comparison.depthGap <= 2 &&
    Math.abs(previous.depth - before.depth) <= 2 &&
    (!previous.engine || !before.engine || previous.engine === before.engine)
  ) {
    const prior = expectedPoints(previous, white),
      chance = expectedPoints(before, white),
      outcome = expectedPoints(played, white);
    const missedWin =
      prior <= 0.6 && chance >= 0.75 && outcome <= 0.55 && outcome >= 0.25;
    const missedSave =
      prior <= 0.25 && chance >= 0.45 && chance <= 0.6 && outcome <= 0.25;
    if (missedWin || missedSave) return "Miss";
  }
  return classifyExpectedLoss(delta);
}
