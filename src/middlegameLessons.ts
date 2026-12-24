import { Chess } from "chess.js";

export type MiddlegameModule = "structures" | "activity" | "attack";

export const middlegameModules: readonly {
  id: "all" | MiddlegameModule;
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "structures", label: "Structures" },
  { id: "activity", label: "Activity" },
  { id: "attack", label: "Attack" },
];

export interface MiddlegameLesson {
  id: string;
  module: MiddlegameModule;
  moduleLabel: string;
  name: string;
  fen: string;
  text: string;
  answer: string;
  alternates?: string[];
  continuation?: string[];
  hint: string;
  refutations?: Record<string, string>;
}

export const middlegameLessons: readonly MiddlegameLesson[] = [
  {
    id: "iqp-break",
    module: "structures",
    moduleLabel: "Pawn structures",
    name: "Isolated queen’s pawn · Central d5 break",
    fen: "r2q1rk1/1b1nbppp/p3pn2/6B1/3P4/2NQ1N2/PPB2PPP/3RR1K1 w - - 0 1",
    text: "An isolated d4-pawn can become a target in an endgame, so its owner seeks dynamic middlegame play. Advance d4–d5 to open central lines and unleash the c2–d3 battery against h7.",
    answer: "d4d5",
    continuation: ["e6d5", "c3d5", "b7d5", "g5f6"],
    hint: "Push the isolated d-pawn to d5, then recapture with the knight and remove the f6 defender.",
    refutations: {
      f3e5: "Ne5 allows Black to trade minor pieces without opening the b1–h7 diagonal. Liquidate the d4-pawn directly with d4–d5.",
    },
  },
  {
    id: "iqp-blockade",
    module: "structures",
    moduleLabel: "Pawn structures",
    name: "Blockading the IQP · Anchor on d5",
    fen: "r2q1rk1/pb2bppp/1p2pn2/8/3P4/2NB1N2/PP2QPPP/R1B2RK1 b - - 0 1",
    text: "Playing against an isolated queen’s pawn starts by controlling the square directly in front of it. Plant your knight firmly on the d5 blockade square and recapture actively if White trades.",
    answer: "f6d5",
    continuation: ["c3d5", "d8d5"],
    hint: "Occupy d5 with your knight so the d4-pawn cannot advance.",
  },
  {
    id: "minority-attack",
    module: "structures",
    moduleLabel: "Pawn structures",
    name: "Minority attack · Carlsbad b4–b5 break",
    fen: "r2q1rk1/pp2bppp/2p2n2/3p4/1P1P4/P1NBPN2/4QPPP/1R3RK1 w - - 0 1",
    text: "In the Carlsbad pawn structure, White uses fewer queenside pawns to fracture Black’s c6–d5 chain. Strike c6 with b4–b5 and recapture dynamically to leave Black with weak dark squares and an isolated pawn.",
    answer: "b4b5",
    continuation: ["c6b5", "d3b5"],
    hint: "Push b4–b5 to challenge c6, then recapture on b5 with your bishop.",
  },
  {
    id: "closed-flank-storm",
    module: "structures",
    moduleLabel: "Pawn structures",
    name: "Closed centre · Kingside f5 pawn break",
    fen: "r1bqnrk1/pp1n1pbp/3p2p1/2pPp3/2P1P3/2N1BN2/PP1QBPPP/R4RK1 b - - 0 1",
    text: "When central pawn chains interlock (White d5–e4 vs. Black d6–e5), play shifts to the wing where your pawn chain points. Launch the thematic King’s Indian break at the base of White’s e4 chain.",
    answer: "f7f5",
    continuation: ["e4f5", "g6f5"],
    hint: "Challenge e4 at its base with …f5, then recapture toward the centre with …gxf5.",
  },
  {
    id: "outpost-knight",
    module: "activity",
    moduleLabel: "Piece activity",
    name: "Outposts · Good knight vs. bad bishop",
    fen: "r2q1bk1/p4rpp/3p4/1pp1p3/2P1P3/2N2P2/PP1Q2PP/R4RK1 w - - 0 1",
    text: "Black’s pawns on c5, d6, and e5 are fixed on dark squares, trapping the f8-bishop and leaving a permanent light-square hole on d5. Anchor your knight on d5 where no enemy pawn or bishop can ever challenge it.",
    answer: "c3d5",
    hint: "Jump your knight into the unassailable d5 outpost.",
  },
  {
    id: "bishop-pair",
    module: "activity",
    moduleLabel: "Piece activity",
    name: "The bishop pair · Open long diagonals",
    fen: "r2q1rk1/pp3ppp/1np1pn2/3p4/3PP3/2B5/PPB1QPPP/R4RK1 w - - 0 1",
    text: "Two bishops thrive on open diagonals against two knights. Advance e4–e5 to drive the defending knight away from f6, then align your queen and bishop battery toward h7.",
    answer: "e4e5",
    continuation: ["f6d7", "e2d3"],
    hint: "Push e5 to evict the f6-knight, then slide your queen to d3 to form a mating battery.",
  },
  {
    id: "rook-seventh",
    module: "activity",
    moduleLabel: "Piece activity",
    name: "Open files · Seventh-rank invasion",
    fen: "1r1q1rk1/p3bppp/4pn2/3p4/3P4/2R1BN2/PP1Q1PPP/2R3K1 w - - 0 1",
    text: "Control of an open file only pays off when a rook penetrates into the opponent’s camp. Invade the seventh rank on c7 to attack both the bishop and the queenside pawns simultaneously.",
    answer: "c3c7",
    continuation: ["e7d6", "c7a7"],
    hint: "Enter on c7 with your rook, then harvest the a7-pawn when the bishop steps away.",
  },
  {
    id: "worst-piece",
    module: "activity",
    moduleLabel: "Piece activity",
    name: "Improve your worst-placed piece",
    fen: "r2q1rk1/p3bppp/2p1pn2/1p1p4/N2P4/4PN2/PP2BPPP/R2Q1RK1 w - - 0 1",
    text: "When no tactical combination exists, locate your least active piece and bring it to a stronger square. Rescue the rim knight on a4 by planting it on the c5 outpost, and recapture with the d-pawn to clamp c6.",
    answer: "a4c5",
    continuation: ["e7c5", "d4c5"],
    hint: "Bring the knight off the a4 rim onto c5.",
  },
  {
    id: "hook-pawn",
    module: "attack",
    moduleLabel: "Attack & prophylaxis",
    name: "Opposite-side castling · Hook-pawn break",
    fen: "r1bq1rk1/ppp1npbp/3p1np1/4p3/2PPP2P/2N1BP2/PP1Q2P1/2KR1BNR w - - 0 1",
    text: "With kings castled on opposite wings, pawn storms aim to pry open files. Black’s g6-pawn is a ‘hook’—strike it with h4–h5, and push g2–g4 with tempo if Black captures.",
    answer: "h4h5",
    continuation: ["f6h5", "g2g4"],
    hint: "Challenge the g6 hook with h5, then gain space and tempo with g4.",
  },
  {
    id: "central-king",
    module: "attack",
    moduleLabel: "Attack & prophylaxis",
    name: "Punish an uncastled central king",
    fen: "r1bqk2r/ppp2ppp/2n5/3np3/2B5/2N2N2/PPPP1PPP/R1BQR1K1 w kq - 0 1",
    text: "When your rook already commands the e-file and the opponent’s king remains on e8, open the centre immediately. Capture on e5 to exploit the pin and follow up with a rook check.",
    answer: "f3e5",
    continuation: ["c6e5", "e1e5"],
    hint: "Capture the e5-pawn with your knight, then take back with Rxe5+.",
  },
  {
    id: "prophylaxis",
    module: "attack",
    moduleLabel: "Attack & prophylaxis",
    name: "Prophylaxis · Deny the opponent’s plan",
    fen: "2rq1rk1/1p2bppp/p1n1pn2/3p4/3P1B2/2NBPN2/PP1Q1PPP/2R2RK1 w - - 0 1",
    text: "Before launching your own plan, ask what your opponent wants next. Black just played …a6 to prepare …Nb4 and trade off your prized attacking bishop on d3. Play the pawn move that permanently denies b4 without retreating.",
    answer: "a2a3",
    hint: "Control b4 with a pawn move so …Nb4 is impossible.",
    refutations: {
      d3b1: "Retreating the bishop concedes activity voluntarily. Keep the bishop on d3 and stop …Nb4 with a2–a3.",
    },
  },
  {
    id: "simplify-endgame",
    module: "attack",
    moduleLabel: "Attack & prophylaxis",
    name: "Transition · Simplify into a won endgame",
    fen: "1r1q2k1/5pp1/1Q2p2p/P7/8/4P1P1/5P1P/2R3K1 w - - 0 1",
    text: "Queens give the defending side perpetual-check and counterattack chances. With an outside passed a-pawn and safe kings, trade queens immediately and push your passer before Black’s king can react.",
    answer: "b6d8",
    continuation: ["b8d8", "a5a6"],
    hint: "Exchange queens on d8 with check, then advance the outside passed a-pawn.",
  },
];

export const middlegameProgressKey = "chesslens-middlegames-v1";

export function isMiddlegameProgress(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= middlegameLessons.length &&
    value.every(
      (id) =>
        typeof id === "string" && middlegameLessons.some((l) => l.id === id),
    )
  );
}

export function solvesMiddlegameLesson(
  lesson: MiddlegameLesson,
  uciMove: string,
): boolean {
  try {
    const board = new Chess(lesson.fen);
    board.move({
      from: uciMove.slice(0, 2),
      to: uciMove.slice(2, 4),
      promotion: uciMove[4],
    });
    return [lesson.answer, ...(lesson.alternates ?? [])].includes(uciMove);
  } catch {
    return false;
  }
}
