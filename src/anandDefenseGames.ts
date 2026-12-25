// Two exact licensed normalized scores; source file and legal replay are verified in tests.
export const anandDefenseGames = [
  {
    id: "anand-nie-blitz-2026",
    title: "Anand vs Nie · World Team Blitz 2026",
    subtitle: "Coach study: answer check without losing material (3+2)",
    year: 2026,
    side: "w",
    source:
      "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-blitz-pool-a/round-10/AxRMXJHd/X48w7T7e",
    sourceGameId: "X48w7T7e",
    sourceCorpusVersion:
      "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12",
    sourceLicense: "CC BY-SA 4.0",
    pgn: '[Event "Round 10: Anand, Viswanathan - Nie, Xinyang"]\n[Site "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-blitz-pool-a/round-10/AxRMXJHd/X48w7T7e"]\n[Date "2026.06.20"]\n[Round "10.19"]\n[White "Anand, Viswanathan"]\n[Black "Nie, Xinyang"]\n[Result "1-0"]\n[WhiteTitle "GM"]\n[BlackTitle "IM"]\n[WhiteElo "2704"]\n[BlackElo "2356"]\n[Opening "Scandinavian Defense: Main Line"]\n[ECO "B01"]\n[UTCTime "10:07:13"]\n[UTCDate "2026.06.20"]\n[TimeControl "3+2"]\n[WhiteTeam "Chess United"]\n[WhiteFideId "5000017"]\n[BlackTeam "Chongqing Kylin Chess Club"]\n[BlackFideId "8607222"]\n[Variant "Standard"]\n[BroadcastName "FIDE World Team Rapid & Blitz Chess Championships 2026 | Blitz | Pool A"]\n[BroadcastURL "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-blitz-pool-a/round-10/AxRMXJHd"]\n[GameURL "https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-blitz-pool-a/round-10/AxRMXJHd/X48w7T7e"]\n\n1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 c6 5. Nf3 Bf5 6. Bd2 e6 7. Bc4 Nf6 8. Qe2 Qc7 9. O-O-O Nbd7 10. Nh4 Bg6 11. Nxg6 hxg6 12. h4 b5 13. Bd3 Be7 14. g4 b4 15. Ne4 Nd5 16. Qf3 Qa5 17. Kb1 Rb8 18. Bc4 N7f6 19. Ng5 Qc7 20. h5 gxh5 21. gxh5 Nc3+ 22. Bxc3 bxc3 23. Qxc3 Qf4 24. Nh3 Ne4 25. Qe1 Qh4 26. Bd3 Nf6 27. Qe5 Rb6 28. Ng5 Qxf2 29. Qc7 Qxd4 30. Bb5 1-0',
    points: [
      {
        ply: 42,
        prompt:
          "Nc3 forks your king and rook on d1. Which capture avoids losing material?",
        hint: "Compare taking with the bishop, the b-pawn and the queen. What happens to the rook on d1 if the king moves?",
        explanation:
          "The bishop capture answers the check and removes the fork. The actual game continued 22…bxc3 23.Qxc3 Qf4. Taking with the b-pawn allows …bxc3+; moving the king leaves …Nxd1. In our five-reply engine check, Bxc3 was the only reply keeping a positive White evaluation.",
      },
    ],
  },
  {
    id: "erigaisi-anand-blitz-2026",
    title: "Erigaisi vs Anand · Tata Steel India Blitz 2026",
    subtitle: "Coach study: choose the most resilient defense when worse (3+2)",
    year: 2026,
    side: "b",
    source:
      "https://lichess.org/broadcast/tata-steel-india-rapid--blitz-2026--blitz-men/round-13/29N34WKw/zLHj5psC",
    sourceGameId: "zLHj5psC",
    sourceCorpusVersion:
      "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12",
    sourceLicense: "CC BY-SA 4.0",
    pgn: '[Event "Tata Steel India Blitz"]\n[Site "https://lichess.org/broadcast/tata-steel-india-rapid--blitz-2026--blitz-men/round-13/29N34WKw/zLHj5psC"]\n[Date "2026.01.06"]\n[Round "13.1"]\n[White "Erigaisi Arjun"]\n[Black "Anand, Viswanathan"]\n[Result "1-0"]\n[WhiteTitle "GM"]\n[BlackTitle "GM"]\n[WhiteElo "2777"]\n[BlackElo "2720"]\n[Opening "Queen\'s Gambit Declined: Barmen Variation"]\n[ECO "D37"]\n[UTCTime "21:45:52"]\n[UTCDate "2026.01.06"]\n[TimeControl "3+2"]\n[WhiteFideId "35009192"]\n[BlackFideId "5000017"]\n[Variant "Standard"]\n[BroadcastName "Tata Steel India Rapid & Blitz 2026 | Blitz Men"]\n[BroadcastURL "https://lichess.org/broadcast/tata-steel-india-rapid--blitz-2026--blitz-men/round-13/29N34WKw"]\n[GameURL "https://lichess.org/broadcast/tata-steel-india-rapid--blitz-2026--blitz-men/round-13/29N34WKw/zLHj5psC"]\n\n1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Nf3 Nbd7 5. Qc2 dxc4 6. e4 c5 7. Bxc4 cxd4 8. Nxd4 Ne5 9. Bb5+ Bd7 10. O-O a6 11. Bxd7+ Qxd7 12. Rd1 Rc8 13. Bf4 Ng6 14. Bg3 Nh5 15. Nf5 Qc6 16. Nd6+ Bxd6 17. Bxd6 e5 18. g3 Nf6 19. Ba3 Nf8 20. Rd6 Qc4 21. Rb6 Rc7 22. Bd6 Rc6 23. Rxc6 Qxc6 24. Bxe5 N8d7 25. Bd4 O-O 26. Rd1 Rc8 27. e5 Nd5 28. Qe4 Nxc3 29. Qxc6 Ne2+ 30. Kf1 Nxg3+ 31. hxg3 bxc6 32. f4 h5 33. Ke2 g6 34. Be3 Nf8 35. Kf3 Ne6 36. Rd7 c5 37. Ra7 Rc6 38. Ke4 Rb6 39. b3 Rb5 40. Rxa6 Kg7 41. Ra4 Rb7 42. Ra5 Rb4+ 43. Kd5 Rb8 44. Bxc5 1-0',
    points: [
      {
        ply: 31,
        prompt:
          "Black is already worse and Nd6 gives check. Which capture limits the damage?",
        hint: "Compare the bishop on f8 and queen on c6. Capture the checking knight with the less valuable piece.",
        explanation:
          "The bishop capture removes the checking knight without exposing the queen. The actual reply was 17.Bxd6. Among all five legal check evasions, this was the least damaging in our engine check, but White still had a clear advantage. A good defensive move does not necessarily save a lost game.",
      },
    ],
  },
] as const;
