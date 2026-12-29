import { builtinEngine } from "./engine";
import {
  newPlaySession,
  playBoard,
  type PlaySession,
  type PlayPracticeSource,
} from "./playStorage";

export const conversionForms = [
  {
    stage: "before",
    id: "scorecard-lucena-v1-before",
    fen: "3K4/3P1k2/8/8/8/8/r7/6R1 w - - 0 1",
  },
  {
    stage: "after",
    id: "scorecard-lucena-v1-after",
    fen: "4K3/4P1k1/8/8/8/8/5r2/7R w - - 0 1",
  },
] as const;
export type ConversionForm = (typeof conversionForms)[number];

export function isConversionSource(source?: PlayPracticeSource) {
  return (
    source?.kind === "endgame" &&
    conversionForms.some(
      (f) => f.id === source.lessonId && f.fen === source.fen,
    )
  );
}

export function newConversion(form: ConversionForm): PlaySession {
  const session = newPlaySession(
    form.fen,
    "w",
    undefined,
    300000,
    0,
    "master",
    {
      engine: builtinEngine,
      sessionType: "position-practice",
      practiceSource: {
        kind: "endgame",
        label: "Lucena conversion · " + form.stage,
        lessonId: form.id,
        fen: form.fen,
      },
    },
  );
  return {
    ...session,
    id: form.id,
    clock: { ...session.clock!, startedAt: null },
  };
}

export function conversionOutcome(
  form: ConversionForm,
  session: PlaySession | null,
) {
  if (!session) return "Not started";
  const o = session.options;
  if (
    session.id !== form.id ||
    session.startingFen !== form.fen ||
    session.side !== "w" ||
    session.practiceSource?.kind !== "endgame" ||
    session.practiceSource.lessonId !== form.id ||
    !isConversionSource(session.practiceSource) ||
    session.clock?.initialMs !== 300000 ||
    (session.clock.incrementMs ?? 0) !== 0 ||
    session.targetElo !== undefined ||
    o.engine.id !== builtinEngine.id ||
    o.engine.url !== builtinEngine.url ||
    o.depth !== 12 ||
    o.movetime !== 2000 ||
    o.hash !== 16 ||
    o.multiPV !== 1 ||
    o.cpuMode !== "single" ||
    o.useCache !== false
  )
    return "Invalid assessment record";
  if (session.status === "in-progress") return "In progress";
  if (session.status === "abandoned") return "Abandoned";
  if (session.endedBy === "timeout")
    return session.result === "1-0"
      ? "Opponent flagged · not converted"
      : "Time expired";
  if (session.endedBy === "resign") return "Resigned";
  try {
    const board = playBoard(session);
    if (session.result === "1-0" && board.isCheckmate() && board.turn() === "b")
      return "Converted";
    return session.result === "1/2-1/2" ? "Draw" : "Not converted";
  } catch {
    return "Invalid assessment record";
  }
}
