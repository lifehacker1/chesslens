import { Chess } from "chess.js";

export interface MasterTurningPoint {
  ply: number;
  fen: string;
  side: "w" | "b";
  moveNumber: number;
  solutionUci: string;
  alternateUcis?: string[];
  playedSan: string;
  prompt: string;
  hint: string;
  explanation: string;
}

export interface MasterGamePack {
  id: string;
  title: string;
  subtitle: string;
  year: number;
  side: "w" | "b";
  pgn: string;
  turningPoints: MasterTurningPoint[];
}

interface RawTurningPoint {
  ply: number;
  alternateUcis?: string[];
  prompt: string;
  hint: string;
  explanation: string;
}

interface RawMasterGame {
  id: string;
  title: string;
  subtitle: string;
  year: number;
  side: "w" | "b";
  white: string;
  black: string;
  event: string;
  result: string;
  startingFen?: string;
  sans: string[];
  points: RawTurningPoint[];
}

function buildMasterGame(raw: RawMasterGame): MasterGamePack {
  const replay = raw.startingFen ? new Chess(raw.startingFen) : new Chess();
  const fens: string[] = [replay.fen()];
  const verboseMoves = raw.sans.map((san) => {
    const move = replay.move(san);
    fens.push(replay.fen());
    return move;
  });

  replay.header(
    "Event",
    raw.event,
    "White",
    raw.white,
    "Black",
    raw.black,
    "Date",
    `${raw.year}.01.01`,
    "Result",
    raw.result,
  );

  const turningPoints: MasterTurningPoint[] = raw.points.map((pt) => {
    const m = verboseMoves[pt.ply];
    if (!m) {
      throw new Error(`Invalid turning point ply ${pt.ply} in ${raw.id}`);
    }
    return {
      ply: pt.ply,
      fen: fens[pt.ply],
      side: m.color,
      moveNumber: Math.floor(pt.ply / 2) + 1,
      solutionUci: m.from + m.to + (m.promotion || ""),
      alternateUcis: pt.alternateUcis,
      playedSan: m.san,
      prompt: pt.prompt,
      hint: pt.hint,
      explanation: pt.explanation,
    };
  });

  return {
    id: raw.id,
    title: raw.title,
    subtitle: raw.subtitle,
    year: raw.year,
    side: raw.side,
    pgn: replay.pgn(),
    turningPoints,
  };
}

const rawGames: RawMasterGame[] = [
  {
    id: "morphy-opera-1858",
    title: "Paul Morphy · Opera Game (1858)",
    subtitle: "Rapid development, pins & the classic queen sacrifice",
    year: 1858,
    side: "w",
    white: "Paul Morphy",
    black: "Duke Karl & Count Isouard",
    event: "Paris Opera House",
    result: "1-0",
    sans: [
      "e4",
      "e5",
      "Nf3",
      "d6",
      "d4",
      "Bg4",
      "dxe5",
      "Bxf3",
      "Qxf3",
      "dxe5",
      "Bc4",
      "Nf6",
      "Qb3",
      "Qe7",
      "Nc3",
      "c6",
      "Bg5",
      "b5",
      "Nxb5",
      "cxb5",
      "Bxb5+",
      "Nbd7",
      "O-O-O",
      "Rd8",
      "Rxd7",
      "Rxd7",
      "Rd1",
      "Qe6",
      "Bxd7+",
      "Nxd7",
      "Qb8+",
      "Nxb8",
      "Rd8#",
    ],
    points: [
      {
        ply: 18,
        prompt:
          "Black just pushed 9...b5 hoping to repel Morphy's bishop. How do you blow open the queenside?",
        hint: "Sacrifice a minor piece on b5 so your bishop enters with check and pins the queen's defenders.",
        explanation:
          "10. Nxb5! smashes Black's queenside shield. After 10...cxb5 11. Bxb5+, Black's king is trapped in the center under deadly cross-pins.",
      },
      {
        ply: 22,
        prompt:
          "Both d7 and f6 are pinned, and Black's king cannot castle. Bring another heavy piece into the attack!",
        hint: "Castle while activating a rook directly onto the open d-file.",
        explanation:
          "12. O-O-O! safeguards White's king and immediately aims the rook at the pinned d7-knight.",
      },
      {
        ply: 24,
        prompt:
          "Black defended d7 with 12...Rd8, leaving the h1-rook still on the sidelines. How do you keep maximum pressure without giving Black time to untangle?",
        hint: "Eliminate the d7 defender with an exchange sacrifice so your remaining rook takes over the d-file.",
        explanation:
          "13. Rxd7! removes a crucial defender and clears d1 so 14. Rd1 renews the pin with decisive force.",
      },
      {
        ply: 28,
        prompt:
          "Black played 14...Qe6 offering a queen trade. Find the move that keeps the attack lethal.",
        hint: "Capture on d7 with check to deflect the f6-knight away from d8.",
        explanation:
          "15. Bxd7+! forces 15...Nxd7, luring the last defender off d8 and setting up the famous finale.",
      },
      {
        ply: 30,
        prompt:
          "All pieces point at Black's back rank. Find Morphy's immortal finishing sacrifice!",
        hint: "Deflect the d7-knight onto the b8 corner square with your queen.",
        explanation:
          "16. Qb8+!! forces 16...Nxb8, stripping the d8 square of its final guard.",
      },
      {
        ply: 32,
        prompt: "Deliver the Opera Mate.",
        hint: "Use the open d-file and your g5-bishop to mate on the back rank.",
        explanation:
          "17. Rd8# — rook and bishop coordinate cleanly for checkmate.",
      },
    ],
  },
  {
    id: "tal-attack-1959",
    title: "Mikhail Tal · Riga Attack (1959)",
    subtitle: "Tal vs Smyslov, Candidates 1959 — fearless piece sacrifices",
    year: 1959,
    side: "w",
    white: "Mikhail Tal",
    black: "Vasily Smyslov",
    event: "Bled Candidates",
    result: "1-0",
    sans: [
      "e4",
      "c6",
      "d3",
      "d5",
      "Nd2",
      "e5",
      "Ngf3",
      "Nd7",
      "d4",
      "dxe4",
      "Nxe4",
      "exd4",
      "Qxd4",
      "Ngf6",
      "Bg5",
      "Be7",
      "O-O-O",
      "O-O",
      "Nd6",
      "Qa5",
      "Bc4",
      "b5",
      "Bd2",
      "Qa6",
      "Nf5",
      "Bd8",
      "Qh4",
      "bxc4",
      "Qg5",
      "Nh5",
      "Nh6+",
      "Kh8",
      "Qxh5",
      "Qxa2",
      "Bc3",
      "Nf6",
      "Qxf7",
      "Qa1+",
      "Kd2",
      "Rxf7",
      "Nxf7+",
      "Kg8",
      "Rxa1",
      "Kxf7",
      "Ne5+",
    ],
    points: [
      {
        ply: 18,
        prompt:
          "Both sides have castled on opposite wings. Plant an outpost knight deep in Black's camp!",
        hint: "Jump your e4-knight onto the weak d6 square where it cramps Black's bishop and rook.",
        explanation:
          "10. Nd6! seizes a dominant central outpost and disrupts Black's coordination.",
      },
      {
        ply: 26,
        prompt:
          "Black's pawn on b5 attacks your c4-bishop while 13...Bd8 defends f6. Ignore the bishop and swing your queen toward Black's king!",
        hint: "Shift the queen to the kingside h-file while leaving the c4-bishop en prise.",
        explanation:
          "14. Qh4! offers a full bishop on c4 to create immediate mating threats on g5 and g7.",
      },
      {
        ply: 28,
        prompt:
          "Smyslov accepted the sacrifice with 14...bxc4. Threaten instant checkmate on g7!",
        hint: "Step the queen closer to g7 so Black is forced to block with the knight.",
        explanation:
          "15. Qg5! threatens Qxg7#, forcing 15...Nh5 and walking into a tactical storm.",
      },
      {
        ply: 30,
        prompt:
          "Black played 15...Nh5 to cover g7, pinning their own f7-pawn. Unleash the double-threat knight check!",
        hint: "Check on h6 — the g7-pawn cannot recapture without exposing the h5-knight or king!",
        explanation:
          "16. Nh6+! forces 16...Kh8 (since 16...gxh6?? allows Qxh5), letting Tal regain the piece with 17. Qxh5 while keeping a raging attack.",
      },
      {
        ply: 36,
        prompt:
          "Black played 18...Nf6, contesting the long diagonal while eyeing a1+. Find Tal's thunderbolt queen sacrifice!",
        hint: "Capture on f7 with the queen — if Black takes on f7, Rxd8+ mates; if Qa1+ Kd2 Rxf7, a royal fork awaits!",
        explanation:
          "19. Qxf7!! — a stunning deflection! After 19...Qa1+ 20. Kd2 Rxf7 21. Nxf7+ Kg8 22. Rxa1, Tal emerges ahead in material and wins cleanly.",
      },
    ],
  },
  {
    id: "capablanca-endgame-1924",
    title: "José Capablanca · Endgame Clinic",
    subtitle: "Active king infiltration & rook endgame mastery",
    year: 1924,
    side: "w",
    white: "José Raúl Capablanca",
    black: "Savielly Tartakower",
    event: "New York International",
    result: "1-0",
    startingFen: "8/p4pk1/2p3p1/1p5p/3P1P1P/2P2KP1/P3R3/5r2 w - - 2 35",
    sans: [
      "Ke3",
      "Rc1",
      "Kd3",
      "Kf6",
      "Re5",
      "Rg1",
      "Rg5",
      "Ra1",
      "d5",
      "c5",
      "c4",
      "b4",
      "Kc2",
      "Rxa2+",
      "Kb1",
      "Re2",
      "d6",
    ],
    points: [
      {
        ply: 4,
        prompt:
          "Black's king is stepping toward f5. Activate your rook to cut off the 5th rank!",
        hint: "Place your rook on e5 so it controls the 5th rank and prepares to shield g3.",
        explanation:
          "37. Re5! seizes the 5th rank actively rather than retreating into passive pawn defense.",
      },
      {
        ply: 6,
        prompt:
          "Black attacked g3 with 37...Rg1. Defend g3 actively without giving up the 5th rank!",
        hint: "Slide the rook along the 5th rank to g5 where it guards g3 and restricts Black's king.",
        explanation:
          "38. Rg5! holds g3 from the front while keeping Black's f6-king boxed out.",
      },
      {
        ply: 8,
        prompt:
          "Black went pawn-hunting with 38...Ra1. Create a passed central pawn immediately!",
        hint: "Advance your d-pawn to challenge c6 and open lines for a passed pawn.",
        explanation:
          "39. d5! — in rook endgames, passed-pawn speed and activity outweigh a distant flank pawn.",
      },
      {
        ply: 16,
        prompt:
          "Black grabbed a2 and returned to e2 to stop promotion. Push your trump card closer to queening!",
        hint: "Advance the passed d-pawn to the 6th rank where it ties down Black's entire army.",
        explanation:
          "43. d6! — a 6th-rank passed pawn supported by an active rook paralyses Black's rook and king.",
      },
    ],
  },
  {
    id: "anderssen-immortal-1851",
    title: "Adolf Anderssen · Immortal Game (1851)",
    subtitle: "Sacrificing both rooks and the queen for a three-piece mate",
    year: 1851,
    side: "w",
    white: "Adolf Anderssen",
    black: "Lionel Kieseritzky",
    event: "London",
    result: "1-0",
    sans: [
      "e4",
      "e5",
      "f4",
      "exf4",
      "Bc4",
      "Qh4+",
      "Kf1",
      "b5",
      "Bxb5",
      "Nf6",
      "Nf3",
      "Qh6",
      "d3",
      "Nh5",
      "Nh4",
      "Qg5",
      "Nf5",
      "c6",
      "g4",
      "Nf6",
      "Rg1",
      "cxb5",
      "h4",
      "Qg6",
      "h5",
      "Qg5",
      "Qf3",
      "Ng8",
      "Bxf4",
      "Qf6",
      "Nc3",
      "Bc5",
      "Nd5",
      "Qxb2",
      "Bd6",
      "Bxg1",
      "e5",
      "Qxa1+",
      "Ke2",
      "Na6",
      "Nxg7+",
      "Kd8",
      "Qf6+",
      "Nxf6",
      "Be7#",
    ],
    points: [
      {
        ply: 20,
        prompt:
          "Your b5-bishop is attacked while g4 hangs. Sacrifice the bishop to gain rapid kingside tempo!",
        hint: "Protect g4 with your rook and leave the b5-bishop to be captured.",
        explanation:
          "11. Rg1! sacrifices a bishop so White can chase Black's overextended queen with h4–h5.",
      },
      {
        ply: 34,
        prompt:
          "Black just took b2 threatening your a1-rook, while Bc5 eyes g1. Weave the mating net around e7 and f8!",
        hint: "Plant your dark-squared bishop on d6, offering BOTH rooks!",
        explanation:
          "18. Bd6!! offers both rooks with check, clamping down on f8 and c7.",
      },
      {
        ply: 36,
        prompt:
          "Black captured 18...Bxg1. Cut off Black's queen from returning along the a1–h8 diagonal!",
        hint: "Advance your central e-pawn to block the long diagonal while letting Qxa1+ happen.",
        explanation:
          "19. e5!! seals Black's queen out of the kingside defense even after 19...Qxa1+ 20. Ke2.",
      },
      {
        ply: 42,
        prompt:
          "After 21. Nxg7+ Kd8, Black's g8-knight guards e7. Find the immortal queen sacrifice!",
        hint: "Sacrifice the queen on f6 with check to deflect the g8-knight away from e7.",
        explanation:
          "22. Qf6+!! forces 22...Nxf6, removing the sole defender of e7.",
      },
      {
        ply: 44,
        prompt: "Finish the Immortal Game with your three minor pieces.",
        hint: "Deliver checkmate on e7 supported by your d5 and g7 knights.",
        explanation:
          "23. Be7# — two knights and a bishop checkmate Black's surrounded king!",
      },
    ],
  },
];

export const masterGames: MasterGamePack[] = rawGames.map(buildMasterGame);
