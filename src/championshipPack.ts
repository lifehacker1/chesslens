import { parseGame } from "./game";
import { masterGames } from "./masterGames";
import pack from "./championshipPack.json";

export type TrainingPhase = "Opening" | "Middlegame" | "Endgame";
export const trainingPhases: readonly { id: TrainingPhase; label: string }[] = [
  { id: "Opening", label: "Opening" },
  { id: "Middlegame", label: "Middlegame" },
  { id: "Endgame", label: "Endgame" },
];

export function buildChampionshipPack() {
  const source = masterGames.find((game) => game.id === pack.gameId);
  if (!source) throw Error("Championship score is missing.");
  const game = parseGame(source.pgn);
  const ids = new Set<string>(),
    positions = new Set<string>();
  const checkpoints = pack.checkpoints.map((point, index) => {
    const phase = trainingPhases.find(({ id }) => id === point.phase)?.id;
    const move = game.moves[point.ply];
    const fen = game.fens[point.ply];
    const position = fen?.split(" ").slice(0, 4).join(" ");
    if (
      !phase ||
      !move ||
      !fen ||
      !position ||
      move.san !== point.move ||
      !point.title ||
      !point.prompt ||
      !point.explanation ||
      ids.has(point.id) ||
      positions.has(position) ||
      (index > 0 && pack.checkpoints[index - 1].ply >= point.ply)
    )
      throw Error("Invalid championship checkpoint: " + point.id);
    ids.add(point.id);
    positions.add(position);
    return {
      ...point,
      phase,
      fen,
      recorded: move,
      uci: move.from + move.to + (move.promotion ?? ""),
    };
  });
  if (
    pack.version !== 1 ||
    !source.source ||
    !trainingPhases.every(({ id }) => checkpoints.some((p) => p.phase === id))
  )
    throw Error("Invalid championship pack.");
  return { ...pack, checkpoints, source, game };
}
