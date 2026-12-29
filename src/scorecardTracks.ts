import { scorecardPairs } from "./scorecardPositions";
import { checkEvasionPairs } from "./checkEvasionPositions";
import { coachPointId } from "./coachProgress";

export type ScorecardTrack = "rook-v1" | "check-evasion-v1";
type Position = {
  fen: string;
  accepted: readonly string[];
  rationale: string;
  source?: string;
};
type Pair = {
  id: string;
  objective: string;
  before: Position;
  after: Position;
};
export const isScorecardTrack = (v: unknown): v is ScorecardTrack =>
  v === "rook-v1" || v === "check-evasion-v1";
export const assessmentTracks = [
  { id: "rook-v1", label: "Rook endings" },
  { id: "check-evasion-v1", label: "Check evasion" },
] as const;
export type TimedAssessmentTrack = "conversion" | "defence";
export type DisplayScorecardTrack = ScorecardTrack | TimedAssessmentTrack;
export const allAssessmentTracks = [
  ...assessmentTracks,
  { id: "conversion", label: "Conversion" },
  { id: "defence", label: "Rook defence" },
] as const;
export const defenseCoachPoints = [
  {
    gameId: "anand-nie-blitz-2026",
    pointId: coachPointId("anand-nie-blitz-2026", 42),
    label: "Anand vs Nie",
  },
  {
    gameId: "erigaisi-anand-blitz-2026",
    pointId: coachPointId("erigaisi-anand-blitz-2026", 31),
    label: "Erigaisi vs Anand",
  },
] as const;

export const assessmentDefinitions: Record<
  ScorecardTrack,
  { heading: string; pairs: readonly Pair[]; limitation: string }
> = {
  "rook-v1": {
    heading: "Rook endings: before and after",
    pairs: scorecardPairs,
    limitation:
      "This small pilot measures first decisions, not your rating or whether you can play out the whole ending.",
  },
  "check-evasion-v1": {
    heading: "Check evasion: before and after",
    pairs: checkEvasionPairs,
    limitation:
      "This small pilot compares first decisions across different positions. Engine-checked forms are not equal human-difficulty tests; scores do not establish a rating or prove a coaching effect.",
  },
};
export const stages = ["before", "after"] as const;
export function questionsForTrack(track: ScorecardTrack) {
  return stages.flatMap((stage) =>
    assessmentDefinitions[track].pairs.map((pair, index) => ({
      ...pair[stage],
      stage,
      objective: pair.objective,
      id: `${track}:${stage}-${index + 1}`,
      number: index + 1,
    })),
  );
}
