// Versioned first-decision pilot; source and grading evidence kept in data/master-coaching.
// Answers appear in the app only after both forms.
export const checkEvasionPairs = [
  {
    id: "check-fork-1",
    objective: "Find the strongest legal response to check.",
    before: {
      fen: "r2qkb1r/1p1b1ppp/p2ppn2/1N4B1/4P3/P1N5/1Pn2PPP/R2QKB1R w KQkq - 0 11",
      accepted: ["d1c2"],
      rationale:
        "Qxc2 takes the knight and saves the rook on a1. Both king moves allow ...Nxa1.",
      source:
        "https://lichess.org/broadcast/rubinstein-chess-festival-2026-blitz-otwarcia/round-10/x1G2WIUt/Hc2x332k",
    },
    after: {
      fen: "r3bk2/pp6/5p2/3N3q/4Q3/5nP1/PP3P2/R3R1K1 w - - 3 26",
      accepted: ["g1g2"],
      rationale:
        "Kg2 allows ...Nxe1 but retains the queen and enough compensation. Qxf3 loses the queen to ...Qxf3; Kf1 allows ...Nd2+.",
      source:
        "https://lichess.org/broadcast/2026-mind-sports-olympiad-london-rapid-open/round-3/Z5NjqJwe/bl0v0HJk",
    },
  },
  {
    id: "check-fork-2",
    objective: "Find the strongest legal response to check.",
    before: {
      fen: "r2q1rk1/2p3p1/p4n1p/1p2p3/4N3/PP1P1n1P/2P2RP1/R3Q1K1 w - - 0 18",
      accepted: ["f2f3"],
      rationale:
        "Rxf3 is more resilient than gxf3: it removes the checking knight without disturbing the kingside pawns. Moving the king leaves the queen on e1 exposed to the fork.",
      source:
        "https://lichess.org/broadcast/gct-saint-louis-rapid-blitz-2026-blitz/round-5/obsYDVMS/ZsEiFMvG",
    },
    after: {
      fen: "r2q2k1/1b1r1pbp/pp2p1p1/2p4n/P3P3/2N1Qn1P/1PP2PPB/2R1RBK1 w - - 0 23",
      accepted: ["e3f3"],
      rationale:
        "Qxf3 takes the checking knight while keeping the g-pawn shielding the king. With gxf3, ...Bd4 creates further pressure; Kh1 allows ...Nxe1.",
      source:
        "https://lichess.org/broadcast/leca-chess-open-2026/round-3/J9ohPvzk/RpLDo8Te",
    },
  },
  {
    id: "check-fork-3",
    objective: "Find the strongest legal response to check.",
    before: {
      fen: "r1b1r1k1/ppq2pbp/2p2Np1/4pn2/1PP5/4PNP1/PBQ2PBP/R2R2K1 b - - 0 16",
      accepted: ["g7f6"],
      rationale:
        "Bxf6 removes the knight with a bishop. Both king moves allow Nxe8, losing at least the exchange. Black is still worse after the best defense.",
      source:
        "https://lichess.org/broadcast/fide-world-senior-chess-championships-2026-women-65/round-9/ton8HvpM/fpDNrfSB",
    },
    after: {
      fen: "rn1qk1nr/ppNb1ppp/4p3/3pP3/1P1p1P2/P7/2P3PP/R1BQKBNR b KQkq - 0 9",
      accepted: ["d8c7"],
      rationale:
        "Qxc7 removes the checking knight and avoids ...Nxa8. Moving the king loses the rook. Black remains slightly worse in the fixed-budget engine check.",
      source:
        "https://lichess.org/broadcast/european-junior-chess-championship-2026-open/round-3/b8axHxCy/1OLrMRcR",
    },
  },
] as const;
