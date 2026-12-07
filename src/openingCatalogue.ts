import { parseGame } from "./game";

// Historical scores contain only the recorded moves and basic game facts.
function modelGame(
  title: string,
  source: string,
  result: string,
  moves: string,
) {
  return {
    title,
    source,
    result,
    pgn: `[Result "${result}"]\n\n${moves} ${result}`,
  };
}

const catalogue = [
  {
    id: "italian",
    name: "Italian Game",
    variation: "Giuoco Piano",
    eco: "C54",
    white: "Develop the bishop toward f7 and prepare d4 with c3.",
    black: "Develop actively and challenge White’s centre before it settles.",
    notes: {
      5: "Bc4 develops with pressure on f7, a pawn defended only by the king.",
      7: "c3 prepares d4 and gives White a pawn that can recapture on d4.",
      9: "d4 attacks the bishop and contests the centre with tempo.",
    },
    model: modelGame(
      "Steinitz vs von Bardeleben · Hastings 1895",
      "https://chess-console.com/classics/steinitz-von-bardeleben-1895",
      "1-0",
      "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 d5 8. exd5 Nxd5 9. O-O Be6 10. Bg5 Be7 11. Bxd5 Bxd5 12. Nxd5 Qxd5 13. Bxe7 Nxe7 14. Re1 f6 15. Qe2 Qd7 16. Rac1 c6 17. d5 cxd5 18. Nd4 Kf7 19. Ne6 Rhc8 20. Qg4 g6 21. Ng5+ Ke8 22. Rxe7+ Kf8 23. Rf7+ Kg8 24. Rg7+ Kh8 25. Rxh7+",
    ),
  },
  {
    id: "ruy-lopez",
    name: "Ruy López",
    variation: "Berlin Defense",
    eco: "C65",
    white:
      "Pressure the c6 knight that supports e5, then decide how to challenge the centre.",
    black: "Develop the king’s knight and counterattack e4.",
    notes: {
      5: "Bb5 puts pressure on the knight defending e5.",
      6: "Nf6 is the Berlin Defense. Black attacks e4 immediately.",
      7: "Morphy chooses d4 to open the centre while Black’s king is still on e8.",
    },
    model: modelGame(
      "Morphy vs Anderssen · Paris 1858, game 3",
      "https://classicchess.com/games/morphy-paul-vs-anderssen-adolf-18581222/",
      "1-0",
      "1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. d4 Nxd4 5. Nxd4 exd4 6. e5 c6 7. O-O cxb5 8. Bg5 Be7 9. exf6 Bxf6 10. Re1+ Kf8 11. Bxf6 Qxf6 12. c3 d5 13. cxd4 Be6 14. Nc3 a6 15. Re5 Rd8 16. Qb3 Qe7 17. Rae1 g5 18. Qd1 Qf6 19. R1e3 Rg8 20. Rxe6",
    ),
  },
  {
    id: "queens-gambit",
    name: "Queen’s Gambit",
    variation: "Accepted",
    eco: "D20",
    white:
      "Offer the c-pawn to draw Black’s d-pawn away and open space in the centre.",
    black: "Take on c4, then challenge White’s centre while developing.",
    notes: {
      3: "c4 challenges d5 with a wing pawn while keeping White’s d-pawn in the centre.",
      4: "dxc4 accepts the gambit. Black can use the time White spends recovering the pawn.",
      6: "Anderssen uses e5 to counterattack immediately.",
    },
    model: modelGame(
      "Perigal vs Anderssen · London 1851",
      "https://historicchessgames.com/games/london-1851-perigal-anderssen-7/",
      "0-1",
      "1. d4 d5 2. c4 dxc4 3. Nc3 e5 4. d5 Bc5 5. e3 Nf6 6. Bxc4 a6 7. a3 O-O 8. Nge2 Nbd7 9. b4 Ba7 10. Bb2 Ng4 11. Ng3 f5 12. h3 Nxf2 13. d6+ Kh8 14. Kxf2 Qh4 15. Qh5 Qxc4 16. Ke1 f4 17. Nge4 Bxe3 18. Rd1 cxd6 19. Nxd6 Qb3 20. Ba1 Bd4 21. Rd3 Nf6 22. Qe2 Qe6 23. Nxc8 Qxc8 24. Kd2 Qf5 25. Rd1 Bxc3+ 26. Bxc3 e4 27. Rd4 Rac8 28. Ba1 f3 29. Qe3 fxg2 30. Ke1 Rc2 31. Qg1 Ng4 32. Rd8 Qf1+ 33. Qxf1 gxf1=Q#",
    ),
  },
  {
    id: "sicilian",
    name: "Sicilian Defense",
    variation: "Taimanov",
    eco: "B44",
    white: "Open the centre with d4 and use the space to develop quickly.",
    black:
      "Trade the c-pawn for a central pawn and develop against White’s centre.",
    notes: {
      2: "c5 contests d4 and creates an asymmetric pawn structure.",
      5: "d4 invites an exchange that opens lines for White’s pieces.",
      8: "e6 controls d5 and makes room for the f8 bishop.",
    },
    model: modelGame(
      "Morphy vs Anderssen · Paris 1858, game 9",
      "https://classicchess.com/games/morphy-paul-vs-anderssen-adolf-18581227/",
      "1-0",
      "1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 e6 5. Nb5 d6 6. Bf4 e5 7. Be3 f5 8. N1c3 f4 9. Nd5 fxe3 10. Nbc7+ Kf7 11. Qf3+ Nf6 12. Bc4 Nd4 13. Nxf6+ d5 14. Bxd5+ Kg6 15. Qh5+ Kxf6 16. fxe3 Nxc2+ 17. Ke2",
    ),
  },
  {
    id: "caro-kann",
    name: "Caro–Kann Defense",
    variation: "Main line",
    eco: "B15",
    white: "Build a pawn centre and recapture on e4 with the developed knight.",
    black: "Prepare d5 with c6, then develop against White’s centre.",
    notes: {
      2: "c6 prepares a supported d5 without blocking Black’s light-squared bishop.",
      4: "d5 directly challenges e4.",
      7: "Nxe4 recovers the pawn and puts the knight on a central square.",
      8: "Nf6 develops with an attack on the e4 knight.",
    },
    model: modelGame(
      "Réti vs Tartakower · Vienna 1910",
      "https://eloleague.in/games/reti-vs-tartakower-1910",
      "1-0",
      "1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nf6 5. Qd3 e5 6. dxe5 Qa5+ 7. Bd2 Qxe5 8. O-O-O Nxe4 9. Qd8+ Kxd8 10. Bg5+ Kc7 11. Bd8#",
    ),
  },
];

export const masterOpenings = catalogue.map(({ notes, ...opening }) => {
  const replay = parseGame(opening.model.pgn);
  const checkpoints = Object.entries(notes).map(([ply, explanation]) => ({
    ply: Number(ply),
    explanation,
  }));
  const end = checkpoints.at(-1)!.ply;
  return {
    ...opening,
    replay,
    checkpoints,
    line: replay.moves.slice(0, end),
    fens: replay.fens.slice(0, end + 1),
  };
});
