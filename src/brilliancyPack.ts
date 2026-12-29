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
  goal?: "mate" | "stalemate";
  completionLabel?: "Correct";
  continuation?: string[];
  hints: readonly [string, string, string];
  explanation: string;
  refutations?: Record<string, { reply: string; explanation: string }>;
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
      "Black’s knight on d7 is the sole piece guarding d8 against your rook and bishop. Find the brilliant move that forces checkmate.",
    answer: "b3b8",
    continuation: ["d7b8", "d1d8"],
    hints: [
      "Theme: Deflect the d7-knight away from defending d8.",
      "Offer your queen on b8 with check so the knight must leave d7.",
      "16. Qb8+!! Nxb8 17. Rd8#.",
    ],
    explanation:
      "16. Qb8+!! sacrifices the queen to drag Black’s knight off d7, clearing the way for 17. Rd8# supported by the g5-bishop.",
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
      "Black’s queenside king looks sheltered behind c6 and b7. Find the brilliant sacrifice that rips open the criss-cross diagonals.",
    answer: "c3c6",
    continuation: ["b7c6", "e2a6"],
    hints: [
      "Theme: Boden’s Mate uses two crisscrossing bishops to seal every escape square.",
      "Eliminate the c6-pawn with your queen so the b7-pawn is drawn off the b-file.",
      "1. Qxc6+!! bxc6 2. Ba6#.",
    ],
    explanation:
      "1. Qxc6+!! forces 1…bxc6 (since Bf4 controls b8), opening the f1–a6 diagonal for 2. Ba6#.",
  },
  {
    id: "anastasia-double-sacrifice",
    category: "brilliance",
    tier: "GM Brilliance",
    motif: "King-corridor queen sacrifice",
    title: "Anastasia’s Net · Ne7+ & Qxh7+!!",
    fen: "5rk1/pp3ppp/8/3N3Q/8/4R3/PPP2PPP/6K1 w - - 0 1",
    prompt:
      "Coordinate your knight, queen, and rook to seal the g-file flight squares and blast open the h-file for checkmate.",
    answer: "d5e7",
    continuation: ["g8h8", "h5h7", "h8h7", "e3h3"],
    hints: [
      "Theme: Anastasia’s Mate—a knight on e7 takes away g8 and g6 while a rook mates on the h-file.",
      "Check on e7 first, then sacrifice the queen on h7 to open the h-file.",
      "1. Ne7+! Kh8 2. Qxh7+!! Kxh7 3. Rh3#.",
    ],
    explanation:
      "After 1. Ne7+! Kh8 seals g8 and g6, 2. Qxh7+!! forces 2…Kxh7 into the 3. Rh3# corridor.",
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
    continuation: ["f8g8", "h6f7"],
    hints: [
      "Theme: Smothered mate—box the king in with its own pieces.",
      "Sacrifice your queen on g8; Black’s king cannot take because Nh6 guards g8.",
      "1. Qg8+!! Rxg8 2. Nf7#.",
    ],
    explanation:
      "1. Qg8+!! forces 1…Rxg8 because the h6-knight protects g8, locking Black’s king in for 2. Nf7#.",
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
      "1. Bxh7+ Kxh7 2. Ng5+ Kg8 3. Qh5 illustrates the Greek Gift attack on h7 and f7. This is a model line, not a claim that these are Black’s only replies or White’s only winning moves.",
  },
  {
    id: "reti-double-check-brilliancy",
    category: "motifs",
    tier: "GM Brilliance",
    motif: "Double-check queen sacrifice",
    title: "Réti–Tartakower Brilliancy · Qd8+!!",
    fen: "rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 9",
    prompt:
      "Black’s king is uncastled on e8 and lined up with your d1-rook. Find Réti’s immortal queen sacrifice leading to forced checkmate.",
    answer: "d3d8",
    continuation: ["e8d8", "d2g5", "d8c7", "g5d8"],
    hints: [
      "Theme: Drag the king onto the open d-file so your d2-bishop and d1-rook unleash a double check.",
      "Sacrifice your queen on d8 with check, then deliver double check with Bg5+.",
      "9. Qd8+!! Kxd8 10. Bg5+! Kc7 11. Bd8#.",
    ],
    explanation:
      "9. Qd8+!! Kxd8 lures the king into 10. Bg5+!—a double check that forces the king to c7 (11. Bd8#) or e8 (11. Rd8#).",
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
      "Your b2-bishop and g3-rook converge on g7 while Black’s queen sits undefended on a5. Find the model windmill that wins the queen.",
    answer: "g3g7",
    continuation: ["g8h8", "g7g5", "f8f6", "g5a5"],
    hints: [
      "Theme: Torre–Lasker Windmill—use a discovered check from Bb2 to line your rook up with Black’s loose queen.",
      "Capture on g7 with check first, then drop the rook to the fifth rank with discovered check.",
      "1. Rxg7+! Kh8 2. Rg5+! Rf6 3. Rxa5 wins Black’s queen.",
    ],
    explanation:
      "1. Rxg7+! Kh8 sets up the lethal discovered check 2. Rg5+!, attacking Qa5 while checking Kh8 so Black cannot save the queen.",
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
      "1…Rxe2! 2. Rxd8+ Bf8 stops mate and leaves Black a full rook ahead.",
    ],
    explanation:
      "1…Rxe2! wins because 2. Rxd8+ is met calmly by 2…Bf8, leaving Black with a decisive extra rook and safe king.",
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
];

export const advancedTacticsProgressKey = "chesslens-advanced-tactics-v1";

export function isAdvancedTacticsProgress(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= advancedTactics.length &&
    value.every(
      (id) =>
        typeof id === "string" && advancedTactics.some((t) => t.id === id),
    )
  );
}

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
) {
  if (root === tactic.answer) {
    return {
      moves: [root, ...(tactic.continuation ?? [])],
      explanation: tactic.explanation,
    };
  }
  const alternative = tactic.alternates?.[root];
  if (!alternative) return undefined;
  return {
    moves: [root, ...alternative.continuation],
    explanation: alternative.explanation,
  };
}
