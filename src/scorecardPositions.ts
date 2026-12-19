// Original composed positions. All legal first moves graded using Lichess Syzygy WDL.
type Position = { fen: string; accepted: readonly string[]; rationale: string };
export const scorecardPairs: readonly {
  id: string;
  objective: string;
  before: Position;
  after: Position;
}[] = [
  {
    id: "king-removes-check",
    objective: "Find a move that keeps the win.",
    before: {
      fen: "8/1kP5/8/8/R1Kr4/8/8/8 w - - 0 1",
      accepted: ["c4d4"],
      rationale:
        "Kxd4 removes the checking rook, leaving your rook and passed pawn against the bare king. The other legal responses lose the win.",
    },
    after: {
      fen: "4k3/8/P4Kr1/8/8/8/8/7R w - - 0 1",
      accepted: ["f6g6"],
      rationale:
        "Kxg6 removes the checking rook, leaving your rook and passed pawn against the bare king. Moving away from the check does not keep the win.",
    },
  },
  {
    id: "active-defence",
    objective: "Find a move that saves the draw.",
    before: {
      fen: "8/7k/P7/6r1/2R4K/8/8/8 b - - 0 1",
      accepted: ["g5a5", "g5b5"],
      rationale:
        "Ra5 attacks the passed pawn from behind; Rb5 keeps the rook active on the queenside. Both hold the draw.",
    },
    after: {
      fen: "5r2/P7/3k4/R7/7K/8/8/8 b - - 0 1",
      accepted: ["f8a8", "f8h8"],
      rationale:
        "Ra8 blockades the passed pawn, while Rh8+ gains a checking tempo. Both hold the draw.",
    },
  },
  {
    id: "convert-passer",
    objective: "Find a move that keeps the win.",
    before: {
      fen: "8/4K3/2r3P1/3k4/8/1R6/8/8 w - - 0 1",
      accepted: ["b3b5", "b3d3", "b3g3", "e7f7", "g6g7"],
      rationale:
        "g7 advances the passed pawn, Rg3 or Kf7 supports it, and Rb5+ or Rd3+ improves the rook with tempo. All five preserve a win.",
    },
    after: {
      fen: "8/8/r1P1K2k/8/8/8/8/6R1 w - - 0 1",
      accepted: ["e6d5", "e6d6", "e6d7", "g1c1", "g1h1"],
      rationale:
        "Rc1 supports the passed pawn from behind and Rh1+ checks. Kd7, Kd6 and Kd5 keep the king involved in conversion. All five preserve a win.",
    },
  },
];
