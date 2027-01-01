import type { TimedAssessmentTrack } from "./scorecardTracks";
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
export const defenceForms = [
  {
    stage: "before",
    id: "scorecard-philidor-v1-before",
    fen: "3k4/8/1r6/3K4/3P4/8/8/7R b - - 0 1",
  },
  {
    stage: "after",
    id: "scorecard-philidor-v1-after",
    fen: "4k3/8/2r5/4K3/4P3/8/8/7R b - - 0 1",
  },
] as const;
export type DefenceForm = (typeof defenceForms)[number];
export type TimedForm = ConversionForm | DefenceForm;
export const timedForms = {
  conversion: conversionForms,
  defence: defenceForms,
};

export function timedAssessmentTrack(
  source?: PlayPracticeSource,
): TimedAssessmentTrack | undefined {
  if (source?.kind !== "endgame") return undefined;
  for (const track of ["conversion", "defence"] as const)
    if (
      timedForms[track].some(
        (f) => f.id === source.lessonId && f.fen === source.fen,
      )
    )
      return track;
}

export function isConversionSource(source?: PlayPracticeSource) {
  return timedAssessmentTrack(source) === "conversion";
}
export function newConversion(form: ConversionForm): PlaySession {
  return newTimedAssessment("conversion", form);
}
export function newDefence(form: DefenceForm): PlaySession {
  return newTimedAssessment("defence", form);
}
export function newTimedAssessment(
  track: TimedAssessmentTrack,
  form: TimedForm,
): PlaySession {
  const defence = track === "defence";
  const session = newPlaySession(
    form.fen,
    defence ? "b" : "w",
    undefined,
    300000,
    0,
    "master",
    {
      engine: builtinEngine,
      sessionType: "position-practice",
      practiceSource: {
        kind: "endgame",
        label:
          (defence ? "Philidor defence · " : "Lucena conversion · ") +
          form.stage,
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
  return timedOutcome("conversion", form, session);
}
export function defenceOutcome(form: DefenceForm, session: PlaySession | null) {
  return timedOutcome("defence", form, session);
}
export function timedOutcome(
  track: TimedAssessmentTrack,
  form: TimedForm,
  session: PlaySession | null,
) {
  if (!session) return "Not started";
  const defence = track === "defence";
  const o = session.options;
  if (
    session.id !== form.id ||
    session.startingFen !== form.fen ||
    session.side !== (defence ? "b" : "w") ||
    (defence &&
      (!!session.priorMoves?.length ||
        !!session.priorFen ||
        !!session.source)) ||
    session.practiceSource?.kind !== "endgame" ||
    session.practiceSource.lessonId !== form.id ||
    timedAssessmentTrack(session.practiceSource) !== track ||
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
    return session.result === "1/2-1/2"
      ? defence
        ? "Clock draw · not held"
        : "Clock draw · not converted"
      : session.result === (defence ? "0-1" : "1-0")
        ? defence
          ? "Opponent flagged · not held"
          : "Opponent flagged · not converted"
        : "Time expired";
  if (session.endedBy === "resign") return "Resigned";
  if (defence && session.endedBy === "draw") return "Draw agreed · not held";
  try {
    const board = playBoard(session);
    if (defence) {
      if (session.result === "1/2-1/2" && board.isDraw())
        return "Held · board draw";
      if (
        board.isCheckmate() &&
        board.turn() === "w" &&
        session.result === "0-1"
      )
        return "Held · checkmate win";
      if (
        board.isCheckmate() &&
        board.turn() === "b" &&
        session.result === "1-0"
      )
        return "Not held · checkmated";
      return "Invalid assessment record";
    }
    if (session.result === "1-0" && board.isCheckmate() && board.turn() === "b")
      return "Converted";
    return session.result === "1/2-1/2" ? "Draw" : "Not converted";
  } catch {
    return "Invalid assessment record";
  }
}
