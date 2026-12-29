import { coachPointId, type CoachCompletion } from "./coachProgress";
import { masterGames } from "./masterGames";

const modules = [
  { title: "Najdorf opening plans", games: ["anand-gao-najdorf-2026"] },
  {
    title: "Check evasion",
    games: ["anand-nie-blitz-2026", "erigaisi-anand-blitz-2026"],
  },
  {
    title: "Calculation and counterattack",
    games: ["aronian-anand-wijk-2013"],
  },
  { title: "Passed-pawn play", games: ["anand-petrov-passed-pawn-2026"] },
] as const;

// Explicitly curated study order; games played by Anand's opponents are not
// automatically selected just because their score includes his name.
export const anandModules = modules.map(({ title, games }) => ({
  title,
  decisions: games.flatMap((gameId) => {
    const game = masterGames.find((g) => g.id === gameId);
    if (!game) throw new Error("Missing Anand coaching game: " + gameId);
    return game.turningPoints.map((point, pointIdx) => ({
      gameId,
      pointIdx,
      pointId: coachPointId(gameId, point.ply),
      label: game.title,
      module: title,
    }));
  }),
}));

export function anandProgress(history: readonly CoachCompletion[]) {
  const scores = { unseen: 0, revealed: 1, assisted: 2, solved: 3 } as const;
  type Status = keyof typeof scores;
  const byPoint = new Map<string, Status>();
  for (const event of history) {
    const prior = byPoint.get(event.pointId) ?? "unseen";
    if (scores[event.outcome] > scores[prior])
      byPoint.set(event.pointId, event.outcome);
  }
  const decisions = anandModules.flatMap(({ decisions }) =>
    decisions.map((decision) => ({
      ...decision,
      status: byPoint.get(decision.pointId) ?? ("unseen" as Status),
    })),
  );
  const count = (status: Status) =>
    decisions.filter((d) => d.status === status).length;
  return {
    decisions,
    total: decisions.length,
    solved: count("solved"),
    assisted: count("assisted"),
    revealed: count("revealed"),
    // Prefer a new decision; revisit known answers/hinted solves afterwards.
    next:
      decisions.find((d) => d.status === "unseen") ??
      decisions.find((d) => d.status !== "solved"),
  };
}
