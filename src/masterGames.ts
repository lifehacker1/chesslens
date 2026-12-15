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
  source?: string;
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
  date?: string;
  source?: string;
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
    raw.date ?? `${raw.year}.01.01`,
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
    source: raw.source,
  };
}

const rawGames: RawMasterGame[] = [
  {
    id: "aronian-anand-wijk-2013",
    title: "Aronian vs Anand · Wijk aan Zee 2013",
    subtitle:
      "Anand calculation study: checks, counterthreats and the final mate threat",
    year: 2013,
    date: "2013.01.15",
    event: "Tata Steel Chess, Wijk aan Zee, round 4",
    source:
      "https://theweekinchess.com/chessnews/events/75th-tata-steel-wijk-aan-zee-2013/anand-crushes-aronian-to-join-carlsen-and-karjakin-in-tata-steel-lead-after-round-4",
    side: "b",
    white: "Levon Aronian",
    black: "Viswanathan Anand",
    result: "0-1",
    sans: "d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5 Bd3 Bd6 O-O O-O Qc2 Bb7 a3 Rc8 Ng5 c5 Nxh7 Ng4 f4 cxd4 exd4 Bc5 Be2 Nde5 Bxg4 Bxd4+ Kh1 Nxg4 Nxf8 f5 Ng6 Qf6 h3 Qxg6 Qe2 Qh5 Qd3 Be3".split(
      " ",
    ),
    points: [
      {
        ply: 31,
        prompt:
          "Coach task: before you move, name the white piece that can take the knight on g4. How did Anand prepare a countercheck instead of moving that knight away?",
        hint: "Try the d7 knight. Then ask what Black can capture with check if White takes on g4.",
        explanation:
          "16…Nde5 adds pressure while leaving the g4 knight attacked. In the game, 17.Bxg4 allowed 17…Bxd4+; Black got the next forcing move rather than spending a tempo saving the knight.",
      },
      {
        ply: 33,
        prompt:
          "White has taken the knight on g4. Find Anand’s check, and calculate what happens if the king moves to h1.",
        hint: "The bishop on c5 can take on d4 with check.",
        explanation:
          "17…Bxd4+ forces White to deal with check. In the game 18.Kh1 Nxg4 let the e5 knight recapture on g4. Calculate the order: check first, then recapture.",
      },
      {
        ply: 45,
        prompt:
          "White’s king is on h1. Where did Anand put the bishop to threaten mate?",
        hint: "Look at the diagonal toward g1, then find the queen capture on h3.",
        explanation:
          "23…Be3 controls g1 and threatens …Qxh3 mate if White does nothing about it. White resigned. The mate threat is the lesson; no checkmate move was played.",
      },
    ],
  },
  {
    id: "capablanca-lasker-1921-game-10",
    title: "Lasker vs Capablanca · Game 10",
    subtitle: "Transform a queenside majority into an active rook endgame",
    year: 1921,
    date: "1921.04.08",
    event: "World Chess Championship, Havana, game 10",
    source:
      "https://en.chessbase.com/newsroom/post/lasker-capablanca-solved?page=0",
    side: "b",
    white: "Emanuel Lasker",
    black: "José Raúl Capablanca",
    result: "0-1",
    sans: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Qc2 c5 Rd1 Qa5 Bd3 h6 Bh4 cxd4 exd4 dxc4 Bxc4 Nb6 Bb3 Bd7 O-O Rac8 Ne5 Bb5 Rfe1 Nbd5 Bxd5 Nxd5 Bxe7 Nxe7 Qb3 Bc6 Nxc6 bxc6 Re5 Qb6 Qc2 Rfd8 Ne2 Rd5 Rxd5 cxd5 Qd2 Nf5 b3 h5 h3 h4 Qd3 Rc6 Kf1 g6 Qb1 Qb4 Kg1 a5 Qb2 a4 Qd2 Qxd2 Rxd2 axb3 axb3 Rb6 Rd3 Ra6 g4 hxg3 fxg3 Ra2 Nc3 Rc2 Nd1 Ne7 Nc3 Rc1+ Kf2 Nc6 Nd1 Rb1 Ke2 Rxb3 Ke3 Rb4 Nc3 Ne7 Ne2 Nf5+ Kf2 g5 g4 Nd6 Ng1 Ne4+ Kf1 Rb1+ Kg2 Rb2+ Kf1 Rf2+ Ke1 Ra2 Kf1 Kg7 Re3 Kg6 Rd3 f6 Re3 Kf7 Rd3 Ke7 Re3 Kd6 Rd3 Rf2+ Ke1 Rg2 Kf1 Ra2 Re3 e5 Rd3 exd4 Rxd4 Kc5 Rd1 d4 Rc1+ Kd5".split(
      " ",
    ),
    points: [
      {
        ply: 63,
        prompt: "How does Capablanca put immediate pressure on b3?",
        hint: "Advance the a-pawn one more square.",
        explanation:
          "32…a4 attacks b3. After the queen exchange, the pawn trade opens the a-file for Black’s rook.",
      },
      {
        ply: 75,
        prompt: "Where can Black’s rook invade?",
        hint: "Look for an entry square on the second rank.",
        explanation:
          "38…Ra2 activates the rook on the second rank, where it can attack White’s pawns from the side.",
      },
    ],
  },
  {
    id: "tal-botvinnik-1960-game-6",
    title: "Botvinnik vs Tal · Game 6",
    subtitle: "An attacking sacrifice and a dangerous passed pawn",
    year: 1960,
    date: "1960.03.26",
    event: "World Chess Championship, Moscow, game 6",
    source: "https://chesskage.com/en/games/botvinnik-tal-1960-game-6",
    side: "b",
    white: "Mikhail Botvinnik",
    black: "Mikhail Tal",
    result: "0-1",
    sans: "c4 Nf6 Nf3 g6 g3 Bg7 Bg2 O-O d4 d6 Nc3 Nbd7 O-O e5 e4 c6 h3 Qb6 d5 cxd5 cxd5 Nc5 Ne1 Bd7 Nd3 Nxd3 Qxd3 Rfc8 Rb1 Nh5 Be3 Qb4 Qe2 Rc4 Rfc1 Rac8 Kh2 f5 exf5 Bxf5 Ra1 Nf4 gxf4 exf4 Bd2 Qxb2 Rab1 f3 Rxb2 fxe2 Rb3 Rd4 Be1 Be5+ Kg1 Bf4 Nxe2 Rxc1 Nxd4 Rxe1+ Bf1 Be4 Ne2 Be5 f4 Bf6 Rxb7 Bxd5 Rc7 Bxa2 Rxa7 Bc4 Ra8+ Kf7 Ra7+ Ke6 Ra3 d5 Kf2 Bh4+ Kg2 Kd6 Ng3 Bxg3 Bxc4 dxc4 Kxg3 Kd5 Ra7 c3 Rc7 Kd4 Rd7+".split(
      " ",
    ),
    points: [
      {
        ply: 41,
        prompt: "What practical sacrifice did Tal choose here?",
        hint: "The knight can jump to a square defended by the g-pawn.",
        explanation:
          "21…Nf4 invites gxf4. The recapture …exf4 frees the g7-bishop’s diagonal and opens lines toward White’s king.",
      },
      {
        ply: 47,
        prompt: "Your queen is attacked. How did Tal create a counterthreat?",
        hint: "Advance the f-pawn with an attack on White’s queen.",
        explanation:
          "24…f3 threatens Qe2. After both queens disappear, Black has a passed pawn on e2.",
      },
    ],
  },
  {
    id: "fischer-spassky-1972-game-6",
    title: "Fischer vs Spassky · Game 6",
    subtitle: "A central pawn break followed by pressure on the f-file",
    year: 1972,
    date: "1972.07.23",
    event: "World Chess Championship, Reykjavík, game 6",
    source:
      "https://en.chessbase.com/newsroom/post/50-years-ago-today-fischer-spassky-game-six?page=0",
    side: "w",
    white: "Bobby Fischer",
    black: "Boris Spassky",
    result: "1-0",
    sans: "c4 e6 Nf3 d5 d4 Nf6 Nc3 Be7 Bg5 O-O e3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5 Rc1 Be6 Qa4 c5 Qa3 Rc8 Bb5 a6 dxc5 bxc5 O-O Ra7 Be2 Nd7 Nd4 Qf8 Nxe6 fxe6 e4 d4 f4 Qe7 e5 Rb8 Bc4 Kh8 Qh3 Nf8 b3 a5 f5 exf5 Rxf5 Nh7 Rcf1 Qd8 Qg3 Re7 h4 Rbb7 e6 Rbc7 Qe5 Qe8 a4 Qd8 R1f2 Qe8 R2f3 Qd8 Bd3 Qe8 Qe4 Nf6 Rxf6 gxf6 Rxf6 Kg8 Bc4 Kh8 Qf4".split(
      " ",
    ),
    points: [
      {
        ply: 38,
        prompt: "How did Fischer challenge Black’s central pawns?",
        hint: "Push the e-pawn two squares.",
        explanation:
          "20.e4 contests d5 and prepares to advance the e-pawn. After …d4, White uses f4 to support the next advance.",
      },
      {
        ply: 54,
        prompt: "How can the second rook join the attack?",
        hint: "Bring the c-file rook to the f-file.",
        explanation:
          "28.Rcf1 doubles the rooks on the f-file. Black has to defend the kingside while White can improve the queen and advance e5.",
      },
    ],
  },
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
