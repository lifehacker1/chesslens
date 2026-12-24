import { Chess } from "chess.js";
import { analyse, defaultOptions } from "./engine";
import { compareMove } from "./review";
import type { Evaluation } from "./game";

// Use the same player perspective and same-search preference as Game Review.
export function assessDecision(
  fen: string,
  uci: string,
  before: Evaluation,
  after: Evaluation,
) {
  const board = new Chess(fen);
  const move = board.move(uci);
  const { loss, depth } = compareMove(
    before,
    after,
    move.color === "w",
    move.lan,
  );
  const reply =
    after.best &&
    board.moves({ verbose: true }).find((m) => m.lan === after.best)?.san;
  return { accepted: loss <= 0.02, loss, depth, san: move.san, reply };
}

export async function checkDecision(
  fen: string,
  uci: string,
  signal: AbortSignal,
) {
  const board = new Chess(fen);
  board.move(uci);
  const scores: Evaluation[] = [];
  const terminal = board.isGameOver();
  await analyse(
    terminal ? [fen] : [fen, board.fen()],
    (index, result) => {
      scores[index] = result;
    },
    signal,
    { ...defaultOptions, cpuMode: "single", useCache: false },
  );
  if (terminal) {
    const won = board.isCheckmate();
    scores[1] = {
      cp: won ? (board.turn() === "w" ? -10000 : 10000) : 0,
      best: "",
      depth: scores[0].depth,
      ...(won ? { mate: 0 } : {}),
    };
  }
  if (!scores[0] || !scores[1]) throw Error("Incomplete analysis");
  return assessDecision(fen, uci, scores[0], scores[1]);
}
