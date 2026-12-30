import type { assessmentOverview } from "./assessmentOverviewModel";
import type { DisplayScorecardTrack } from "./scorecardTracks";

export type TrainingDestination =
  "practice" | "middlegames" | "endgames" | "championship" | "master";
export type AssessmentSnapshot = ReturnType<typeof assessmentOverview>;

type Stage = {
  id: string;
  title: string;
  goal: string;
  tracks: readonly DisplayScorecardTrack[];
  practice: readonly { label: string; destination: TrainingDestination }[];
};

/** These are curriculum stages, never rankings or unlocked abilities. */
export const trainingStages: readonly Stage[] = [
  {
    id: "club",
    title: "1. Club fundamentals",
    goal: "Recognise threats and respond safely before calculating deeper lines.",
    tracks: ["check-evasion-v1"],
    practice: [{ label: "Practise tactics", destination: "practice" }],
  },
  {
    id: "advanced",
    title: "2. Advanced decisions",
    goal: "Plan around pawn structures, piece activity and the transition into endings.",
    tracks: ["rook-v1"],
    practice: [
      { label: "Study middlegames", destination: "middlegames" },
      { label: "Study endgames", destination: "endgames" },
    ],
  },
  {
    id: "tournament",
    title: "3. Tournament play",
    goal: "Convert wins, defend draws and manage time against engine resistance.",
    tracks: ["conversion", "defence"],
    practice: [
      { label: "Practise championship games", destination: "championship" },
    ],
  },
  {
    id: "master",
    title: "4. Master study",
    goal: "Study grandmaster decisions, then rehearse a connected game under time pressure.",
    tracks: [],
    practice: [
      { label: "Study grandmaster games", destination: "master" },
      { label: "Choose a championship rehearsal", destination: "championship" },
    ],
  },
];

/** Finish an active check ahead of a due check, then follow curriculum order.
 * A missing or invalid record never proves readiness. Delayed checks use the
 * existing validated scorecard clock. All stages remain freely accessible.
 */
export function nextPathwayAssessment(snapshot: AssessmentSnapshot) {
  const ordered = trainingStages.flatMap((stage) =>
    stage.tracks.flatMap((track) =>
      snapshot.rows.filter((row) => row.track === track),
    ),
  );
  return ordered.reduce<(typeof ordered)[number] | undefined>(
    (best, row) => (row.priority > (best?.priority ?? 0) ? row : best),
    undefined,
  )?.track;
}
