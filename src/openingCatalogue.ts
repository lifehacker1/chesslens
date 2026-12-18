import { parseGame } from "./game";

// Historical scores contain only the recorded moves and basic game facts.
function modelGame(
  title: string,
  source: string,
  result: string,
  moves: string,
) {
  const [players, event] = title.split(" · ");
  const [white, black] = players.split(" vs ");
  return {
    title,
    white,
    black,
    event,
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
  {
    id: "slav",
    name: "Slav Defense",
    variation: "Slav main line",
    eco: "D15",
    white: "Challenge d5 with c4 and bring both knights into play.",
    black: "Support d5 with c6 while keeping the light-squared bishop free.",
    notes: {
      "6": "c6 reinforces d5.",
      "8": "Qb6 pressures b2 and contests the queenside.",
    },
    model: modelGame(
      "Rubinstein vs Alekhine \u00b7 Karlsbad 1911",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "1-0",
      "1.d4 d5 2.Nf3 Nf6 3.c4 c6 4.Nc3 Qb6 5.Qc2 Bg4 6.Bg5 Nbd7 7.e3 Ne4 8.Bf4 e6 9.Bd3 Qa5 10.O-O Nxc3 11.bxc3 Bxf3 12.gxf3 dxc4 13.Bxc4 Nb6 14.Qb3 Rd8 15.Be2 Bd6 16.Bg3 Bxg3 17.hxg3 O-O 18.f4 c5 19.Bf3 Rd7 20.a4 Nd5 21.Rfc1 g6 22.Qb5 Qxb5 23.axb5 cxd4 24.cxd4 b6 25.Rc4 f5 26.Rc6 Kf7 27.Bxd5 exd5 28.Rac1 Rfd8 29.Kf1 Ke7 30.Ke2 Rd6 31.R6c3 R6d7 32.Kd3 Ra8 33.Rc6 Rd6 34.Ke2 Rxc6 35.Rxc6 Kd7 36.f3 Re8 37.Kd3 Re7 38.g4 Re6 39.Rc1 Re7 40.Rh1 Ke6 41.Rc1 Kd7 42.Re1 Rf7 43.Ra1 Kd6 44.Rc1 Kd7 45.Rc6 Rf8 46.Ke2 Rf7 47.Kf2 Rf8 48.Kg3 Re8 49.Rc3 Re7 50.Kh4 h6 51.Kg3 h5 52.Kh4 Rh7 53.Kg5 fxg4 54.fxg4 hxg4 55.Kxg4 Rh1 56.Kg5 Rb1 57.Ra3 Rxb5 58.Rxa7+ Kd6 59.Kxg6 Rb3 60.f5 Rxe3 61.f6 Rg3+ 62.Kh7 Rf3 63.f7 Rf4 64.Kg7 Rg4+ 65.Kf6 Rf4+ 66.Kg5 Rf1 67.Kg6 Rg1+ 68.Kf6 Rf1+ 69.Kg7 Rg1+ 70.Kf8 Rd1 71.Ke8 Re1+ 72.Kd8 Rf1 73.Rd7+ Kc6 74.Ke8 Rf4 75.Re7 Kb5 76.Rc7",
    ),
  },
  {
    id: "scotch",
    name: "Scotch Game",
    variation: "Classical centre",
    eco: "C45",
    white:
      "Open the centre early and develop actively around the knight on d4.",
    black: "Attack e4 and develop with tempo against the central knight.",
    notes: {
      "5": "d4 challenges e5 immediately.",
      "7": "The knight recaptures on d4 and centralizes.",
    },
    model: modelGame(
      "Alekhine vs Cohn \u00b7 Stockholm 1912",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "1-0",
      "1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Nxd4 Nf6 5.e5 Qe7 6.f4 d6 7.Bb5 Bd7 8.Bxc6 bxc6 9.O-O dxe5 10.fxe5 Ng4 11.Nc3 Qh4 12.Nf3 Qh5 13.Ne4 Be7 14.Qd4 Be6 15.Bg5 Bxg5 16.Nexg5 O-O 17.h3 Nh6 18.Qe4 Bf5 19.Qxc6 Qg6 20.Qxg6 Bxg6 21.Nd4 Rab8 22.b3 Rfe8 23.Rad1 Rb6 24.c4 Rxe5 25.c5 Ra6 26.Nde6 Kh8 27.Rd8+ Ng8 28.Nxc7 Rxa2 29.Rfd1 f6 30.Rxg8+ Kxg8 31.Rd8+ Be8 32.Nxe8 Kf8 33.Nd6+ Ke7 34.Re8+ Kd7 35.Rxe5 fxe5 36.Nc4 Kc6 37.Ne4 Ra1+ 38.Kf2 Kd5 39.Kf3 a5 40.Ke2 a4 41.Ncd2 a3 42.b4 Rc1 43.Kd3 a2 44.Nb3 Rd1+ 45.Kc2 a1=Q 46.Nxa1 Rxa1 47.Nc3+ Kc6 48.Kd3 Rf1 49.g3 h5 50.Kc4 h4 51.b5+ Kd7 52.gxh4 Rf4+ 53.Kd5 Rxh4 54.c6+ Kc7 55.Kc5 Rxh3 56.b6+ Kb8 57.Nb5",
    ),
  },
  {
    id: "london",
    name: "London System",
    variation: "Queen\u2019s pawn game",
    eco: "D02",
    white:
      "Develop the dark-squared bishop before playing e3. Support d4 and prepare the e4 break.",
    black: "Contest the centre with d5 and challenge d4 with c5.",
    notes: {
      "1": "d4 controls e5 and establishes a central foothold.",
      "5": "Bf4 develops the bishop outside the future e3 pawn chain.",
    },
    model: modelGame(
      "Nimzowitsch vs Alekhine \u00b7 Vilnius 1912",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "0-1",
      "1.d4 d5 2.Nf3 c5 3.Bf4 Nc6 4.e3 Nf6 5.Nc3 Bg4 6.Bb5 e6 7.h3 Bh5 8.g4 Bg6 9.Ne5 Qb6 10.a4 a5 11.h4 h5 12.Nxg6 fxg6 13.gxh5 gxh5 14.Qe2 O-O-O 15.O-O-O Bd6 16.Bxd6 Rxd6 17.Bd3 c4 18.Bg6 Ne7 19.Rhg1 Qb4 20.Kd2 Rb6 21.f3 Rh6 22.Bf7 Nf5 23.Qh2 Qe7 24.Nb5 Qxf7 25.Na7+ Kd7 26.Qb8 Nd6 27.Rg5 Nfe8 28.Rdg1 Rf6 29.f4 g6 30.Kc1 Qh7 31.c3 Qf7 32.Kb1 Qe7 33.Ka2 Rf8 34.Nb5 Nxb5 35.axb5 Nc7 36.Qa7 Qd6 37.Rxg6 Nxb5 38.Rg7+ Kc6 39.Qxa5 Ra6",
    ),
  },
  {
    id: "french-classical",
    name: "French Defense",
    variation: "Classical",
    eco: "C11",
    white:
      "Use the e4 and d4 pawns to claim space. Develop the queen\u2019s knight before deciding whether to advance e5.",
    black: "Challenge the centre with d5; attack the pawn chain with c5.",
    notes: {
      "4": "The French pawn structure appears by transposition.",
      "6": "Nf6 attacks e4 and develops a defender of the kingside.",
    },
    model: modelGame(
      "Capablanca vs Alekhine \u00b7 St Petersburg 1914",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "1-0",
      "1.d4 e6 2.e4 d5 3.Nc3 Nf6 4.Bg5 h6 5.Bxf6 Qxf6 6.exd5 Bb4 7.Bb5+ c6 8.dxc6 Nxc6 9.Ne2 O-O 10.O-O Rd8 11.Ne4 Qh4 12.Bxc6 bxc6 13.f4 Ba6 14.c3 Bf8 15.Qe1 Qh5 16.Rf2 c5 17.Nxc5 Bxc5 18.dxc5 Qxc5 19.Nd4 Rd5 20.h3 Rad8 21.Qe3 e5 22.fxe5 Rxe5 23.Qf3 Qe7 24.Nc6 Re1+ 25.Rxe1 Qxe1+ 26.Kh2 Rd7 27.Nd4 Bd3 28.Qg3 Qb1 29.Qb8+ Kh7 30.Qe8 Rb7 31.Ne6 Bb5 32.Qc8 Re7 33.Nf8+ Kg8 34.Nd7+ Kh7 35.Qc5 Qe1 36.Qf5+ Kg8 37.Qxb5 Rxd7 38.Re2 Qd1 39.Re8+ Kh7 40.Qf5+ g6 41.Qe5 f6 42.Qxf6 Qd6+ 43.Qxd6 Rxd6 44.Re7+ Kg8 45.Rxa7",
    ),
  },
  {
    id: "english",
    name: "English Opening",
    variation: "Reversed Sicilian",
    eco: "A20",
    white:
      "Use the c-pawn to influence d5 and develop the knights toward the centre.",
    black:
      "Answer flank pressure with space in the centre and develop quickly.",
    notes: {
      "2": "e5 claims central space.",
      "6": "Nc6 develops with tempo against the knight on d4.",
    },
    model: modelGame(
      "Tartakower vs Alekhine \u00b7 Warsaw 1935",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "1/2-1/2",
      "1.c4 e5 2.Nf3 e4 3.Nd4 Nc6 4.Nxc6 dxc6 5.d3 exd3 6.Qxd3 Qxd3 7.exd3 Bf5 8.Be3 O-O-O 9.d4 Nf6 10.f3 Bb4+ 11.Nc3 Rhe8 12.Kf2 Bf8 13.Rd1 g6 14.Bd3 Bxd3 15.Rxd3 Bg7 16.Rhd1 Nd7 17.Bg5 Bf6 18.Bxf6 Nxf6 19.Re3 Nh5 20.g3 Ng7 21.Rxe8 Rxe8 22.Re1 Rxe1 23.Kxe1 Nf5 24.Ne2 Kd7 25.Kd2 Kd6 26.b4 b5 27.cxb5 cxb5 28.Kd3 Ke6 29.Nc3 c6 30.d5+ Kd6 31.Ke4 f6 32.dxc6 Kxc6 33.Nd5 Nd6+ 34.Kd4 Nf5+",
    ),
  },
  {
    id: "kings-indian",
    name: "King\u2019s Indian Defense",
    variation: "Classical main line",
    eco: "E97",
    white:
      "Develop behind a broad pawn centre and castle before opening files.",
    black: "Fianchetto the bishop and challenge the centre with e5.",
    notes: {
      "6": "Bg7 puts pressure on the long diagonal.",
      "14": "Nc6 increases pressure on d4.",
    },
    model: modelGame(
      "Prieditic vs Tal \u00b7 LAT 1954",
      "https://www.pgnmentor.com/players/Tal.zip",
      "0-1",
      "1.c4 Nf6 2.Nc3 g6 3.Nf3 Bg7 4.e4 d6 5.Be2 O-O 6.O-O e5 7.d4 Nc6 8.dxe5 Nxe5 9.Nxe5 dxe5 10.Qxd8 Rxd8 11.Bg5 c6 12.Rad1 Be6 13.f3 h6 14.Be3 Re8 15.Rd2 Nd7 16.Rfd1 Nf8 17.Na4 b6 18.Rd6 Rac8 19.Nc3 f5 20.b3 f4 21.Bc1 Bf6 22.Bb2 Be7 23.R6d3 Bc5+ 24.Kf1 Bd4 25.Na4 c5 26.Nc3 Kf7 27.Ba1 Bd7 28.Nd5 Ne6 29.Bc3 g5 30.Ke1 Rh8 31.Kd2 Rcg8 32.Rh1 h5 33.Kc1 g4 34.Rdd1 gxf3 35.Bxf3 Ng5 36.Bxd4 cxd4 37.Rhg1 h4 38.Rdf1 h3 39.gxh3 Bxh3 40.Rf2 Nxf3 41.Rxg8 Rxg8 42.Rxf3 Rg1+ 43.Kb2 Rg2+ 44.Ka3 Bg4 45.Rf1 Be2 46.Rh1 f3",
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
