import { Chess } from "chess.js";

export type TacticCategory = "brilliance" | "motifs";
export type TacticTier = "Club" | "Master" | "GM Brilliance";

export const tacticCategories: readonly {
  id: "all" | TacticCategory;
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "brilliance", label: "Brilliant (!!)" },
  { id: "motifs", label: "GM Motifs" },
];

export type TacticRefutation = {
  explanation: string;
} & (
  | { reply: string; terminal?: never }
  | { reply: null; terminal: "stalemate" | "insufficient-material" }
);

/** A failed promotion can terminate the game without an opponent move. */
export function applyTacticRefutation(
  board: Chess,
  refutation: TacticRefutation,
) {
  if (refutation.reply !== null) {
    board.move(refutation.reply);
    return true;
  }
  return refutation.terminal === "stalemate"
    ? board.isStalemate()
    : board.isInsufficientMaterial();
}

export interface AdvancedTactic {
  id: string;
  category: TacticCategory;
  tier: TacticTier;
  motif: string;
  title: string;
  fen: string;
  prompt: string;
  answer: string;
  alternates?: Record<string, { continuation: string[]; explanation: string }>;
  /** Additional verified opponent replies for the main root, in practice order. */
  defences?: readonly { continuation: string[]; explanation: string }[];
  goal?: "mate" | "stalemate";
  completionLabel?: "Correct";
  continuation?: string[];
  hints: readonly [string, string, string];
  explanation: string;
  refutations?: Record<string, TacticRefutation>;
  /** Exact position before a non-root move, then the attempted move. */
  continuationRefutations?: Record<string, Record<string, TacticRefutation>>;
}

export const advancedTactics: readonly AdvancedTactic[] = [
  {
    id: "opera-queen-brilliancy",
    category: "brilliance",
    tier: "GM Brilliance",
    motif: "Deflection sacrifice",
    title: "Morphy’s Opera Brilliancy · Qb8+!!",
    fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
    prompt:
      "Black’s knight on d7 is the sole piece guarding d8 against your rook and bishop. Find the brilliant move that forces mate in two.",
    answer: "b3b8",
    goal: "mate",
    continuation: ["d7b8", "d1d8"],
    hints: [
      "Theme: Deflect the d7-knight away from defending d8.",
      "Offer your queen on b8 with check so the knight must leave d7.",
      "16. Qb8+!! Nxb8 17. Rd8#.",
    ],
    explanation:
      "16. Qb8+!! sacrifices the queen to drag Black’s knight off d7, clearing the way for 17. Rd8# supported by the g5-bishop.",
    refutations: {
      b3e6: {
        reply: "f7e6",
        explanation:
          "Qxe6+ fxe6 removes the attacking queen without deflecting the d7-knight. There is no mate on the next move.",
      },
      d1d7: {
        reply: "e8d7",
        explanation:
          "Rxd7 Kxd7 leaves no mate on the next move. First deflect the knight with a forcing check.",
      },
    },
  },
  {
    id: "quiet-queen-en-prise",
    category: "brilliance",
    tier: "GM Brilliance",
    motif: "Quiet queen sacrifice",
    title: "Leave the Queen En Prise · Qh6!!",
    fen: "5rk1/pp3ppp/8/5N2/3B4/b6Q/PP3PPP/6K1 w - - 0 1",
    prompt:
      "Find a quiet move that forces mate in two. Can you invite Black to capture your queen and still deliver mate?",
    answer: "h3h6",
    continuation: ["g7h6", "f5h6"],
    goal: "mate",
    alternates: {
      h3g4: {
        continuation: ["g7g6", "f5h6"],
        explanation:
          "1. Qg4 also forces mate in two. After 1…g6, 2. Nh6#; if Black leaves its pawn on g7, Qxg7# is the threat.",
      },
      h3g3: {
        continuation: ["g7g6", "f5h6"],
        explanation:
          "1. Qg3 also forces mate in two. After 1…g6, 2. Nh6#; other defences cannot avoid mate on the next move.",
      },
    },
    hints: [
      "Theme: The d4-bishop and f5-knight cooperate against the exposed king.",
      "Offer the queen on h6: capturing it opens the bishop’s diagonal.",
      "1. Qh6!! gxh6 2. Nxh6# is double-checkmate; if Black declines, mate on g7 is available.",
    ],
    explanation:
      "1. Qh6!! is a quiet queen sacrifice. Every legal defence permits mate next move: 1…gxh6 2. Nxh6# is the double-checkmate model.",
    refutations: {
      h3h4: {
        reply: "f8e8",
        explanation:
          "1. Qh4? Re8 is enough to prevent mate on White’s next move. The queen needs a route to g7 or a sacrifice that opens the diagonal.",
      },
    },
  },
  {
    id: "bodens-mate-sacrifice",
    category: "brilliance",
    tier: "Master",
    motif: "Criss-cross bishop mate",
    title: "Boden’s Brilliancy · Qxc6+!!",
    fen: "2kr1b1r/pp1npppp/2p5/8/5B2/2Q5/PPP1BPPP/2KR4 w - - 0 1",
    prompt:
      "Black’s queenside king looks sheltered behind c6 and b7. Find the brilliant sacrifice that rips open the criss-cross diagonals and forces mate in two.",
    answer: "c3c6",
    goal: "mate",
    continuation: ["b7c6", "e2a6"],
    hints: [
      "Theme: Boden’s Mate uses two crisscrossing bishops to seal every escape square.",
      "Eliminate the c6-pawn with your queen so the b7-pawn is drawn off the b-file.",
      "1. Qxc6+!! bxc6 2. Ba6#.",
    ],
    explanation:
      "1. Qxc6+!! forces 1…bxc6 (since Bf4 controls b8), opening the f1–a6 diagonal for 2. Ba6#.",
    refutations: {
      c3g7: {
        reply: "f8g7",
        explanation:
          "Qxg7 Bxg7 leaves the c6- and b7-pawns intact. There is no mate on the next move.",
      },
      d1d7: {
        reply: "c8d7",
        explanation:
          "Rxd7 Kxd7 allows the king to escape; no mate on the next move. Open the bishop diagonal first.",
      },
    },
  },
  {
    id: "anastasia-double-sacrifice",
    category: "brilliance",
    tier: "GM Brilliance",
    motif: "King-corridor queen sacrifice",
    title: "Anastasia’s Net · Ne7+ & Qxh7+!!",
    fen: "5rk1/pp3ppp/8/3N3Q/8/4R3/PPP2PPP/6K1 w - - 0 1",
    prompt:
      "Coordinate your knight, queen, and rook to seal the g-file flight squares and blast open the h-file for mate in three.",
    answer: "d5e7",
    goal: "mate",
    continuation: ["g8h8", "h5h7", "h8h7", "e3h3"],
    hints: [
      "Theme: Anastasia’s Mate—a knight on e7 takes away g8 and g6 while a rook mates on the h-file.",
      "Check on e7 first, then sacrifice the queen on h7 to open the h-file.",
      "1. Ne7+! Kh8 2. Qxh7+!! Kxh7 3. Rh3#.",
    ],
    explanation:
      "After 1. Ne7+! Kh8 seals g8 and g6, 2. Qxh7+!! forces 2…Kxh7 into the 3. Rh3# corridor.",
    refutations: {
      h5h7: {
        reply: "g8h7",
        explanation:
          "Qxh7+ Kxh7 before the knight check fails to force mate within the remaining two moves. Control the escape squares first.",
      },
      d5f6: {
        reply: "g7f6",
        explanation:
          "Nf6+ gxf6 removes the knight. White cannot force mate within the remaining two moves.",
      },
    },
  },
  {
    id: "smothered-legacy",
    category: "brilliance",
    tier: "Club",
    motif: "Smothered mate sacrifice",
    title: "Philidor’s Legacy · Qg8+!!",
    fen: "5r1k/pp4pp/7N/8/2Q5/8/PPP2PPP/6K1 w - - 0 1",
    prompt:
      "Black’s king is cornered on h8, and your h6-knight already guards g8. Find the shortest mate in two, forcing Black’s rook to seal the escape square.",
    answer: "c4g8",
    goal: "mate",
    continuation: ["f8g8", "h6f7"],
    hints: [
      "Theme: Smothered mate—box the king in with its own pieces.",
      "Sacrifice your queen on g8; Black’s king cannot take because Nh6 guards g8.",
      "1. Qg8+!! Rxg8 2. Nf7#.",
    ],
    explanation:
      "1. Qg8+!! forces 1…Rxg8 because the h6-knight protects g8, locking Black’s king in for 2. Nf7#.",
    refutations: {
      h6f7: {
        reply: "f8f7",
        explanation:
          "Nf7+ Rxf7 prevents mate on the next move. It may still win, but look for the shorter forced mate in two.",
      },
    },
  },
  {
    id: "greek-gift-sacrifice",
    category: "brilliance",
    tier: "Club",
    motif: "Castling-shield sacrifice",
    title: "Classic Greek Gift · Bxh7+!!",
    fen: "r1bq1rk1/pppn1ppp/4p3/3pP3/3P4/2PB1N2/PP3PPP/R1BQK2R w KQ - 0 1",
    prompt:
      "Study the Greek Gift attacking pattern. Black has castled without a knight on f6; your e5-pawn controls d6 and f6. Find the model bishop sacrifice.",
    answer: "d3h7",
    continuation: ["g8h7", "f3g5", "h7g8", "d1h5"],
    hints: [
      "Theme: Greek Gift sacrifice—strip h7, jump in with Ng5+, then bring the queen to h5.",
      "Sacrifice your light-squared bishop on h7 with check.",
      "1. Bxh7+!! Kxh7 2. Ng5+ Kg8 3. Qh5 threatening Qh7#.",
    ],
    explanation:
      "1. Bxh7+ Kxh7 2. Ng5+ Kg8 3. Qh5 illustrates the Greek Gift attack on h7 and f7. Black may defend with Qxg5; the attack is not an immediate forced mate. This is a model pattern, not a claim of unique best moves.",
  },
  {
    id: "reti-double-check-brilliancy",
    category: "motifs",
    tier: "GM Brilliance",
    motif: "Double-check queen sacrifice",
    title: "Réti–Tartakower Brilliancy · Qd8+!!",
    fen: "rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 9",
    prompt:
      "Black’s king is uncastled on e8 and lined up with your d1-rook. Find Réti’s immortal queen sacrifice leading to forced mate in three.",
    answer: "d3d8",
    goal: "mate",
    continuation: ["e8d8", "d2g5", "d8c7", "g5d8"],
    defences: [
      {
        continuation: ["e8d8", "d2g5", "d8e8", "d1d8"],
        explanation:
          "After Qd8+ Kxd8 Bg5+ Ke8, the bishop has uncovered the d-file. Rd8# finishes the alternate defence.",
      },
    ],
    hints: [
      "Theme: Drag the king onto the open d-file so your d2-bishop and d1-rook unleash a double check.",
      "Sacrifice your queen on d8 with check, then deliver double check with Bg5+.",
      "9. Qd8+!! Kxd8 10. Bg5+! Kc7 11. Bd8#.",
    ],
    explanation:
      "9. Qd8+!! Kxd8 lures the king into 10. Bg5+!—a double check that forces the king to c7 (11. Bd8#) or e8 (11. Rd8#).",
    refutations: {
      d3d7: {
        reply: "b8d7",
        explanation:
          "Qd7+ Nxd7 prevents mate within the remaining two moves. Draw the king onto the open file instead.",
      },
      d3e4: {
        reply: "b8d7",
        explanation:
          "Qxe4 Nd7 blocks the d-file. White cannot force mate within the remaining two moves.",
      },
    },
  },
  {
    id: "defensive-stalemate-brilliance",
    category: "motifs",
    tier: "GM Brilliance",
    motif: "Defensive stalemate save",
    title: "Defensive Brilliance · Qg7+!! Save",
    fen: "8/7k/4b2p/7P/7K/5r2/3q4/Q7 w - - 0 1",
    prompt:
      "You are down a rook and bishop. Find a queen sacrifice that forces immediate stalemate and saves the half-point.",
    answer: "a1g7",
    continuation: ["h7g7"],
    goal: "stalemate",
    alternates: {
      a1h8: {
        continuation: ["h7h8"],
        explanation:
          "1. Qh8+ Kxh8 also forces immediate stalemate. Neither White’s king nor pawn has a legal move, and White is not in check.",
      },
    },
    hints: [
      "Theme: Your h4-king and h5-pawn already have zero legal moves.",
      "Force Black’s king to capture your last mobile piece without freeing a square around h4.",
      "1. Qg7+ forces 1…Kxg7, leaving White in immediate stalemate.",
    ],
    explanation:
      "1. Qg7+ forces 1…Kxg7, resulting in instant stalemate because every square around Kh4 is covered or blocked. Qh8+ also works.",
  },
  {
    id: "zwischenzug-rook-check",
    category: "motifs",
    tier: "Master",
    motif: "Zwischenzug (in-between move)",
    title: "Zwischenzug · Check or capture?",
    fen: "3r2k1/pp3ppp/3q4/8/1b6/5N2/PP3PPP/3QR1K1 w - - 0 1",
    prompt:
      "Both queens face each other on the d-file. Black’s bishop attacks your rook. Is the tempting rook check sound, or should you trade queens?",
    answer: "d1d6",
    continuation: ["b4d6"],
    completionLabel: "Correct",
    hints: [
      "Theme: Before inserting a check, calculate every legal reply.",
      "After Re8+, Black need not capture. What can the queen do from d6?",
      "1. Qxd6 Bxd6 keeps the position balanced. If Black tries 1…Bxe1, then 2. Qxd8#.",
    ],
    explanation:
      "1. Qxd6! Bxd6 is the safer queen trade. The flashy 1. Re8+? Qf8! fails. If Black plays 1…Bxe1 instead after Qxd6, 2. Qxd8# is checkmate.",
    refutations: {
      e1e8: {
        reply: "d6f8",
        explanation:
          "1. Re8+? Qf8! blocks the check without surrendering the queen. The rook sacrifice fails. Restart and look for the safer capture.",
      },
    },
  },
  {
    id: "windmill-queen-harvest",
    category: "motifs",
    tier: "Master",
    motif: "Discovered-check windmill",
    title: "The Windmill · Rxg7+ & Rg5+!",
    fen: "r4rk1/pp4pp/2p5/q7/8/6R1/PB3PPP/6K1 w - - 0 1",
    prompt:
      "Your b2-bishop and g3-rook converge on g7. Use the discovered check to force mate in four, even against a queen interposition.",
    answer: "g3g7",
    continuation: ["g8h8", "g7g5", "a5e5", "b2e5", "f8f6", "e5f6"],
    defences: [
      {
        continuation: ["g8h8", "g7g5", "a5c3", "b2c3", "f8f6", "c3f6"],
        explanation:
          "After Rxg7+ Kh8 Rg5+ Qc3, use Bxc3+ Rf6 Bxf6#. The bishop keeps the discovered-check attack alive.",
      },
      {
        continuation: ["g8h8", "g7g5", "f8f6", "b2f6"],
        explanation:
          "After Rxg7+ Kh8 Rg5+ Rf6, Bxf6# is already mate. There is no need to capture the queen.",
      },
    ],
    goal: "mate",
    hints: [
      "Theme: Torre–Lasker Windmill—use a discovered check from Bb2, then keep checking until mate.",
      "Capture on g7 with check first, then drop the rook to the fifth rank with discovered check.",
      "1. Rxg7+ Kh8 2. Rg5+ Qe5 3. Bxe5+ Rf6 4. Bxf6#.",
    ],
    explanation:
      "1. Rxg7+ Kh8 2. Rg5+ forces mate. Against Qe5, 3. Bxe5+ Rf6 4. Bxf6#. Against Qc3, Bxc3+ Rf6 Bxf6#. Against Rf6, 3. Bxf6# immediately. Do not grab the queen instead of mating.",
    continuationRefutations: {
      "r4r1k/pp5p/2p5/4q1R1/8/8/PB3PPP/6K1 w - - 3 3": {
        g5e5: {
          reply: "h8g7",
          explanation:
            "Rxe5 Kg7 wins the queen but lets the king escape the immediate mate. Capture with the bishop and keep checking.",
        },
      },
    },
  },
  {
    id: "interference-back-rank",
    category: "motifs",
    tier: "Master",
    motif: "Counting & back-rank defence",
    title: "Overloaded Defender · Rxe2! Calculation",
    fen: "3r2k1/pp3ppp/8/2b5/4r3/6P1/PP2QP1P/3R2K1 b - - 0 1",
    prompt:
      "White’s queen on e2 seems taboo because of 2. Rxd8+ back-rank mate. Calculate one move deeper to refute the illusion.",
    answer: "e4e2",
    continuation: ["d1d8", "c5f8"],
    hints: [
      "Theme: Don’t stop calculating at a check—verify whether a minor piece can interpose!",
      "Capture the queen on e2 and look at how your c5-bishop covers the eighth rank.",
      "1…Rxe2! 2. Rxd8+ Bf8 stops mate. Count the pieces: both sides have a rook and five pawns; Black has an extra bishop.",
    ],
    explanation:
      "1…Rxe2! 2. Rxd8+ Bf8 leaves Black a bishop ahead, with one rook and five pawns per side. Only if White chooses Rxf8+ Kxf8 does Black gain a full rook. Re8 is also a legal interposition.",
    refutations: {
      d8d1: {
        reply: "e2d1",
        explanation:
          "Rxd1+ Qxd1 trades away the stronger queen-winning opportunity. Calculate the bishop interposition instead.",
      },
      c5f2: {
        reply: "g1g2",
        explanation:
          "Bxf2+ Kg2 allows White to keep the queen. Look deeper at the capture on e2.",
      },
    },
  },
  {
    id: "damiano-clearance-brilliancy",
    category: "motifs",
    tier: "GM Brilliance",
    motif: "Line-clearance sacrifice",
    title: "Clearance Brilliancy · Rxh7+!!",
    fen: "r4r1k/ppp2p1p/6p1/5N1R/8/1P6/P1P2PP1/2Q3K1 w - - 0 1",
    prompt:
      "Black’s h7-pawn shields its king while your f5-knight controls h6 and g7. Find a forced mate using the queen and rook. Can you clear h7 with a sacrifice, or mate sooner?",
    answer: "h5h7",
    continuation: ["h8h7", "c1h6", "h7g8", "h6g7"],
    goal: "mate",
    alternates: {
      c1h6: {
        continuation: ["g6f5", "h6h7"],
        explanation:
          "1. Qh6! forces mate in two. After 1…gxf5, 2. Qxh7# demonstrates how an immediate queen threat can be faster than the model clearance sacrifice.",
      },
    },
    hints: [
      "Theme: Clearance & stripping sacrifice—open h7 so the king is dragged out onto h7.",
      "Sacrifice the rook on h7, then swoop in along the c1–h6 diagonal supported by Nf5.",
      "1. Rxh7+!! Kxh7 2. Qh6+ Kg8 3. Qg7#.",
    ],
    explanation:
      "1. Rxh7+!! strips h7 so 1…Kxh7 walks into 2. Qh6+ Kg8 3. Qg7#, with the f5-knight protecting both h6 and g7.",
  },
  {
    id: "knight-promotion-mate",
    category: "motifs",
    tier: "Master",
    motif: "Underpromotion · knight check",
    title: "Promotion trap: the knight’s check · g8=N#",
    fen: "8/6P1/5K1k/5B2/6P1/8/8/8 w - - 0 1",
    prompt:
      "White to move and mate in one. The enemy king has no flight squares. Which promotion gives check without stalemating Black?",
    answer: "g7g8n",
    goal: "mate",
    completionLabel: "Correct",
    hints: [
      "Count the king’s flight squares: every one is already controlled.",
      "A queen, rook or bishop on g8 would not attack h6.",
      "1. g8=N# — the knight checks h6.",
    ],
    explanation:
      "1. g8=N# is the only immediate mate. The king on f6 controls g5, g6 and g7; the bishop on f5 guards h7 and the g4-pawn guards h5. Queen, rook and bishop promotions all stalemate.",
    refutations: {
      g7g8q: {
        reply: null,
        terminal: "stalemate",
        explanation:
          "g8=Q is stalemate: the queen does not check h6, and Black has no legal move. Try a different promotion.",
      },
      g7g8r: {
        reply: null,
        terminal: "stalemate",
        explanation:
          "g8=R is stalemate: the rook does not check h6. Try a different promotion.",
      },
      g7g8b: {
        reply: null,
        terminal: "stalemate",
        explanation:
          "g8=B is stalemate: the bishop does not check h6. Try a different promotion.",
      },
    },
  },
  {
    id: "rook-promotion-mate",
    category: "motifs",
    tier: "Master",
    motif: "Underpromotion · avoid stalemate",
    title: "Promotion trap: leave an escape · f1=R",
    fen: "8/8/8/8/8/5k2/5p1K/8 b - - 0 1",
    prompt:
      "Black to move and force mate in two. Avoid an immediate draw by leaving White exactly one legal reply.",
    answer: "f2f1r",
    goal: "mate",
    completionLabel: "Correct",
    continuation: ["h2h3", "f1h1"],
    hints: [
      "A promotion can cover too many squares. Count White’s legal replies.",
      "Leave h3 unguarded with the rook promotion; the king on f3 controls g2, g3 and g4.",
      "1…f1=R 2. Kh3 Rh1#.",
    ],
    explanation:
      "1…f1=R forces 2. Kh3, the only legal reply, then 2…Rh1# is mate. f1=Q stalemates White by covering h3. Bishop and knight promotions leave insufficient mating material.",
    refutations: {
      f2f1q: {
        reply: null,
        terminal: "stalemate",
        explanation:
          "f1=Q is stalemate: White has no legal move and is not in check. Leave h3 available instead.",
      },
      f2f1b: {
        reply: null,
        terminal: "insufficient-material",
        explanation:
          "f1=B is an immediate draw by insufficient material. A lone bishop cannot mate a lone king.",
      },
      f2f1n: {
        reply: null,
        terminal: "insufficient-material",
        explanation:
          "f1=N+ is an immediate draw by insufficient material. A lone knight cannot mate a lone king.",
      },
    },
  },
];

export function solvesAdvancedTactic(
  tactic: AdvancedTactic,
  uciMove: string,
): boolean {
  try {
    const board = new Chess(tactic.fen);
    board.move({
      from: uciMove.slice(0, 2),
      to: uciMove.slice(2, 4),
      promotion: uciMove[4],
    });
    return advancedTacticLine(tactic, uciMove) !== undefined;
  } catch {
    return false;
  }
}

/** Each accepted root owns its reply and follow-up, not the model's reply. */
export function advancedTacticLine(
  tactic: AdvancedTactic,
  root: string = tactic.answer,
  defence = 0,
) {
  if (root === tactic.answer) {
    const branch = defence > 0 ? tactic.defences?.[defence - 1] : undefined;
    return {
      moves: [root, ...(branch?.continuation ?? tactic.continuation ?? [])],
      explanation: branch?.explanation ?? tactic.explanation,
    };
  }
  const alternative = tactic.alternates?.[root];
  if (!alternative) return undefined;
  return {
    moves: [root, ...alternative.continuation],
    explanation: alternative.explanation,
  };
}

/** Return only a defence verified for this exact position and attempted move. */
export function advancedTacticRefutation(
  tactic: AdvancedTactic,
  fen: string,
  move: string,
) {
  return fen === tactic.fen
    ? tactic.refutations?.[move]
    : tactic.continuationRefutations?.[fen]?.[move];
}
