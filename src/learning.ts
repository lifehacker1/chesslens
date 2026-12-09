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
export const lessons = [
  {
    id: "opposition",
    name: "Take the opposition",
    fen: "8/8/4k3/8/8/4K3/4P3/8 w - - 0 1",
    text: "Place the kings on the same file with one square between them, leaving Black to move. This is direct opposition; whether it wins depends on the pawn and king positions.",
    answer: "e3e4",
    hint: "Bring your king one square forward.",
  },
  {
    id: "passed",
    name: "Advance a passed pawn",
    fen: "6k1/8/2p5/4P3/8/8/8/6K1 w - - 0 1",
    text: "The e-pawn is passed: no enemy pawn can block or capture it from the same or an adjacent file ahead. Advance it one square. A passed pawn is not automatically a winning pawn.",
    answer: "e5e6",
    hint: "Advance the e-pawn.",
  },
  {
    id: "rook",
    name: "Rook behind the passer",
    fen: "6k1/8/8/4P3/8/R7/8/6K1 w - - 0 1",
    text: "Place your rook on the e-file behind your passed pawn. This illustrates supporting the pawn from behind, not a claim that this is the only good move.",
    answer: "a3e3",
    hint: "Move the rook along the third rank.",
  },
  {
    id: "queen-mate",
    name: "King and queen mate",
    fen: "7k/8/5KQ1/8/8/8/8/8 w - - 0 1",
    text: "Deliver checkmate in one move. Your king protects the queen and restricts escape squares. Remember: no legal moves without check is stalemate, not mate.",
    answer: "mate",
    hint: "Give a protected check close to the enemy king.",
  },
  {
    id: "rook-mate",
    name: "King and rook mate",
    fen: "7k/R7/6K1/8/8/8/8/8 w - - 0 1",
    text: "Deliver checkmate in one move. Your king cuts off escape squares while the rook checks along the back rank.",
    answer: "mate",
    hint: "Use the eighth rank.",
  },
  {
    id: "underpromotion",
    name: "Promote with check",
    fen: "8/2P5/k7/8/1K6/8/8/8 w - - 0 1",
    text: "Promote the c-pawn to a knight with check. This demonstrates a knight promotion checking a king on a6; it is a specific exercise, not a claim that a queen is worse.",
    answer: "c7c8n",
    hint: "A knight on c8 attacks a6.",
  },
  {
    id: "king-support",
    name: "Support the passed pawn",
    fen: "7k/8/4P3/8/3K4/8/8/8 w - - 0 1",
    text: "Move the king to e5 to support the pawn on e6. Active kings help pawns advance in the endgame.",
    answer: "d4e5",
    hint: "Move diagonally toward your pawn.",
  },
  {
    id: "rook-cutoff",
    name: "Cut off the king",
    fen: "4k3/8/8/8/8/R7/8/6K1 w - - 0 1",
    text: "Put the rook on a7 to cut the enemy king off from the seventh rank. This illustrates restricting the king before bringing your king closer.",
    answer: "a3a7",
    hint: "Use the seventh rank.",
  },
  {
    id: "lucena",
    name: "Lucena \u00b7 Build a bridge",
    fen: "3K4/3P1k2/8/8/8/8/r7/7R w - - 0 1",
    text: "Prepare to shield your king from side checks with a rook on the fourth rank.",
    answer: "h1h4",
    hint: "Lift the rook to h4.",
  },
  {
    id: "philidor",
    name: "Philidor \u00b7 Hold the sixth rank",
    fen: "4k3/8/r7/4K3/4P3/8/8/7R b - - 0 1",
    text: "Keep the attacking king off the sixth rank. Slide the defending rook one file toward the centre while holding the rank.",
    answer: "a6b6",
    hint: "Keep the rook on the sixth rank.",
  },
  {
    id: "bishop-knight",
    name: "Bishop vs knight \u00b7 Fork",
    fen: "2b1k3/8/8/1N6/8/8/8/6K1 w - - 0 1",
    text: "Fork the king and bishop with the knight.",
    answer: "b5d6",
    hint: "On d6 your knight attacks both back-rank pieces.",
  },
  {
    id: "queen-seventh",
    name: "Queen vs pawn on the seventh",
    fen: "8/8/8/8/8/3K4/3Qp3/4k3 w - - 0 1",
    text: "Remove the advanced pawn with check. Your king protects the capture square.",
    answer: "d2e2",
    hint: "Play Qxe2+.",
  },
  {
    id: "distant-opposition",
    name: "Distant opposition",
    fen: "3k4/8/8/8/8/8/2K5/8 w - - 0 1",
    text: "Take the distant opposition on the d-file. Leave five squares between the kings with Black to move.",
    answer: "c2d2",
    hint: "Step onto the d-file.",
  },
  {
    id: "triangulation",
    name: "Triangulation \u00b7 Lose a tempo",
    fen: "2k5/8/2K5/2P5/8/8/8/8 w - - 0 1",
    text: "Practise the triangle c6\u2013d5\u2013d6\u2013c6 against the indicated king replies. Return to c6 with Black to move.",
    answer: "c6d5",
    hint: "Begin the triangle on d5.",
    continuation: ["c8d8", "d5d6", "d8c8", "d6c6"],
  },
  {
    id: "breakthrough",
    name: "Pawn breakthrough",
    fen: "7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1",
    text: "Create a passed pawn by sacrificing the centre pawn and then the opposite wing pawn.",
    answer: "b5b6",
    hint: "Push b6. After ...axb6, offer the c-pawn.",
    continuation: ["a7b6", "c5c6", "b7c6", "a5a6"],
  },
  {
    id: "wrong-bishop",
    name: "Wrong-colored rook pawn",
    fen: "k7/8/1K6/P7/8/4B3/8/8 b - - 0 1",
    text: "The bishop cannot control a8. Stay close to the promotion corner and avoid being driven away.",
    answer: "a8b8",
    hint: "Slide to b8, keeping a8 within reach.",
  },
];
export function solvesLesson(lesson: (typeof lessons)[number], move: string) {
  try {
    const c = new Chess(lesson.fen);
    c.move(move);
    return lesson.answer === "mate" ? c.isCheckmate() : move === lesson.answer;
  } catch {
    return false;
  }
}
