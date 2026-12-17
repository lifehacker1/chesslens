import type { AnalysisOptions } from "./engine";
import type { Evaluation } from "./game";
import type { PlaySession } from "./playStorage";

type Opponent = Pick<PlaySession, "strengthId" | "options">;

const forgiving = {
  casual: { candidates: 8, loss: 400 },
  club: { candidates: 4, loss: 90 },
} as const;

function policy({ strengthId }: Opponent) {
  return strengthId === "casual" || strengthId === "club"
    ? forgiving[strengthId]
    : undefined;
}

export function opponentSearchOptions(session: Opponent): AnalysisOptions {
  const level = policy(session);
  return level
    ? { ...session.options, multiPV: level.candidates }
    : session.options;
}

export function chooseOpponentMove(
  session: Opponent,
  turn: "w" | "b",
  evaluation: Evaluation,
  isLegal: (uci: string) => boolean,
) {
  const level = policy(session);
  // Keep a forced mate, an engine without ranked alternatives, and existing
  // games with no stored difficulty policy on the ordinary best-move path.
  if (!level || !isLegal(evaluation.best) || evaluation.mate != null)
    return evaluation.best;
  const sign = turn === "w" ? 1 : -1;
  const moves = (evaluation.lines ?? [])
    .filter((line) => {
      const loss = sign * (evaluation.cp - line.cp);
      return (
        !!line.best &&
        line.best !== evaluation.best &&
        line.depth === evaluation.depth &&
        line.mate == null &&
        Number.isFinite(loss) &&
        loss > 0 &&
        loss <= level.loss &&
        isLegal(line.best)
      );
    })
    .sort((a, b) => sign * (a.cp - b.cp));
  // This is a deliberate weaker choice, not a shorter best-move search.
  return moves[0]?.best ?? evaluation.best;
}
