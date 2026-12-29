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
