import { Chess } from "chess.js";
import { parseGame } from "./game";
import { masterGames } from "./masterGames";
import original from "./championshipPack.json";
import additions from "./championshipGames.json";

type RawCheckpoint = {
  id: string;
  phase: string;
  ply: number;
  move: string;
  alternates?: string[];
  refutations?: Record<string, string>;
  title: string;
  prompt: string;
  explanation: string;
};

type RawPack = {
  version: number;
  match: string;
  id: string;
  gameId: string;
  title: string;
  difficulty: string;
  checkpoints: RawCheckpoint[];
};

export const championshipPacks: readonly RawPack[] = [original, ...additions];
export function isChampionshipId(value: unknown): value is string {
  return championshipPacks.some((item) => item.id === value);
}

export type TrainingPhase = "Opening" | "Middlegame" | "Endgame";
export const trainingPhases: readonly { id: TrainingPhase; label: string }[] = [
  { id: "Opening", label: "Opening" },
  { id: "Middlegame", label: "Middlegame" },
  { id: "Endgame", label: "Endgame" },
];

export function buildChampionshipPack(id = original.id) {
  const pack = championshipPacks.find((item) => item.id === id);
  if (!pack) throw Error("Unknown championship lesson.");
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
    const alternateUcis = (point.alternates ?? []).map((san) => {
      const probe = new Chess(fen);
      const parsed = probe.move(san);
      return parsed.from + parsed.to + (parsed.promotion ?? "");
    });
    const refutationUcis: Record<string, string> = {};
    for (const [san, reason] of Object.entries(point.refutations ?? {})) {
      const probe = new Chess(fen);
      const parsed = probe.move(san);
      refutationUcis[parsed.from + parsed.to + (parsed.promotion ?? "")] =
        reason;
    }
    ids.add(point.id);
    positions.add(position);
    return {
      ...point,
      phase,
      fen,
      recorded: move,
      uci: move.from + move.to + (move.promotion ?? ""),
      alternateUcis,
      refutationUcis,
    };
  });
  if (
    pack.version !== 1 ||
    !source.source ||
    !checkpoints.some((p) => p.phase === "Middlegame") ||
    checkpoints.length < 2
  )
    throw Error("Invalid championship pack.");
  return { ...pack, checkpoints, source, game };
}
