// Exact normalized licensed v3/v4 score, with independently screened alternatives.
export const carlsenRookGames = [
  {
    id: "artemiev-carlsen-rook-2026",
    title: "Artemiev vs Carlsen · Rook ending",
    subtitle: "Coach study: activate the king and escort an advanced pawn",
    year: 2026,
    side: "b",
    source:
      "https://lichess.org/broadcast/total-chess-world-championship-tour-pilot-2026-finals/armageddon/NP95wvlW/xEBTZPuQ",
    sourceGameId: "xEBTZPuQ",
    sourceCorpusVersion:
      "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12",
    sourceLicense: "CC BY-SA 4.0",
    pgn: '[Event "2026 Total Chess World Championship Tour Pilot Knockout Combined"]\n[Site "Budapest, HU"]\n[Date "2026.11.20"]\n[Round "32"]\n[White "Artemiev, Vladislav"]\n[Black "Carlsen, Magnus"]\n[Result "0-1"]\n[WhiteTitle "GM"]\n[BlackTitle "GM"]\n[WhiteElo "2653"]\n[BlackElo "2823"]\n[Board "9"]\n[Opening "Nimzo-Larsen Attack: Polish Variation"]\n[ECO "A01"]\n[UTCTime "18:23:59"]\n[UTCDate "2026.11.20"]\n[TimeControl "600"]\n[WhiteFideId "24101605"]\n[BlackFideId "1503014"]\n[Variant "Standard"]\n[BroadcastName "Total Chess World Championship Tour Pilot 2026 | Finals"]\n[BroadcastURL "https://lichess.org/broadcast/total-chess-world-championship-tour-pilot-2026-finals/armageddon/NP95wvlW"]\n[GameURL "https://lichess.org/broadcast/total-chess-world-championship-tour-pilot-2026-finals/armageddon/NP95wvlW/xEBTZPuQ"]\n\n1. b3 b5 2. Bb2 Bb7 3. e3 Nf6 4. Nf3 b4 5. g3 e6 6. Bg2 Be7 7. O-O O-O 8. a3 a5 9. d3 c5 10. Nbd2 Nc6 11. Ne5 d5 12. Qe2 Nxe5 13. Bxe5 Nd7 14. Bb2 Bf6 15. Rfb1 Bc3 16. Ra2 Qf6 17. Nf3 h6 18. d4 Ba6 19. Qd1 cxd4 20. Nxd4 Bxb2 21. Rbxb2 Nc5 22. axb4 axb4 23. Qe1 Ne4 24. Bxe4 dxe4 25. Nc6 Qf3 26. Ne5 Qh5 27. Ra5 Be2 28. Rba2 Rxa5 29. Rxa5 Bf3 30. Qa1 Qh3 31. Qf1 Qf5 32. h3 Rc8 33. Nc6 Qf6 34. Ra6 Kh7 35. Nd4 Qg5 36. Ra4 Qc5 37. Qe1 e5 38. Nxf3 exf3 39. Qxb4 Qxb4 40. Rxb4 Rxc2 41. g4 Rb2 42. h4 Kg6 43. Rb7 f6 44. b4 h5 45. gxh5+ Kxh5 46. Rxg7 Kxh4 47. Rh7+ Kg4 48. Rg7+ Kf5 49. Rb7 Ke4 50. b5 Kd3 51. Rf7 Ke2 52. Rxf6 Rb1+ 53. Kh2 Kxf2 54. e4 Ke2 55. b6 0-1',
    points: [
      {
        ply: 97,
        alternateUcis: ["e5e4", "f5g4"],
        prompt: "Your king can march toward f2. Find Carlsen’s first step.",
        hint: "Bring the king one square closer to the advanced f3 pawn. Other active plans can also be strong.",
        explanation:
          "Carlsen chose 49…Ke4, centralizing the king and heading toward f2. White played 50.b5 and Carlsen continued …Kd3. In the engine study, …e4 and …Kg4 were also sound; the historical move was not the only good choice.",
      },
      {
        ply: 101,
        alternateUcis: ["f6f5", "e5e4", "d3d2", "b2b5", "b2b1"],
        prompt:
          "Support the f-pawn and threaten f2. Where did Carlsen put his king?",
        hint: "Find a king move that reaches the second rank and guards f3. Rook checks and pawn advances may also win.",
        explanation:
          "51…Ke2 escorts the f3 pawn and puts pressure on f2. The game continued 52.Rxf6 Rb1+ 53.Kh2 Kxf2. Our fixed-budget engine check also found strong rook, king and pawn alternatives. Follow the actual continuation for the lesson, not a claim that only this move wins.",
      },
    ],
  },
] as const;
