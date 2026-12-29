// Exact verified licensed corpus score; alternatives screened at two completed depths.
export const anandOpeningGames = [
  {
    id: "anand-gao-najdorf-2026",
    title: "Anand vs Gao · Najdorf English Attack",
    subtitle:
      "Coach study: opposite-side castling and pawn expansion · Blitz 3+2",
    year: 2026,
    side: "w",
    source:
      "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-blitz-pool-a/round-6/uq6Cjjm3/8KjYJtSW",
    sourceGameId: "8KjYJtSW",
    sourceCorpusVersion:
      "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12",
    sourceLicense: "CC BY-SA 4.0",
    pgn: '[Event "Round 6: Anand, Viswanathan - Gao, Rui"]\n[Site "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-blitz-pool-a/round-6/uq6Cjjm3/8KjYJtSW"]\n[Date "2026.06.20"]\n[Round "6.19"]\n[White "Anand, Viswanathan"]\n[Black "Gao, Rui"]\n[Result "1-0"]\n[WhiteTitle "GM"]\n[BlackTitle "GM"]\n[WhiteElo "2704"]\n[BlackElo "2475"]\n[Opening "Sicilian Defense: Najdorf Variation, English Attack"]\n[ECO "B90"]\n[UTCTime "08:19:07"]\n[UTCDate "2026.06.20"]\n[TimeControl "3+2"]\n[WhiteTeam "Chess United"]\n[WhiteFideId "5000017"]\n[BlackTeam "Fearless Knights of Hong Kong China Chess Sch"]\n[BlackFideId "8602387"]\n[Variant "Standard"]\n[BroadcastName "FIDE World Team Rapid & Blitz Chess Championships 2026 | Blitz | Pool A"]\n[BroadcastURL "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-blitz-pool-a/round-6/uq6Cjjm3"]\n[GameURL "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-blitz-pool-a/round-6/uq6Cjjm3/8KjYJtSW"]\n\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be7 8. f3 Be6 9. Qd2 O-O 10. O-O-O Nbd7 11. g4 b5 12. Rg1 Nb6 13. g5 Nh5 14. Nd5 Bxd5 15. exd5 Qc7 16. Na5 Nxd5 17. Qxd5 Qxa5 18. Kb1 g6 19. c4 Ng7 20. cxb5 axb5 21. Bxb5 Nf5 22. Bd2 Qa7 23. Bc4 Ne3 24. Bxe3 Qxe3 25. h4 Rac8 26. Bb3 Rc7 27. Rc1 Qa7 28. Rgf1 Kg7 29. Rxc7 Qxc7 30. f4 exf4 31. Rxf4 f5 32. Qd4+ Bf6 33. gxf6+ Rxf6 34. Rf1 Qe7 35. a4 h5 36. a5 Kh6 37. Qd2+ Kg7 38. Re1 Qa7 39. Qd5 Rf8 40. Qxd6 Qxa5 41. Qe7+ 1-0',
    points: [
      {
        ply: 16,
        historicalChoice: true,
        alternateUcis: ["d1d3"],
        prompt:
          "Prepare queenside castling in the Najdorf English Attack. Find Anand’s queen move or a screened alternative.",
        hint: "Move the queen off d1 while supporting the bishop on e3.",
        explanation:
          "9.Qd2 clears d1 for long castling and supports Be3. Qd3 also clears the path and supports e3. In the recorded game Black castled kingside with ...O-O.",
      },
      {
        ply: 18,
        historicalChoice: true,
        prompt:
          "Anand has cleared d1. Which move secures his king on the opposite wing?",
        hint: "Castle queenside: the king moves to c1 and the rook to d1.",
        explanation:
          "10.O-O-O puts the king on c1 and the rook on d1. With opposite-side kings, each pawn attack matters; Black continued ...Nbd7.",
      },
      {
        ply: 20,
        historicalChoice: true,
        alternateUcis: ["a2a3", "c3d5"],
        prompt:
          "With opposite-side castling, find Anand’s kingside expansion or a screened positional alternative.",
        hint: "Advance the g-pawn to challenge Black’s kingside.",
        explanation:
          "11.g4 gains kingside space. Black immediately played ...b5, starting queenside counterplay. a3 prepares to slow that expansion, while Nd5 contests the center; neither was Anand’s recorded move.",
      },
      {
        ply: 24,
        historicalChoice: true,
        alternateUcis: ["b3a5", "d2f2"],
        prompt:
          "After Rg1 and ...Nb6, find Anand’s pawn advance with tempo or a screened alternative.",
        hint: "The pawn on g4 can attack the knight on f6.",
        explanation:
          "13.g5 attacks Nf6, gaining time for the attack. Black replied ...Nh5. Na5 and Qf2 are screened positional alternatives, not the recorded move. The game was blitz, so this is a study of plans rather than proof of an optimal repertoire.",
      },
    ],
  },
] as const;
