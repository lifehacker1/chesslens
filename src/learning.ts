import { compareMove } from "./review";
import { Chess, type Move } from "chess.js";
import {
  expectedPointLoss,
  expectedPoints,
  type Evaluation,
  parseGame,
} from "./game";
export type Game = ReturnType<typeof parseGame>;
export const uci = (m: Move) => m.from + m.to + (m.promotion || "");
export function legalLine(fen: string, moves: string[]) {
  const chess = new Chess(fen);
  const result: {
    fen: string;
    san: string;
    from: string;
    to: string;
    uci: string;
  }[] = [];
  for (const move of moves) {
    try {
      const m = chess.move(move);
      result.push({
        fen: chess.fen(),
        san: m.san,
        from: m.from,
        to: m.to,
        uci: uci(m),
      });
    } catch {
      break;
    }
  }
  return result;
}
export function engineLine(e?: Evaluation) {
  return e?.best ? (e.pv?.[0] === e.best ? e.pv : [e.best]) : [];
}
export function phase(move: Move, ply: number) {
  const material = new Chess(move.before)
    .board()
    .flat()
    .filter((p) => p && !["k", "p"].includes(p.type)).length;
  return material <= 4 ? "Endgame" : ply <= 20 ? "Opening" : "Middlegame";
}
export function criticalMoments(
  game: Game,
  evaluations: Record<number, Evaluation>,
) {
  return game.moves
    .flatMap((move, i) => {
      const before = evaluations[i],
        after = evaluations[i + 1];
      if (!before || !after) return [];
      const white = move.color === "w";
      const loss = expectedPointLoss(before, after, white, uci(move));
      if (loss < 0.05) return [];
      const best = expectedPoints(before, white),
        played = expectedPoints(
          compareMove(before, after, white, uci(move)).played,
          white,
        );
      const label =
        best >= 0.8 && played < 0.6
          ? "Lost advantage"
          : best >= 0.8
            ? "Missed winning opportunity"
            : best >= 0.35 && played < 0.35
              ? "Defensive opportunity"
              : "Turning point";
      return [{ ply: i + 1, move, loss, label, phase: phase(move, i + 1) }];
    })
    .sort((a, b) => b.loss - a.loss);
}
export function explainMove(
  game: Game,
  ply: number,
  evaluations: Record<number, Evaluation>,
) {
  const move = game.moves[ply - 1];
  if (!move) return ["Select a played move to explore its consequences."];
  const facts = [
    `${move.san} moves ${move.piece.toUpperCase()} from ${move.from} to ${move.to}.`,
  ];
  if (move.captured)
    facts.push(
      `It captures a ${{ p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" }[move.captured]}.`,
    );
  const board = new Chess(move.after);
  if (board.isCheckmate()) facts.push("This move delivers checkmate.");
  else if (board.isCheck()) facts.push("The opponent must answer the check.");
  if (move.isKingsideCastle() || move.isQueensideCastle())
    facts.push(
      "Castling relocates the king and brings a rook toward the centre.",
    );
  const before = evaluations[ply - 1],
    after = evaluations[ply];
  if (!before || !after)
    return [...facts, "Analyse both positions to unlock an engine comparison."];
  const loss = expectedPointLoss(before, after, move.color === "w", uci(move));
  const comparison = compareMove(before, after, move.color === "w", uci(move));
  facts.push(
    comparison.source === "position-pair"
      ? "This compares two separate position searches; depth differences can affect the result."
      : "This compares your move with the saved recommendations from the same starting-position search.",
  );
  facts.push(
    `Estimated expected-score loss: ${(loss * 100).toFixed(1)} percentage points. This is not a win probability guarantee.`,
  );
  const reply = legalLine(move.after, engineLine(after))[0];
  if (reply)
    facts.push(
      `The engine's reply is ${reply.san}. ${reply.san.includes("+") ? "It gives check." : reply.san.includes("x") ? "It captures material." : "Replay the continuation to inspect its consequences."}`,
    );
  const best = legalLine(move.before, engineLine(before))[0];
  if (best)
    facts.push(
      best.uci === uci(move)
        ? "Your move matches the saved engine recommendation."
        : `The engine prefers ${best.san} from the same starting position. Compare the lines below; the score alone does not establish a tactical motive.`,
    );
  return facts;
}
export function score(e?: Evaluation) {
  return !e
    ? "Not analysed"
    : e.mate !== undefined
      ? `Mate ${e.mate}`
      : `${e.cp >= 0 ? "+" : ""}${(e.cp / 100).toFixed(2)}`;
}
export function nextPractice(
  streak: number,
  assisted: boolean,
  now = Date.now(),
) {
  const next = assisted ? 0 : streak + 1;
  return {
    streak: next,
    due:
      now +
      (assisted ? 10 / 1440 : [1, 3, 7, 14, 30][Math.min(next - 1, 4)]) *
        86400000,
  };
}
export type EndgameCategory = "pawns" | "rooks" | "minors";
export const endgameCategories: readonly {
  id: "all" | EndgameCategory;
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "pawns", label: "King & pawn" },
  { id: "rooks", label: "Rook" },
  { id: "minors", label: "Minor & queen" },
];

export interface EndgameLesson {
  id: string;
  category: EndgameCategory;
  categoryLabel: string;
  name: string;
  fen: string;
  text: string;
  answer: string;
  alternates?: string[];
  continuation?: string[];
  hint: string;
  stepHints?: readonly string[];
  stepFeedback?: readonly string[];
  completionMessage?: string;
}

export const lessons: readonly EndgameLesson[] = [
  {
    id: "opposition",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Take the opposition",
    fen: "8/8/4k3/8/8/4K3/4P3/8 w - - 0 1",
    text: "Place the kings on the same file with one square between them, leaving Black to move. This is direct opposition; whether it wins depends on the pawn and king positions.",
    answer: "e3e4",
    hint: "Bring your king one square forward.",
  },
  {
    id: "passed",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Advance a passed pawn",
    fen: "6k1/8/2p5/4P3/8/8/8/6K1 w - - 0 1",
    text: "The e-pawn is passed: no enemy pawn can block or capture it from the same or an adjacent file ahead. Advance it one square. A passed pawn is not automatically a winning pawn.",
    answer: "e5e6",
    hint: "Advance the e-pawn.",
  },
  {
    id: "rook",
    category: "rooks",
    categoryLabel: "Rook endgames",
    name: "Rook behind the passer",
    fen: "6k1/8/8/4P3/8/R7/8/6K1 w - - 0 1",
    text: "Place your rook on the e-file behind your passed pawn. This illustrates supporting the pawn from behind, not a claim that this is the only good move.",
    answer: "a3e3",
    hint: "Move the rook along the third rank.",
  },
  {
    id: "queen-mate",
    category: "minors",
    categoryLabel: "Minor pieces & queen",
    name: "King and queen mate",
    fen: "7k/8/5KQ1/8/8/8/8/8 w - - 0 1",
    text: "Deliver checkmate in one move. Your king protects the queen and restricts escape squares. Remember: no legal moves without check is stalemate, not mate.",
    answer: "mate",
    hint: "Give a protected check close to the enemy king.",
  },
  {
    id: "rook-mate",
    category: "rooks",
    categoryLabel: "Rook endgames",
    name: "King and rook mate",
    fen: "7k/R7/6K1/8/8/8/8/8 w - - 0 1",
    text: "Deliver checkmate in one move. Your king cuts off escape squares while the rook checks along the back rank.",
    answer: "mate",
    hint: "Use the eighth rank.",
  },
  {
    id: "underpromotion",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Promote with check",
    fen: "8/2P5/k7/8/1K6/8/8/8 w - - 0 1",
    text: "Promote the c-pawn to a knight with check. This demonstrates a knight promotion checking a king on a6; it is a specific exercise, not a claim that a queen is worse.",
    answer: "c7c8n",
    hint: "A knight on c8 attacks a6.",
  },
  {
    id: "king-support",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Support the passed pawn",
    fen: "7k/8/4P3/8/3K4/8/8/8 w - - 0 1",
    text: "Move the king to e5 to support the pawn on e6. Active kings help pawns advance in the endgame.",
    answer: "d4e5",
    hint: "Move diagonally toward your pawn.",
  },
  {
    id: "rook-cutoff",
    category: "rooks",
    categoryLabel: "Rook endgames",
    name: "Cut off the king",
    fen: "4k3/8/8/8/8/R7/8/6K1 w - - 0 1",
    text: "Put the rook on a7 to cut the enemy king off from the seventh rank. This illustrates restricting the king before bringing your king closer.",
    answer: "a3a7",
    hint: "Use the seventh rank.",
  },
  {
    id: "lucena",
    category: "rooks",
    categoryLabel: "Rook endgames",
    name: "Lucena · Build a bridge",
    fen: "3K4/3P1k2/8/8/8/8/r7/7R w - - 0 1",
    text: "Prepare to shield your king from side checks with a rook on the fourth rank.",
    answer: "h1h4",
    hint: "Lift the rook to h4.",
  },
  {
    id: "philidor",
    category: "rooks",
    categoryLabel: "Rook endgames",
    name: "Philidor · Hold the sixth rank",
    fen: "4k3/8/r7/4K3/4P3/8/8/7R b - - 0 1",
    text: "Keep the attacking king off the sixth rank. Slide the defending rook one file toward the centre while holding the rank.",
    answer: "a6b6",
    hint: "Keep the rook on the sixth rank.",
  },
  {
    id: "bishop-knight",
    category: "minors",
    categoryLabel: "Minor pieces & queen",
    name: "Bishop vs knight · Fork",
    fen: "2b1k3/8/8/1N6/8/8/8/6K1 w - - 0 1",
    text: "Fork the king and bishop with the knight.",
    answer: "b5d6",
    hint: "On d6 your knight attacks both back-rank pieces.",
  },
  {
    id: "queen-seventh",
    category: "minors",
    categoryLabel: "Minor pieces & queen",
    name: "Queen vs pawn on the seventh",
    fen: "8/8/8/8/8/3K4/2Q1p3/4k3 w - - 0 1",
    text: "Remove the advanced pawn with checkmate. Your king protects e2 and the queen covers every escape square.",
    answer: "c2e2",
    hint: "Play Qxe2#.",
  },
  {
    id: "distant-opposition",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Distant opposition",
    fen: "3k4/8/8/8/8/8/2K5/8 w - - 0 1",
    text: "Take the distant opposition on the d-file. Leave five squares between the kings with Black to move.",
    answer: "c2d2",
    hint: "Step onto the d-file.",
  },
  {
    id: "triangulation",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Triangulation · When not to lose a tempo",
    fen: "2k5/8/2K5/2P5/8/8/8/8 w - - 0 1",
    text: "Triangulation uses three king moves to lose a tempo, but it helps only when the opponent cannot improve. Here Kd5 or Kb5 throws away the win against best defence. Take b6 or d6 instead.",
    answer: "c6d6",
    alternates: ["c6b6"],
    hint: "Stay on the sixth rank: Kd6 or Kb6 preserves the win.",
  },
  {
    id: "triangulation-win",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Winning king triangulation",
    fen: "8/5p1k/5P2/6K1/7P/8/8/8 w - - 0 1",
    text: "Return to the same diagram in three White king moves, but make Black move next. Only one first move wins against best defence. Black follows a longest-resistance tablebase line; other winning moves later may not complete this shortest triangle. Then practise the resulting position against Stockfish.",
    answer: "g5h5",
    continuation: ["h7h8", "h5g4", "h8h7", "g4g5"],
    hint: "Start the triangle by moving to h5.",
    stepHints: [
      "Start the triangle by moving to h5.",
      "Move diagonally back to g4, keeping the win.",
      "Return to g5. The pieces are back where they began, but it will be Black's turn.",
    ],
    stepFeedback: [
      "That legal move draws against best defence. Find the only winning first move.",
      "Other legal king moves still win, but take longer. Find the shortest triangle.",
      "Kh5 also wins but does not complete the triangle; the other alternatives draw. Return to the original diagram.",
    ],
    completionMessage:
      "Objective achieved. Same piece placement, Black to move; White still wins against best defence.",
  },
  {
    id: "breakthrough",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Pawn breakthrough",
    fen: "7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1",
    text: "Create a passed pawn by sacrificing the centre pawn and then the opposite wing pawn.",
    answer: "b5b6",
    hint: "Push b6. After ...axb6, offer the c-pawn.",
    continuation: ["a7b6", "c5c6", "b7c6", "a5a6"],
  },
  {
    id: "wrong-bishop",
    category: "minors",
    categoryLabel: "Minor pieces & queen",
    name: "Wrong-colored rook pawn",
    fen: "k7/8/1K6/P7/8/4B3/8/8 b - - 0 1",
    text: "The bishop cannot control a8. Stay close to the promotion corner and avoid being driven away.",
    answer: "a8b8",
    hint: "Slide to b8, keeping a8 within reach.",
  },
  {
    id: "square-of-pawn",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Rule of the square · Catch the passer",
    fen: "8/8/8/P7/4k3/8/8/7K b - - 0 1",
    text: "Draw a diagonal from a5 to d8: Black’s king on e4 must step inside that 4×4 square immediately (…Kd5) to catch the a-pawn on a8.",
    answer: "e4d5",
    continuation: ["a5a6", "d5c6", "a6a7", "c6b7", "a7a8q", "b7a8"],
    hint: "Step diagonally toward a8 (…Kd5) to enter the pawn’s square.",
  },
  {
    id: "key-squares-sixth",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Key squares · Sixth-rank lead",
    fen: "4k3/8/8/3K4/4P3/8/8/8 w - - 0 1",
    text: "When a non-rook pawn is on the fourth rank, the three sixth-rank squares ahead of it (d6, e6, f6) are unconditionally winning key squares—even without opposition.",
    answer: "d5d6",
    alternates: ["d5e6"],
    continuation: ["e8d8", "e4e5"],
    hint: "Step onto d6 (or e6) on the sixth rank ahead of your pawn.",
  },
  {
    id: "outside-passer-decoy",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Outside passed pawn · Decoy & harvest",
    fen: "8/8/1p6/p3k2P/P7/4K3/8/8 w - - 0 1",
    text: "Use your distant h-pawn as bait to lure Black’s king toward the kingside, then sprint across to capture the queenside pawns.",
    answer: "h5h6",
    continuation: ["e5f6", "e3d4", "f6g6", "d4c4"],
    hint: "Advance h6 to drag Black’s king to f6, then march your king toward b6.",
  },
  {
    id: "trebuchet-zugzwang",
    category: "pawns",
    categoryLabel: "King & pawn",
    name: "Mutual zugzwang · Seize f5 first",
    fen: "8/8/8/4p1K1/3kP3/8/8/8 w - - 0 1",
    text: "Play Kf5 to create the trebuchet: the pawns block each other, and both kings attack the enemy pawn while protecting their own. Whoever has to move from that position loses. Black must abandon e5; capture it after the shown reply.",
    answer: "g5f5",
    continuation: ["d4c5", "f5e5"],
    hint: "Kf5 protects e4 and attacks e5, leaving Black to move.",
  },
  {
    id: "lucena-full-bridge",
    category: "rooks",
    categoryLabel: "Rook endgames",
    name: "Lucena play-out · Shelter under the bridge",
    fen: "3K4/3P2k1/8/8/7R/8/r7/8 w - - 0 1",
    text: "Black’s king is far away on g7. Walk the white king out from d8 through c7, d6, c6 and d5. Then interpose Rd4, recapture the rook and promote. Every move in this displayed continuation preserves the win; the defender may choose other replies.",
    answer: "d8c7",
    continuation: [
      "a2c2",
      "c7d6",
      "c2d2",
      "d6c6",
      "d2c2",
      "c6d5",
      "c2d2",
      "h4d4",
      "d2d4",
      "d5d4",
      "g7f7",
      "d7d8q",
    ],
    hint: "Walk to c7, d6, c6, d5; shield with Rd4, capture and queen.",
  },
  {
    id: "philidor-back-rank-switch",
    category: "rooks",
    categoryLabel: "Rook endgames",
    name: "Philidor switch · Rear checks from rank two",
    fen: "4k3/8/1r2P3/4K3/8/8/8/7R b - - 0 1",
    text: "Once White’s pawn reaches e6, move the rook behind the attacking king. Here Rb2, Rb3 and Rb4 hold the draw; Rb1 loses to best play. Practise any of these three moves and find the forced king reply to Rh8+.",
    answer: "b6b2",
    alternates: ["b6b3", "b6b4"],
    continuation: ["h1h8", "e8e7"],
    hint: "Keep rear checking distance without dropping onto rank one: Rb2, Rb3 or Rb4.",
  },
  {
    id: "vancura-defence",
    category: "rooks",
    categoryLabel: "Rook endgames",
    name: "Vancura defence · Sixth-rank side pressure",
    fen: "R7/6k1/P7/8/8/1K6/8/5r2 b - - 0 1",
    text: "When White’s rook is trapped in front of an a6 rook pawn, lift your rook to f6 to attack a6 laterally along the sixth rank while keeping side-check resources alive.",
    answer: "f1f6",
    hint: "Place the defending rook on f6 behind the a6-pawn’s rank.",
  },
  {
    id: "short-side-defence",
    category: "rooks",
    categoryLabel: "Rook endgames",
    name: "Short-side defence · Maximize checking distance",
    fen: "5k2/R7/8/4P3/4K3/8/8/1r6 b - - 0 1",
    text: "Defending against a passed e-pawn, keep your king on the short kingside (g8) and leave the long queenside open so your rook on the a/b-files has maximum horizontal checking distance.",
    answer: "f8g8",
    hint: "Step the defending king toward the short side (g8), not toward the d-file.",
  },
  {
    id: "active-rook-invasion",
    category: "rooks",
    categoryLabel: "Rook endgames",
    name: "Active rook · Abandon passive defence",
    fen: "8/5pk1/6p1/1P6/8/5PK1/r7/1R6 w - - 0 1",
    text: "Passive defence of b5 from b1 cramps your rook. Push b6 immediately so your rook can break free while tying Black’s rook to the back rank.",
    answer: "b5b6",
    continuation: ["a2a8", "b6b7", "a8b8", "g3f4"],
    hint: "Advance the passed b-pawn to b6 and b7, freeing your king to march centrally.",
  },
  {
    id: "opposite-bishops-fortress",
    category: "minors",
    categoryLabel: "Minor pieces & queen",
    name: "Opposite-colored bishops · Dark-square blockade",
    fen: "8/8/3k4/3p1p2/3K4/4B3/4b3/8 w - - 0 1",
    text: "White can draw two pawns down by keeping the dark-square bishop active. Black’s light-square bishop cannot challenge it directly. Practise Bf4+ and return to e3 after the king reply; this is one drawing plan, not the only one.",
    answer: "e3f4",
    continuation: ["d6e6", "f4e3"],
    hint: "Check from f4, then return to the dark square e3.",
  },
  {
    id: "opposite-bishops-two-targets",
    category: "minors",
    categoryLabel: "Minor pieces & queen",
    name: "Opposite-colored bishops · Widely separated passers",
    fen: "8/8/1k6/1P3b2/5K2/6P1/4B3/8 w - - 0 1",
    text: "Opposite-colored bishops win when two passed pawns are far enough apart that king and bishop cannot blockade both. Advance g4 with tempo to create a second distant passer.",
    answer: "g3g4",
    continuation: ["f5c2", "g4g5"],
    hint: "Push g4 to hit the bishop and start your second wing passer rolling.",
  },
  {
    id: "same-color-fix-pawns",
    category: "minors",
    categoryLabel: "Minor pieces & queen",
    name: "Same-colored bishops · Fix enemy pawns",
    fen: "8/1p6/p1b1k3/8/P7/1P1BK3/8/8 w - - 0 1",
    text: "In same-colored bishop endings, a5 discourages Black’s b-pawn from advancing without a trade. The b7-pawn is on a light square, the same color as both bishops. This illustrates fixing a target, not a forced win.",
    answer: "a4a5",
    hint: "Push a4–a5 so Black cannot advance …b6 without creating a weakness.",
  },
  {
    id: "dominate-rim-knight",
    category: "minors",
    categoryLabel: "Minor pieces & queen",
    name: "Bishop dominates rim knight · Three-square corral",
    fen: "6k1/8/8/n7/8/5B2/8/6K1 w - - 0 1",
    text: "Placed three squares horizontally inward from a rim knight (d5 vs. a5), a bishop steals all four of the knight’s legal destination squares (b7, c6, c4, b3).",
    answer: "f3d5",
    hint: "Centralize your bishop on d5, three squares across from the a5-knight.",
  },
  {
    id: "queen-stalemate-corner",
    category: "minors",
    categoryLabel: "Minor pieces & queen",
    name: "Queen vs. c-pawn on 7th · Stalemate corner",
    fen: "8/8/8/7K/2Q5/8/2p5/1k6 b - - 0 1",
    text: "With White’s king far away, the c2-pawn can draw. Hide the Black king on a1. If White captures the pawn with Qxc2, Black has no legal move and is not in check: stalemate.",
    answer: "b1a1",
    continuation: ["c4c2"],
    hint: "Play Ka1; Qxc2 is stalemate, not checkmate.",
  },
];

export function solvesLesson(lesson: EndgameLesson, move: string) {
  try {
    const c = new Chess(lesson.fen);
    c.move(move);
    return lesson.answer === "mate"
      ? c.isCheckmate()
      : [lesson.answer, ...(lesson.alternates ?? [])].includes(move) &&
          legalLine(lesson.fen, [move, ...(lesson.continuation ?? [])])
            .length ===
            1 + (lesson.continuation?.length ?? 0);
  } catch {
    return false;
  }
}

// Only positions reachable after a complete learner turn (including the
// scripted reply) can resume this lesson. An older corrected lesson may have
// a saved Play source that no longer belongs to a valid teaching line.
export function resumeEndgameLesson(lesson: EndgameLesson, sourceFen: string) {
  const initial = { fen: lesson.fen, step: 0, updated: false };
  if (sourceFen === lesson.fen) return initial;
  try {
    const wanted = new Chess(sourceFen).fen();
    const root = new Chess(lesson.fen);
    const firstMoves =
      lesson.answer === "mate"
        ? root
            .moves({ verbose: true })
            .map(uci)
            .filter((move) => solvesLesson(lesson, move))
        : [lesson.answer, ...(lesson.alternates ?? [])];
    for (const move of firstMoves) {
      const moves = [move, ...(lesson.continuation ?? [])];
      const line = legalLine(lesson.fen, moves);
      if (line.length !== moves.length) continue;
      const index = line.findIndex(
        (position, i) =>
          position.fen === wanted &&
          ((i + 1) % 2 === 0 || i === line.length - 1),
      );
      if (index >= 0) return { fen: wanted, step: index + 1, updated: false };
    }
  } catch {
    // An invalid or obsolete source must not be used for scripted moves.
  }
  return { ...initial, updated: true };
}
