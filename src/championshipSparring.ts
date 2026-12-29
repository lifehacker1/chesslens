import { DEFAULT_POSITION } from "chess.js";
import type { PlayHandoff } from "./PlayGame";
import type { buildChampionshipPack } from "./championshipPack";

export const championshipFormats = [
  {
    id: "three-two",
    label: "Blitz 3+2",
    clock: "3+2",
    guidance: "Recognize tactical threats and make quick, safe decisions.",
  },
  {
    id: "fifteen-ten",
    label: "Rapid 15+10",
    clock: "15+10",
    guidance: "Compare candidate moves before committing to a plan.",
  },
  {
    id: "thirty",
    label: "Rapid 30+0",
    clock: "30+0",
    guidance: "Calculate deeper variations and manage the remaining time.",
  },
  {
    id: "sixty-thirty",
    label: "Classical 60+30",
    clock: "60+30",
    guidance:
      "Build a plan, calculate critical lines and budget time for the endgame.",
  },
] as const satisfies readonly {
  id: NonNullable<PlayHandoff["initialTimeControl"]>;
  label: string;
  clock: string;
  guidance: string;
}[];

export type ChampionshipFormatId = (typeof championshipFormats)[number]["id"];
export const isChampionshipFormatId = (
  value: unknown,
): value is ChampionshipFormatId =>
  championshipFormats.some((format) => format.id === value);

type Pack = ReturnType<typeof buildChampionshipPack>;
type Checkpoint = Pack["checkpoints"][number];

export function championshipSparringHandoff(
  pack: Pack,
  point: Checkpoint,
  format: ChampionshipFormatId,
): PlayHandoff {
  return {
    fen: point.fen,
    sessionType: "position-practice",
    initialTimeControl: format,
    preferredSide: point.recorded.color,
    priorFen: pack.game.fens[0],
    priorMoves: pack.game.moves
      .slice(0, point.ply)
      .map((move) => move.from + move.to + (move.promotion ?? "")),
    practiceSource: {
      kind: "championship",
      label: point.title,
      packId: pack.id,
      checkpointId: point.id,
    },
  };
}

// A scored excerpt can begin after move one; never describe it as a full game.
export function canPlayFullChampionshipGame(pack: Pack) {
  return pack.game.fens[0] === DEFAULT_POSITION;
}

export function championshipFullGameHandoff(
  pack: Pack,
  returnPoint: Checkpoint,
  format: ChampionshipFormatId,
): PlayHandoff {
  if (!canPlayFullChampionshipGame(pack))
    throw Error("This championship score does not start at move one.");
  // The checkpoint is the return anchor, not the starting chess position.
  // Start a fresh independent practice game with no historical moves.
  return {
    fen: pack.game.fens[0],
    sessionType: "position-practice",
    initialTimeControl: format,
    preferredSide: returnPoint.recorded.color,
    practiceSource: {
      kind: "championship",
      label: `Full-game practice · ${pack.title}`,
      packId: pack.id,
      checkpointId: returnPoint.id,
    },
  };
}
