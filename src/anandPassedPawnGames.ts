// Exact licensed corpus score, with a stronger independently screened alternative.
export const anandPassedPawnGames = [
  {
    id: "anand-petrov-passed-pawn-2026",
    title: "Anand vs Petrov · Passed pawn",
    subtitle: "Coach study: exchange queens and advance with tempo",
    year: 2026,
    side: "w",
    source:
      "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-rapid-matches-11/round-6/SS4fknq6/lkZJ8nmn",
    sourceGameId: "lkZJ8nmn",
    sourceCorpusVersion:
      "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12",
    sourceLicense: "CC BY-SA 4.0",
    pgn: '[Event "Round 6: Anand, Viswanathan - Petrov, Nikita"]\n[Site "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-rapid-matches-11/round-6/SS4fknq6/lkZJ8nmn"]\n[Date "2026.06.18"]\n[Round "6.43"]\n[White "Anand, Viswanathan"]\n[Black "Petrov, Nikita"]\n[Result "1-0"]\n[WhiteTitle "GM"]\n[BlackTitle "GM"]\n[WhiteElo "2729"]\n[BlackElo "2551"]\n[Opening "Ruy Lopez: Morphy Defense, Classical Defense Deferred"]\n[ECO "C70"]\n[UTCTime "07:50:24"]\n[UTCDate "2026.06.18"]\n[TimeControl "15+10"]\n[WhiteTeam "Chess United"]\n[WhiteFideId "5000017"]\n[BlackTeam "Kidult Chess Academy Hong Kong"]\n[BlackFideId "4101286"]\n[Variant "Standard"]\n[BroadcastName "FIDE World Team Rapid & Blitz Chess Championships 2026 | Rapid | Matches 11+"]\n[BroadcastURL "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-rapid-matches-11/round-6/SS4fknq6"]\n[GameURL "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-rapid-matches-11/round-6/SS4fknq6/lkZJ8nmn"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Bc5 5. c3 Nge7 6. O-O Ng6 7. d4 Ba7 8. Be3 d6 9. Re1 O-O 10. h3 h6 11. Nbd2 Kh8 12. Nf1 exd4 13. cxd4 Nce7 14. d5 Bxe3 15. Nxe3 f5 16. Bc2 fxe4 17. Bxe4 Nf5 18. Rc1 Nf4 19. Qc2 Nh4 20. Nh2 Nhxg2 21. Bxg2 Bxh3 22. Be4 Qh4 23. Kh1 Rae8 24. f3 Nh5 25. Rg1 Ng3+ 26. Rxg3 Qxg3 27. Rg1 Qf4 28. Ng2 Qf6 29. Qxc7 Re7 30. Qb6 Rc8 31. b3 Bxg2+ 32. Rxg2 Rc1+ 33. Rg1 Rxg1+ 34. Qxg1 Rc7 35. Qe3 Qa1+ 36. Kg2 Qxa2+ 37. Kh3 Qb2 38. Bf5 Qe5 39. Qxe5 dxe5 40. Ng4 Rf7 41. Be4 Kg8 42. Nxe5 Rf6 43. Nc4 b5 44. Na5 Kf8 45. Kg4 Ke7 46. Nb7 g6 47. f4 Kd7 48. Nc5+ Kc7 49. b4 Rd6 50. Ne6+ Kb6 51. Nf8 a5 52. bxa5+ Kxa5 53. Nxg6 Kb4 54. f5 Kc4 55. Kf4 Kd4 56. Nf8 b4 57. Ne6+ Kc4 58. f6 Rd7 59. Kf5 b3 60. Kg6 b2 61. f7 Rxf7 62. Kxf7 b1=Q 63. Bxb1 Kxd5 64. Kf6 Kd6 65. Be4 h5 66. Bg2 h4 67. Kf5 h3 68. Bxh3 Kd5 69. Bf1 Kd6 70. Bg2 Ke7 71. Ke5 Kd7 72. Be4 Ke7 73. Bc6 Kf7 74. Nf4 Ke7 75. Ng6+ Kf7 76. Kf5 Kg7 77. Bd5 Kh7 78. Kf6 Kh6 79. Bg8 Kh5 80. Ne5 Kh4 81. Kf5 Kh3 82. Ng4 Kg2 83. Kf4 Kf1 84. Ke3 Kg2 85. Bd5+ Kg3 86. Ne5 Kh4 87. Kf4 Kh5 88. Kf5 Kh6 89. Kf6 Kh5 90. Bg8 Kh4 91. Kf5 Kg3 92. Ng4 Kh4 93. Kf4 Kh3 94. Ne3 Kh4 95. Bf7 Kh3 96. Be8 Kh4 97. Ng2+ Kh3 98. Kf3 Kh2 99. Nf4 Kg1 100. Bb5 Kh2 101. Kf2 Kh1 102. Kg3 Kg1 103. Nh3+ 1-0',
    points: [
      {
        ply: 76,
        prompt:
          "Can you trade queens so your d-pawn becomes a dangerous passer?",
        hint: "Capture the queen on e5. In the recorded game Black recaptured with the d6-pawn, leaving your d5-pawn free to advance.",
        explanation:
          "39.Qxe5 dxe5 exchanges queens and releases the d5-pawn. Across both fixed-budget MultiPV checks Qxe5 was the clearly preferred candidate. The game continues into a bishop-and-knight versus rook ending.",
      },
      {
        ply: 78,
        historicalChoice: true,
        alternateUcis: ["d5d6"],
        prompt:
          "The passed pawn can advance with tempo. Find the stronger continuation, or replicate Anand’s practical knight move.",
        hint: "Anand moved Ng4. Compare d6: the advancing pawn attacks the rook on c7.",
        explanation:
          "Anand played 40.Ng4 and still won. The engine preferred 40.d6 in both bounded searches (+303/+302 CP) over Ng4 (+185/+157); d6 attacks c7 and gains time. This is an engine-preferred alternative, not the move Anand actually played. The recorded continuation remains available in Review.",
      },
    ],
  },
] as const;
