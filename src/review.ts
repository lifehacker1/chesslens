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
export const REVIEW_MODEL = "chesslens-expected-score-v4";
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
  if (!sameEngine || (comparable && expectedPoints(after, white) < 0.45))
    return false;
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
  // Require saved PV continuation evidence at comparable depth.
  if (!continuation?.length) return false;
  const alternatives =
    before.lines?.filter(
      (candidate) => candidate.depth === before.depth && candidate.best !== uci,
    ) || [];
  if (
    alternatives.length
      ? alternatives.every(
          (candidate) => expectedPoints(candidate, white) > 0.88,
        )
      : expectedPoints(before, white) > 0.88
  )
    return false;
  try {
    const board = new Chess(context.move.before);
    const offered = board.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    });
    const initialGain = offered.captured ? pieceValues[offered.captured] : 0;

    // Path A: Accepted sacrifice on the first reply in the saved PV (including
    // cross-board captures of another friendly non-pawn piece left en prise).
    const probeAccepted = new Chess(board.fen());
    const reply = continuation[0];
    const taken = probeAccepted.move({
      from: reply.slice(0, 2),
      to: reply.slice(2, 4),
      promotion: reply[4],
    });
    if (taken.captured && taken.captured !== "p") {
      if (taken.to === offered.to && offered.piece === "p") return false;
      let cost = pieceValues[taken.captured] - initialGain;
      // Discount immediate material recovery on the very next ply, or after an
      // intervening check (3-ply PV inspection).
      if (continuation[1]) {
        const recovery = probeAccepted.move({
          from: continuation[1].slice(0, 2),
          to: continuation[1].slice(2, 4),
          promotion: continuation[1][4],
        });
        if (recovery.captured) cost -= pieceValues[recovery.captured];
        else if (
          probeAccepted.inCheck() &&
          continuation[2] &&
          continuation[3]
        ) {
          probeAccepted.move({
            from: continuation[2].slice(0, 2),
            to: continuation[2].slice(2, 4),
            promotion: continuation[2][4],
          });
          const delayed = probeAccepted.move({
            from: continuation[3].slice(0, 2),
            to: continuation[3].slice(2, 4),
            promotion: continuation[3][4],
          });
          if (delayed.captured && delayed.to === taken.to) {
            cost -= pieceValues[delayed.captured];
          }
        }
      }
      if (cost >= 2) return true;
    }

    // Path B: Declined sacrifice — the played non-pawn move (or cross-board
    // counter-blow) leaves a friendly non-pawn piece legally capturable for >= 2
    // net points, yet the engine's saved PV declines capturing it because
    // acceptance is tactically refuted.
    // A legal capture alone does not establish a tactical sacrifice.
    // Look for concrete evidence that accepting loses immediately or scores
    // substantially worse than the best defence at the same search depth.
    if (!comparable) return false;
    for (const san of board.moves()) {
      if (!san.includes("x")) continue;
      const probe = new Chess(board.fen());
      const cap = probe.move(san);
      if (
        !cap.captured ||
        cap.captured === "p" ||
        cap.lan === reply ||
        cap.lan === after.best
      )
        continue;
      const investment = pieceValues[cap.captured] - initialGain;
      if (investment < 2) continue;
      const replies = probe.moves();
      if (replies.some((m) => m.endsWith("#"))) return true;
      const captureLine = after.lines?.find(
        (l) =>
          l.depth === after.depth &&
          l.best === cap.lan &&
          l.pv?.[0] === cap.lan &&
          l.pv[1],
      );
      if (
        !captureLine?.pv ||
        expectedPoints(captureLine, white) - expectedPoints(after, white) < 0.15
      )
        continue;
      const answer = probe.move(captureLine.pv[1]);
      if (
        investment - (answer.captured ? pieceValues[answer.captured] : 0) >=
        2
      )
        return true;
    }
    return false;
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
