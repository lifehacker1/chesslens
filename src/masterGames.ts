import { Chess } from "chess.js";
import { anandDefenseGames } from "./anandDefenseGames";
import { carlsenRookGames } from "./carlsenRookGames";
import { anandOpeningGames } from "./anandOpeningGames";
import { anandPassedPawnGames } from "./anandPassedPawnGames";

export interface MasterTurningPoint {
  ply: number;
  fen: string;
  side: "w" | "b";
  moveNumber: number;
  solutionUci: string;
  alternateUcis?: string[];
  historicalChoice?: boolean;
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
  scoreExcerpt?: boolean;
  turningPoints: MasterTurningPoint[];
  source?: string;
  sourceLicense?: "CC BY-SA 4.0";
  sourceGameId?: string;
  sourceCorpusVersion?: string;
}

interface RawTurningPoint {
  ply: number;
  historicalChoice?: boolean;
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
  scoreExcerpt?: boolean;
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
      historicalChoice: pt.historicalChoice,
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
    scoreExcerpt: raw.scoreExcerpt,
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
    subtitle: "Practical sacrifices, best defence and a dangerous passed pawn",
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
        historicalChoice: true,
        prompt:
          "Find Tal’s recorded practical sacrifice, not necessarily the best engine move.",
        hint: "The knight can jump to a square defended by the g-pawn.",
        explanation:
          "21…Nf4 invites 22.gxf4 exf4 and opens lines. It is a practical risk: at a fixed Stockfish search budget, …Nf6 fares better and White can defend strongly with 23.a3! rather than the recorded 23.Ra1.",
      },
      {
        ply: 47,
        historicalChoice: true,
        prompt:
          "Your queen is attacked. What practical counterthreat did Tal play in the game?",
        hint: "Advance the f-pawn with an attack on White’s queen.",
        explanation:
          "24…f3 attacks White’s queen. In the game 25.Rxb2 fxe2 created a dangerous passer. But 25.Bxf3 is stronger defence in the engine line; …Bxb1 was a better Black candidate than …f3. Check the opponent’s best reply before sacrificing.",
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
    title: "Mikhail Tal · Candidates excerpt (1959)",
    subtitle: "Tal vs Smyslov · game excerpt · calculation and counterplay",
    scoreExcerpt: true,
    source:
      "https://classicchess.com/games/tal-mikhail-vs-smyslov-vasily-v-19590918/",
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
          "10. Nd6 seizes a central outpost and disrupts Black’s coordination. Nxf6+ is also a plausible candidate; this lesson follows Tal’s recorded move.",
      },
      {
        ply: 26,
        prompt:
          "Black's pawn on b5 attacks your c4-bishop while 13...Bd8 defends f6. Ignore the bishop and swing your queen toward Black's king!",
        hint: "Shift the queen to the kingside h-file while leaving the c4-bishop en prise.",
        explanation:
          "14. Qh4 offers the c4-bishop and aims the queen at g7. The position is still approximately balanced at the tested engine budget: the attack is practical, not a forced win.",
      },
      {
        ply: 28,
        prompt:
          "Smyslov accepted the sacrifice with 14...bxc4. Threaten instant checkmate on g7!",
        hint: "Step the queen closer to g7. Black has more than one way to defend.",
        explanation:
          "15. Qg5 threatens mate on g7. Smyslov chose 15…Nh5, but 15…g6 is also a viable defence in the tested engine line. Look for defensive pawn moves before assuming a trap is forced.",
      },
      {
        ply: 30,
        prompt:
          "Black played 15…Nh5 to cover g7. Find Tal’s forcing knight check.",
        hint: "Check on h6: the queen on g5 pins the g7-pawn to the king on g8.",
        explanation:
          "16. Nh6+ forces 16…Kh8, the only legal response. The pinned g7-pawn cannot capture the knight. Tal then played 17.Qxh5, but the position remains roughly balanced in the tested engine line.",
      },
      {
        ply: 36,
        prompt:
          "Black played 18...Nf6, contesting the long diagonal while eyeing a1+. Find Tal's thunderbolt queen sacrifice!",
        hint: "Capture on f7 with the queen. Calculate the line after …Qa1+, Kd2 and …Rxf7, then find the knight check.",
        explanation:
          "19. Qxf7 is a powerful deflection, supported by the fixed-budget engine search. The game continued 19…Qa1+ 20.Kd2 Rxf7 21.Nxf7+ Kg8 22.Rxa1. The available score is an excerpt of the game Tal won.",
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
  {
    id: "steinitz-bardeleben-1895",
    title: "Steinitz vs von Bardeleben · Hastings 1895",
    subtitle:
      "Unstoppable seventh-rank rook walk leaving queen and rook en prise",
    year: 1895,
    date: "1895.08.17",
    event: "Hastings International Tournament",
    source: "https://chess-console.com/classics/steinitz-von-bardeleben-1895",
    side: "w",
    white: "Wilhelm Steinitz",
    black: "Curt von Bardeleben",
    result: "1-0",
    sans: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 d5 exd5 Nxd5 O-O Be6 Bg5 Be7 Bxd5 Bxd5 Nxd5 Qxd5 Bxe7 Nxe7 Re1 f6 Qe2 Qd7 Rac1 c6 d5 cxd5 Nd4 Kf7 Ne6 Rhc8 Qg4 g6 Ng5+ Ke8 Rxe7+ Kf8 Rf7+ Kg8 Rg7+ Kh8 Rxh7+".split(
      " ",
    ),
    points: [
      {
        ply: 36,
        prompt:
          "Black’s king sits uncastled on f7 while e6 is weak. Plant an untouchable outpost knight deep in Black’s camp.",
        hint: "Jump your d4-knight into e6 to paralyze Black’s rooks and king.",
        explanation:
          "19. Ne6! anchors the knight on a dominant outpost and threatens Nc5 or Rc7.",
      },
      {
        ply: 42,
        prompt:
          "Both your g4-queen and c1-rook are attacked! Find Steinitz’s immortal seventh-rank rook sacrifice.",
        hint: "Capture on e7 with check—neither Black’s queen nor king can capture your rook safely!",
        explanation:
          "22. Rxe7+!! leaves every White piece en prise; 22…Qxe7 loses to Rxc8+, while 22…Kf8 walks into Rf7+–Rg7+–Rxh7+ and a forced 10-move mate.",
      },
    ],
  },
  {
    id: "byrne-fischer-1956",
    title: "Byrne vs Fischer · Game of the Century (1956)",
    subtitle: "Knight decoy sacrifice and cross-board queen offer at age 13",
    year: 1956,
    date: "1956.10.17",
    event: "Rosenwald Memorial, New York",
    source: "https://www.pgnmentor.com/players/Fischer.zip",
    side: "b",
    white: "Donald Byrne",
    black: "Bobby Fischer",
    result: "0-1",
    sans: "Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6 Qb4 Ra4 Qxb6 Nxd1 h3 Rxa2 Kh2 Nxf2 Re1 Rxe1 Qd8+ Bf8 Nxe1 Bd5 Nf3 Ne4 Qb8 b5 h4 h5 Ne5 Kg7 Kg1 Bc5+ Kf1 Ng3+ Ke1 Bb4+ Kd1 Bb3+ Kc1 Ne2+ Kb1 Nc3+ Kc1 Rc2#".split(
      " ",
    ),
    points: [
      {
        ply: 21,
        prompt:
          "White’s king is still in the centre. Find Fischer’s startling rim-knight decoy that blasts open the e-file.",
        hint: "Offer the b6-knight on a4—if White takes it, …Nxe4 threatens …Nxc3 and opens the e-file.",
        explanation:
          "11…Na4!! deflects White’s queen from defending c3 and e4, unleashing Black’s pieces.",
      },
      {
        ply: 33,
        prompt:
          "White’s c5-bishop attacks your b6-queen while your c3-knight is also attacked. Find the Game of the Century queen sacrifice!",
        hint: "Ignore your queen on b6 and counterattack White’s c4-bishop with …Be6!!",
        explanation:
          "17…Be6!! sacrifices the queen for a devastating windmill on f1–g1 and decisive material.",
      },
    ],
  },
  {
    id: "karpov-kasparov-1985-game-16",
    title: "Karpov vs Kasparov · 1985 Game 16",
    subtitle: "The d3 octopus knight that paralysed White’s entire army",
    year: 1985,
    date: "1985.10.15",
    event: "World Chess Championship, Moscow, game 16",
    source: "https://www.pgnmentor.com/players/Kasparov.zip",
    side: "b",
    white: "Anatoly Karpov",
    black: "Garry Kasparov",
    result: "0-1",
    sans: "e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nb5 d6 c4 Nf6 N1c3 a6 Na3 d5 cxd5 exd5 exd5 Nb4 Be2 Bc5 O-O O-O Bf3 Bf5 Bg5 Re8 Qd2 b5 Rad1 Nd3 Nab1 h6 Bh4 b4 Na4 Bd6 Bg3 Rc8 b3 g5 Bxd6 Qxd6 g3 Nd7 Bg2 Qf6 a3 a5 axb4 axb4 Qa2 Bg6 d6 g4 Qd2 Kg7 f3 Qxd6 fxg4 Qd4+ Kh1 Nf6 Rf4 Ne4 Qxd3 Nf2+ Rxf2 Bxd3 Rfd2 Qe3 Rxd3 Rc1 Nb2 Qf2 Nd2 Rxd1+ Nxd1 Re1+".split(
      " ",
    ),
    points: [
      {
        ply: 15,
        prompt:
          "White’s b5-knight just retreated to a3. Strike the Maróczy Bind centre before White consolidates!",
        hint: "Break with …d5 immediately while White’s a3-knight is stranded on the rim.",
        explanation:
          "8…d5! gambits a pawn for rapid piece activity and leaves White’s a3-knight sidelined.",
      },
      {
        ply: 31,
        prompt:
          "Plant Kasparov’s famous ‘octopus’ knight deep inside White’s camp to cut communications.",
        hint: "Sink the b4-knight into d3 where it controls f2, e1, c1, and b2.",
        explanation:
          "16…Nd3! establishes a monstrous sixth-rank outpost that smothers White’s rooks and minor pieces.",
      },
      {
        ply: 67,
        prompt:
          "White finally captured your d3-knight with 34. Qxd3. Unleash the royal fork sacrifice that ends the game!",
        hint: "Jump your e4-knight to f2 with check, forking queen and rook so …Bxd3 Skewers the rest.",
        explanation:
          "34…Nf2+! 35. Rxf2 Bxd3 wins back the queen/exchange and sets up the decisive back-rank invasion …Rc1 and …Re1+.",
      },
    ],
  },
  {
    id: "polgar-kasparov-2002",
    title: "Judit Polgár vs Kasparov · Moscow 2002",
    subtitle: "Positional Berlin endgame mastery to defeat the World No. 1",
    year: 2002,
    date: "2002.09.09",
    event: "Russia vs. Rest of the World, Moscow",
    source: "https://www.pgnmentor.com/players/PolgarJ.zip",
    side: "w",
    white: "Judit Polgár",
    black: "Garry Kasparov",
    result: "1-0",
    sans: "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3 h6 Rd1+ Ke8 h3 Be7 Ne2 Nh4 Nxh4 Bxh4 Be3 Bf5 Nd4 Bh7 g4 Be7 Kg2 h5 Nf5 Bf8 Kf3 Bg6 Rd2 hxg4+ hxg4 Rh3+ Kg2 Rh7 Kg3 f6 Bf4 Bxf5 gxf5 fxe5 Re1 Bd6 Bxe5 Kd7 c4 c5 Bxd6 cxd6 Re6 Rah8 Rdxd6+ Kc7 Rd5 Rh3+ Kg2 Rh2+ Kf3 R2h3+ Ke4 b6 Rc6+ Kb8 Rd7 Rh2 Ke3 Rf8 Rcc7 Rxf5 Rb7+ Kc8 Rdc7+ Kd8 Rxg7".split(
      " ",
    ),
    points: [
      {
        ply: 34,
        prompt:
          "Black’s bishops lack open lines. Anchor your knight on f5 to force Black’s dark-squared bishop back to the first rank.",
        hint: "Jump your d4-knight to f5, attacking g7 and e7 simultaneously.",
        explanation:
          "18. Nf5! forces 18…Bf8, locking Black’s a8-rook passively while White’s king marches up the board.",
      },
      {
        ply: 58,
        prompt:
          "After trading bishops on d6, invade the sixth rank to double against Black’s weak d6-pawn!",
        hint: "Place your e1-rook on e6 so both rooks converge on d6.",
        explanation:
          "30. Re6! wins the d6-pawn with check and lets White’s rooks dominate the seventh rank.",
      },
    ],
  },
  {
    id: "carlsen-anand-2013-game-5",
    title: "Carlsen vs Anand · 2013 Game 5",
    subtitle:
      "Converting a microscopic edge through bishop-pair & rook-ending technique",
    year: 2013,
    date: "2013.11.15",
    event: "World Chess Championship, Chennai, game 5",
    source: "https://www.pgnmentor.com/players/Carlsen.zip",
    side: "w",
    white: "Magnus Carlsen",
    black: "Viswanathan Anand",
    result: "1-0",
    sans: "c4 e6 d4 d5 Nc3 c6 e4 dxe4 Nxe4 Bb4+ Nc3 c5 a3 Ba5 Nf3 Nf6 Be3 Nc6 Qd3 cxd4 Nxd4 Ng4 O-O-O Nxe3 fxe3 Bc7 Nxc6 bxc6 Qxd8+ Bxd8 Be2 Ke7 Bf3 Bd7 Ne4 Bb6 c5 f5 cxb6 fxe4 Bxe4 axb6 Rhf1 Ra4 Rf4 c5 Bc2 Ra7 Rdf1 Be8 Kd2 Rc7 Kc3 h6 h4 h5 g3 e5 R4f5 c4 Rxe5+ Kd6 Rg5 Kc6 Rf4 Kb7 e4 Bc6 Kxc4 Kb8 Kb3 Rh6 Rf8+ Kb7 R8f5 Bd7 Rxg7 Rhc6 Bd3 Rc1 Rxh5 Rd1 Rd5 Be6 Bc4 Bxd5 Bxd5+ Kb8 h5 Rc2 h6 Rdd2 Rb7+ Kc8 h7 Rxb2+ Ka4 Rd3 Bb3 Rd8 Rxb6 Kc7 Rh6 Rh8 Kb4 Rg2 Rh3 Kd6 a4 Ke5 a5 Kxe4 Rh4+ Kf5 Ba4".split(
      " ",
    ),
    points: [
      {
        ply: 37,
        prompt:
          "Black’s b6-bishop guards key queenside squares. Force a structural concession with a timely pawn thrust!",
        hint: "Push c5 to trap or trade off the b6-bishop.",
        explanation:
          "19. c5! forces 19…f5 20. cxb6 fxe4 21. Bxe4 axb6, leaving Black with an isolated b6-pawn and passive rooks.",
      },
      {
        ply: 89,
        prompt:
          "Two connected kingside passers face Black’s doubled rooks. Push your outside h-pawn relentlessly toward promotion!",
        hint: "Advance the h-pawn to h5 so every step forces Black onto the defensive.",
        explanation:
          "45. h5! (followed by h6–h7) drags Black’s rooks to the back rank while Carlsen’s rook and bishop coordinate to win b6 and promote on the a-file.",
      },
    ],
  },
  {
    id: "capablanca-alekhine-1914",
    title: "Capablanca vs Alekhine · St. Petersburg 1914",
    subtitle:
      "Exploiting hanging queenside pawns and invading along the e-file",
    year: 1914,
    date: "1914.04.23",
    event: "St. Petersburg Grandmaster Tournament",
    source: "https://www.pgnmentor.com/players/Alekhine.zip",
    side: "w",
    white: "José Raúl Capablanca",
    black: "Alexander Alekhine",
    result: "1-0",
    sans: "d4 e6 e4 d5 Nc3 Nf6 Bg5 h6 Bxf6 Qxf6 exd5 Bb4 Bb5+ c6 dxc6 Nxc6 Ne2 O-O O-O Rd8 Ne4 Qh4 Bxc6 bxc6 f4 Ba6 c3 Bf8 Qe1 Qh5 Rf2 c5 Nxc5 Bxc5 dxc5 Qxc5 Nd4 Rd5 h3 Rad8 Qe3 e5 fxe5 Rxe5 Qf3 Qe7 Nc6 Re1+ Rxe1 Qxe1+ Kh2 Rd7 Nd4 Bd3 Qg3 Qb1 Qb8+ Kh7 Qe8 Rb7 Ne6 Bb5 Qc8 Re7 Nf8+ Kg8 Nd7+ Kh7 Qc5 Qe1 Qf5+ Kg8 Qxb5 Rxd7 Re2 Qd1 Re8+ Kh7 Qf5+ g6 Qe5 f6 Qxf6 Qd6+ Qxd6 Rxd6 Re7+ Kg8 Rxa7".split(
      " ",
    ),
    points: [
      {
        ply: 47,
        prompt:
          "Black’s rook and queen line up on the e-file while d8 is loose. Jump in with a knight fork!",
        hint: "Place your d4-knight on c6 to fork Black’s e7-queen and d8-rook.",
        explanation:
          "24. Nc6! forces 24…Re1+ trades and leaves Black’s queenside structure vulnerable.",
      },
      {
        ply: 59,
        prompt:
          "Black’s b7-rook and g8-king lack coordination. Find the tactical knight leap that threatens f8+ and traps Black’s bishop!",
        hint: "Jump your d4-knight into e6—…fxe6 fails to tactical checks along the eighth rank!",
        explanation:
          "31. Ne6! paralyzes Black’s kingside; after 31…Bb5 32. Qc8 Re7 33. Nf8+ Kg8 34. Nd7+, White wins decisive material.",
      },
    ],
  },
];

/** Keep the precise normalized licensed score for offline coaching and exact
 * Review handoff. These games are already counted in the public corpus. */
function buildLicensedMasterGame(
  raw:
    | (typeof anandDefenseGames)[number]
    | (typeof carlsenRookGames)[number]
    | (typeof anandPassedPawnGames)[number]
    | (typeof anandOpeningGames)[number],
): MasterGamePack {
  const board = new Chess();
  board.loadPgn(raw.pgn);
  const moves = board.history({ verbose: true });
  const turningPoints = raw.points.map((pt): MasterTurningPoint => {
    const move = moves[pt.ply];
    if (!move || move.color !== raw.side)
      throw Error("Invalid licensed coaching point: " + raw.id);
    return {
      ...pt,
      alternateUcis: "alternateUcis" in pt ? [...pt.alternateUcis] : undefined,
      fen: move.before,
      side: move.color,
      moveNumber: Number(move.before.split(" ")[5]),
      solutionUci: move.lan,
      playedSan: move.san,
    };
  });
  return {
    id: raw.id,
    title: raw.title,
    subtitle: raw.subtitle,
    year: raw.year,
    side: raw.side,
    pgn: raw.pgn,
    turningPoints,
    source: raw.source,
    sourceLicense: raw.sourceLicense,
    sourceGameId: raw.sourceGameId,
    sourceCorpusVersion: raw.sourceCorpusVersion,
  };
}

export const masterGames: MasterGamePack[] = [
  buildMasterGame(rawGames[0]),
  ...anandDefenseGames.map(buildLicensedMasterGame),
  ...anandOpeningGames.map(buildLicensedMasterGame),
  ...anandPassedPawnGames.map(buildLicensedMasterGame),
  ...carlsenRookGames.map(buildLicensedMasterGame),
  ...rawGames.slice(1).map(buildMasterGame),
];
