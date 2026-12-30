import { parseGame } from "./game";
import { exactOpeningCoverage } from "./openingCoverage";

export type OpeningRepertoire = "white" | "black";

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

const catalogue: Array<{
  id: string;
  name: string;
  variation: string;
  eco: string;
  repertoire: OpeningRepertoire;
  middlegameFocus: string;
  white: string;
  black: string;
  notes: Record<number, string>;
  model: ReturnType<typeof modelGame> & { sourceLicense?: string };
}> = [
  {
    id: "italian",
    name: "Italian Game",
    variation: "Giuoco Piano",
    eco: "C54",
    repertoire: "white",
    middlegameFocus: "Isolated queen’s pawn & central d5 break",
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
    repertoire: "white",
    middlegameFocus: "Punish an uncastled central king",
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
    id: "ruy-lopez-closed",
    name: "Ruy López · Closed",
    variation: "Morphy Defense",
    eco: "C84",
    repertoire: "white",
    middlegameFocus: "Closed-centre manoeuvring & worst-piece rerouting",
    white:
      "Maintain long-term central tension with c3 and d4 while routing the b1-knight toward g3 or f5.",
    black:
      "Kick the bishop with a6 and b5, castle safely, and contest the centre with c5 or d5.",
    notes: {
      5: "Bb5 pressures the c6-knight indirectly challenging e5.",
      6: "a6 asks White’s bishop to declare its intentions immediately.",
      11: "Re1 protects e4 so White can prepare c3 and d4 without losing the e-pawn.",
    },
    model: modelGame(
      "Karpov vs Unzicker · Nice Olympiad 1974",
      "https://www.pgnmentor.com/players/Karpov.zip",
      "1-0",
      "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5 10. Bc2 c5 11. d4 Qc7 12. Nbd2 Nc6 13. d5 Nd8 14. a4 Rb8 15. axb5 axb5 16. b4 Nb7 17. Nf1 Bd7 18. Be3 Ra8 19. Qd2 Rfc8 20. Bd3 g6 21. Ng3 Bf8 22. Ra2 c4 23. Bb1 Qd8 24. Ba7",
    ),
  },
  {
    id: "evans-gambit",
    name: "Evans Gambit",
    variation: "Accepted",
    eco: "C51",
    repertoire: "white",
    middlegameFocus: "The bishop pair & central king punishment",
    white:
      "Offer the b4-pawn to deflect Black’s bishop, seize the centre with c3 and d4, and open lines rapidly.",
    black:
      "Accept the wing pawn, then return material or strike back in the centre with d5 to finish development.",
    notes: {
      7: "b4 sacrifices a wing pawn to gain crucial central tempos.",
      9: "c3 attacks the bishop while preparing the immediate d4 break.",
      11: "d4 opens central files and diagonals before Black castles.",
    },
    model: modelGame(
      "Anderssen vs Dufresne · Berlin 1852",
      "https://www.pgnmentor.com/players/Anderssen.zip",
      "1-0",
      "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7#",
    ),
  },
  {
    id: "kings-gambit",
    name: "King’s Gambit",
    variation: "Accepted · Bishop’s Gambit",
    eco: "C33",
    repertoire: "white",
    middlegameFocus: "Open files & rapid piece sacrifices",
    white:
      "Offer the f-pawn to deflect Black’s e5-pawn, build an ideal d4 centre, and open the f-file.",
    black:
      "Hold or return the gambit pawn at the right moment to disrupt White’s king safety and counterattack.",
    notes: {
      3: "f4 challenges e5 immediately to pry open the f-file.",
      5: "Bc4 eyes f7 and invites Qh4+ so White’s rook stays active while Black’s queen becomes a target.",
    },
    model: modelGame(
      "Anderssen vs Kieseritzky · London 1851",
      "https://www.pgnmentor.com/players/Anderssen.zip",
      "1-0",
      "1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#",
    ),
  },
  {
    id: "vienna-game",
    name: "Vienna Game",
    variation: "Falkbeer Defense",
    eco: "C28",
    repertoire: "white",
    middlegameFocus: "Kingside f-pawn breaks & active piece play",
    white:
      "Develop Nc3 before deciding between a quiet positional setup or an aggressive f4 break.",
    black:
      "Develop both knights swiftly and prepare d5 to neutralize White’s kingside ambitions.",
    notes: {
      3: "Nc3 guards e4 while keeping the f-pawn free to advance.",
      5: "Bc4 targets f7 and controls the central d5 square.",
      7: "d3 supports e4 solidly while preparing f4 or Bg5.",
    },
    model: modelGame(
      "Alekhine vs Euwe · Amsterdam 1936",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "1-0",
      "1. e4 e5 2. Nc3 Nf6 3. Bc4 Nxe4 4. Qh5 Nd6 5. Bb3 Nc6 6. Nb5 g6 7. Qf3 f5 8. Qd5 Qe7 9. Nxc7+ Kd8 10. Nxa8 b6 11. d3 Bb7 12. h4 f4 13. Qf3 Bh6 14. Bd2 Nd4 15. Qg4 e4 16. Bc3 exd3+ 17. Kf1 Nxb3 18. axb3 Re8 19. cxd3 Bxa8 20. Rxa7",
    ),
  },
  {
    id: "scotch",
    name: "Scotch Game",
    variation: "Classical centre",
    eco: "C45",
    repertoire: "white",
    middlegameFocus: "Open central diagonals & bishop pair play",
    white:
      "Open the centre early and develop actively around the knight on d4.",
    black: "Attack e4 and develop with tempo against the central knight.",
    notes: {
      5: "d4 challenges e5 immediately.",
      7: "The knight recaptures on d4 and centralizes.",
    },
    model: modelGame(
      "Alekhine vs Cohn · Stockholm 1912",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "1-0",
      "1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Nxd4 Nf6 5.e5 Qe7 6.f4 d6 7.Bb5 Bd7 8.Bxc6 bxc6 9.O-O dxe5 10.fxe5 Ng4 11.Nc3 Qh4 12.Nf3 Qh5 13.Ne4 Be7 14.Qd4 Be6 15.Bg5 Bxg5 16.Nexg5 O-O 17.h3 Nh6 18.Qe4 Bf5 19.Qxc6 Qg6 20.Qxg6 Bxg6 21.Nd4 Rab8 22.b3 Rfe8 23.Rad1 Rb6 24.c4 Rxe5 25.c5 Ra6 26.Nde6 Kh8 27.Rd8+ Ng8 28.Nxc7 Rxa2 29.Rfd1 f6 30.Rxg8+ Kxg8 31.Rd8+ Be8 32.Nxe8 Kf8 33.Nd6+ Ke7 34.Re8+ Kd7 35.Rxe5 fxe5 36.Nc4 Kc6 37.Ne4 Ra1+ 38.Kf2 Kd5 39.Kf3 a5 40.Ke2 a4 41.Ncd2 a3 42.b4 Rc1 43.Kd3 a2 44.Nb3 Rd1+ 45.Kc2 a1=Q 46.Nxa1 Rxa1 47.Nc3+ Kc6 48.Kd3 Rf1 49.g3 h5 50.Kc4 h4 51.b5+ Kd7 52.gxh4 Rf4+ 53.Kd5 Rxh4 54.c6+ Kc7 55.Kc5 Rxh3 56.b6+ Kb8 57.Nb5",
    ),
  },
  {
    id: "petrov-defense",
    name: "Petrov’s Defense",
    variation: "Classical Attack",
    eco: "C42",
    repertoire: "black",
    middlegameFocus: "Symmetrical structure & outpost control",
    white:
      "Capture e5 safely, kick Black’s advanced e4-knight with d4, and press along the open e-file.",
    black:
      "Counterattack e4 rather than defending e5 passively, kick the e5-knight with d6, and equalize solidly.",
    notes: {
      4: "Nf6 counterattacks White’s e4-pawn immediately.",
      6: "d6 forces White’s advanced knight to retreat BEFORE Black recaptures on e4.",
      8: "Nxe4 restores material balance with active central development.",
    },
    model: modelGame(
      "Anand vs Kramnik · Bonn World Championship 2008",
      "https://www.pgnmentor.com/players/Kramnik.zip",
      "1/2-1/2",
      "1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6 4. Nf3 Nxe4 5. d4 d5 6. Bd3 Nc6 7. O-O Be7 8. c4 Nb4 9. Be2 O-O 10. Nc3 Bf5 11. a3 Nxc3 12. bxc3 Nc6 13. Re1 Re8 14. cxd5 Qxd5 15. Bf4 Rac8 16. h3 Be4 17. Qc1 Na5 18. Qe3 Bf8",
    ),
  },
  {
    id: "sicilian",
    name: "Sicilian Defense",
    variation: "Taimanov",
    eco: "B44",
    repertoire: "black",
    middlegameFocus: "Asymmetric c-file pressure & central counterplay",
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
    id: "sicilian-najdorf",
    name: "Sicilian · Najdorf",
    variation: "6.Bg5 Main Line",
    eco: "B90",
    repertoire: "black",
    middlegameFocus: "Outposts on d5 vs. half-open c-file counterattack",
    white:
      "Develop rapidly, fight for the d5 outpost, and launch direct pressure in the centre or kingside.",
    black:
      "Deny b5 with 5…a6, expand on the queenside with b5, and strike the centre via e5 or d5.",
    notes: {
      2: "c5 claims an asymmetrical share of the centre.",
      10: "a6 prevents Nb5/Bb5 and prepares dynamic queenside expansion with …b5.",
      12: "e6 shields d5 and f7 against immediate tactical sacrifices.",
    },
    model: modelGame(
      "Kasparov vs Topalov · Wijk aan Zee 1999",
      "https://www.pgnmentor.com/players/Kasparov.zip",
      "1-0",
      "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bg5 e6 7. f4 Be7 8. Qf3 Qc7 9. O-O-O Nbd7 10. g4 b5 11. Bxf6 Nxf6 12. g5 Nd7 13. f5 Nc5 14. f6 gxf6 15. gxf6 Bf8 16. Rg1 h5 17. Kb1 b4 18. Nce2 Bb7 19. Ng3 h4 20. Nh5 O-O-O",
    ),
  },
  {
    id: "sicilian-dragon",
    name: "Sicilian · Dragon",
    variation: "Yugoslav Attack",
    eco: "B76",
    repertoire: "black",
    middlegameFocus: "Opposite-side castling & hook-pawn storms",
    white:
      "Castle queenside, battery Be3+Qd2 to trade off the g7-bishop, and pry open the h-file with h4–h5.",
    black:
      "Unleash the g7-bishop down the long diagonal and race down the half-open c-file against White’s king.",
    notes: {
      10: "g6 prepares to fianchetto the dark-squared bishop onto the a1–h8 diagonal.",
      12: "Bg7 aims directly across the centre toward White’s queenside.",
      17: "O-O-O signals an all-out opposite-side castling race.",
    },
    model: modelGame(
      "Fischer vs Larsen · Portorož Interzonal 1958",
      "https://www.pgnmentor.com/players/Fischer.zip",
      "1-0",
      "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6 6. Be3 Bg7 7. f3 O-O 8. Qd2 Nc6 9. Bc4 Nxd4 10. Bxd4 Be6 11. Bb3 Qa5 12. O-O-O b5 13. Kb1 b4 14. Nd5 Bxd5 15. Bxd5 Rac8 16. Bb3 Rc7 17. h4 Qb5 18. h5 Rfc8 19. hxg6 hxg6 20. g4 a5 21. g5 Nh5 22. Rxh5 gxh5 23. g6 e5 24. gxf7+ Kf8 25. Be3 d5 26. exd5 Rxf7 27. d6 Rf6 28. Bg5 Qb7 29. Bxf6 Bxf6 30. d7 Rd8 31. Qd6+",
    ),
  },
  {
    id: "caro-kann",
    name: "Caro–Kann Defense",
    variation: "Main line",
    eco: "B15",
    repertoire: "black",
    middlegameFocus: "Solid pawn structure & seventh-rank activity",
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
    id: "french-classical",
    name: "French Defense",
    variation: "Classical",
    eco: "C11",
    repertoire: "black",
    middlegameFocus: "Closed-centre pawn chains & c5 base break",
    white:
      "Use the e4 and d4 pawns to claim space. Develop the queen’s knight before deciding whether to advance e5.",
    black: "Challenge the centre with d5; attack the pawn chain with c5.",
    notes: {
      4: "The French pawn structure appears by transposition.",
      6: "Nf6 attacks e4 and develops a defender of the kingside.",
    },
    model: modelGame(
      "Capablanca vs Alekhine · St Petersburg 1914",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "1-0",
      "1.d4 e6 2.e4 d5 3.Nc3 Nf6 4.Bg5 h6 5.Bxf6 Qxf6 6.exd5 Bb4 7.Bb5+ c6 8.dxc6 Nxc6 9.Ne2 O-O 10.O-O Rd8 11.Ne4 Qh4 12.Bxc6 bxc6 13.f4 Ba6 14.c3 Bf8 15.Qe1 Qh5 16.Rf2 c5 17.Nxc5 Bxc5 18.dxc5 Qxc5 19.Nd4 Rd5 20.h3 Rad8 21.Qe3 e5 22.fxe5 Rxe5 23.Qf3 Qe7 24.Nc6 Re1+ 25.Rxe1 Qxe1+ 26.Kh2 Rd7 27.Nd4 Bd3 28.Qg3 Qb1 29.Qb8+ Kh7 30.Qe8 Rb7 31.Ne6 Bb5 32.Qc8 Re7 33.Nf8+ Kg8 34.Nd7+ Kh7 35.Qc5 Qe1 36.Qf5+ Kg8 37.Qxb5 Rxd7 38.Re2 Qd1 39.Re8+ Kh7 40.Qf5+ g6 41.Qe5 f6 42.Qxf6 Qd6+ 43.Qxd6 Rxd6 44.Re7+ Kg8 45.Rxa7",
    ),
  },
  {
    id: "french-winawer",
    name: "French · Winawer",
    variation: "Poisoned Pawn / Main Line",
    eco: "C18",
    repertoire: "black",
    middlegameFocus: "Bishop pair vs. knight outposts on weak dark squares",
    white:
      "Gain kingside space with e5 and exploit the dark-square weaknesses left when Black trades off the f8-bishop.",
    black:
      "Pin c3 with …Bb4, double White’s c-pawns, and attack the d4/c4 complex with …c5 and …Qa5.",
    notes: {
      6: "Bb4 pins the c3-knight to undermine White’s e4 pawn.",
      7: "e5 claims kingside space and locks the centre.",
      8: "c5 attacks the base of White’s d4–e5 pawn chain immediately.",
    },
    model: modelGame(
      "Fischer vs Tal · Bled 1961",
      "https://www.pgnmentor.com/players/Fischer.zip",
      "1-0",
      "1. e4 e6 2. d4 d5 3. Nc3 Bb4 4. e5 c5 5. a3 Bxc3+ 6. bxc3 Ne7 7. Qg4 Qc7 8. Qxg7 Rg8 9. Qxh7 cxd4 10. Ne2 Nbc6 11. f4 dxc3 12. Qd3 Bd7 13. Qxc3 Nf5 14. Rb1 d4 15. Qd3 O-O-O 16. g3 Nce7 17. Bg2 Bc6 18. Bxc6 Qxc6 19. O-O",
    ),
  },
  {
    id: "scandinavian",
    name: "Scandinavian Defense",
    variation: "3…Qa5 Main Line",
    eco: "B01",
    repertoire: "black",
    middlegameFocus: "Solid c6–e6 triangle & minority counterplay",
    white:
      "Gain development time against Black’s queen with Nc3 and Bd2, then use the central space advantage.",
    black:
      "Eliminate White’s e4-pawn immediately, develop Bf5/Bg4 outside the pawn chain, and build a rock-solid c6–e6 wall.",
    notes: {
      2: "d5 strikes e4 on move one and avoids cramped e5/e6 lines.",
      4: "Qxd5 recaptures centrally while inviting Nc3.",
      6: "Qa5 steps to safety while eyeing the a5–e1 diagonal.",
    },
    model: modelGame(
      "Karpov vs Larsen · Montreal 1979",
      "https://www.pgnmentor.com/players/Larsen.zip",
      "0-1",
      "1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 Nf6 5. Bd2 Bg4 6. Be2 Bxe2 7. Ncxe2 Qb6 8. Nf3 Nbd7 9. O-O e6 10. c4 Be7 11. b4 O-O 12. a4 c6 13. Qc2 Qc7 14. Rfe1 b6 15. a5 Rfb8 16. axb6 axb6 17. Bf4 Bd6 18. Bxd6 Qxd6",
    ),
  },
  {
    id: "pirc-defense",
    name: "Pirc Defense",
    variation: "Austrian / Classical",
    eco: "B07",
    repertoire: "black",
    middlegameFocus: "Hypermodern counterattack against a broad pawn centre",
    white:
      "Establish a broad d4+e4 centre, support it harmoniously, and prepare central or kingside breakthroughs.",
    black:
      "Allow White’s pawn centre temporarily, fianchetto on g7, and strike back dynamically with …c5 or …e5.",
    notes: {
      2: "d6 invites White to build a two-pawn centre.",
      4: "Nf6 develops while eyeing e4.",
      6: "g6 prepares Bg7 to pressure d4 and e5 from afar.",
    },
    model: modelGame(
      "Spassky vs Fischer · Reykjavík 1972, game 17",
      "https://www.pgnmentor.com/players/Fischer.zip",
      "1/2-1/2",
      "1. e4 d6 2. d4 g6 3. Nc3 Nf6 4. f4 Bg7 5. Nf3 c5 6. dxc5 Qa5 7. Bd3 Qxc5 8. Qe2 O-O 9. Be3 Qa5 10. O-O Bg4 11. Rad1 Nc6 12. Bc4 Nh5 13. Bb3 Bxc3 14. bxc3 Qxc3 15. f5 Nf6 16. h3 Bxf3 17. Qxf3 Na5 18. Rd3 Qc7",
    ),
  },
  {
    id: "queens-gambit",
    name: "Queen’s Gambit",
    variation: "Accepted",
    eco: "D20",
    repertoire: "white",
    middlegameFocus: "Central pawn superiority & open d/c files",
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
    id: "qgd-orthodox",
    name: "Queen’s Gambit Declined",
    variation: "Orthodox Defense",
    eco: "D63",
    repertoire: "black",
    middlegameFocus: "Carlsbad minority attack vs. freeing c5 break",
    white:
      "Pin f6 with Bg5, control the c-file, and choose between the Carlsbad minority attack or a central e4 plan.",
    black:
      "Hold d5 firmly with e6, complete kingside safety, and free your game with a timely …c5 or …dxc4 break.",
    notes: {
      4: "e6 supports d5 with a pawn to keep central parity.",
      7: "Bg5 pins the f6-knight and increases pressure on d5.",
      14: "c5 challenges White’s d4 centre once Black is safely castled.",
    },
    model: modelGame(
      "Lasker vs Capablanca · Havana 1921, game 10",
      "https://en.chessbase.com/newsroom/post/lasker-capablanca-solved?page=0",
      "0-1",
      "1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 Nbd7 7. Qc2 c5 8. Rd1 Qa5 9. Bd3 h6 10. Bh4 cxd4 11. exd4 dxc4 12. Bxc4 Nb6 13. Bb3 Bd7 14. O-O Rac8 15. Ne5 Bb5 16. Rfe1 Nbd5 17. Bxd5 Nxd5 18. Bxe7 Nxe7",
    ),
  },
  {
    id: "slav",
    name: "Slav Defense",
    variation: "Slav main line",
    eco: "D15",
    repertoire: "black",
    middlegameFocus: "Active light-squared bishop & queenside pressure",
    white: "Challenge d5 with c4 and bring both knights into play.",
    black: "Support d5 with c6 while keeping the light-squared bishop free.",
    notes: {
      6: "c6 reinforces d5.",
      8: "Qb6 pressures b2 and contests the queenside.",
    },
    model: modelGame(
      "Rubinstein vs Alekhine · Karlsbad 1911",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "1-0",
      "1.d4 d5 2.Nf3 Nf6 3.c4 c6 4.Nc3 Qb6 5.Qc2 Bg4 6.Bg5 Nbd7 7.e3 Ne4 8.Bf4 e6 9.Bd3 Qa5 10.O-O Nxc3 11.bxc3 Bxf3 12.gxf3 dxc4 13.Bxc4 Nb6 14.Qb3 Rd8 15.Be2 Bd6 16.Bg3 Bxg3 17.hxg3 O-O 18.f4 c5 19.Bf3 Rd7 20.a4 Nd5 21.Rfc1 g6 22.Qb5 Qxb5 23.axb5 cxd4 24.cxd4 b6 25.Rc4 f5 26.Rc6 Kf7 27.Bxd5 exd5 28.Rac1 Rfd8 29.Kf1 Ke7 30.Ke2 Rd6 31.R6c3 R6d7 32.Kd3 Ra8 33.Rc6 Rd6 34.Ke2 Rxc6 35.Rxc6 Kd7 36.f3 Re8 37.Kd3 Re7 38.g4 Re6 39.Rc1 Re7 40.Rh1 Ke6 41.Rc1 Kd7 42.Re1 Rf7 43.Ra1 Kd6 44.Rc1 Kd7 45.Rc6 Rf8 46.Ke2 Rf7 47.Kf2 Rf8 48.Kg3 Re8 49.Rc3 Re7 50.Kh4 h6 51.Kg3 h5 52.Kh4 Rh7 53.Kg5 fxg4 54.fxg4 hxg4 55.Kxg4 Rh1 56.Kg5 Rb1 57.Ra3 Rxb5 58.Rxa7+ Kd6 59.Kxg6 Rb3 60.f5 Rxe3 61.f6 Rg3+ 62.Kh7 Rf3 63.f7 Rf4 64.Kg7 Rg4+ 65.Kf6 Rf4+ 66.Kg5 Rf1 67.Kg6 Rg1+ 68.Kf6 Rf1+ 69.Kg7 Rg1+ 70.Kf8 Rd1 71.Ke8 Re1+ 72.Kd8 Rf1 73.Rd7+ Kc6 74.Ke8 Rf4 75.Re7 Kb5 76.Rc7",
    ),
  },
  {
    id: "london",
    name: "London System",
    variation: "Queen’s pawn game",
    eco: "D02",
    repertoire: "white",
    middlegameFocus: "e5 knight outpost & kingside pawn storm",
    white:
      "Develop the dark-squared bishop before playing e3. Support d4 and prepare the e4 break.",
    black: "Contest the centre with d5 and challenge d4 with c5.",
    notes: {
      1: "d4 controls e5 and establishes a central foothold.",
      5: "Bf4 develops the bishop outside the future e3 pawn chain.",
    },
    model: modelGame(
      "Nimzowitsch vs Alekhine · Vilnius 1912",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "0-1",
      "1.d4 d5 2.Nf3 c5 3.Bf4 Nc6 4.e3 Nf6 5.Nc3 Bg4 6.Bb5 e6 7.h3 Bh5 8.g4 Bg6 9.Ne5 Qb6 10.a4 a5 11.h4 h5 12.Nxg6 fxg6 13.gxh5 gxh5 14.Qe2 O-O-O 15.O-O-O Bd6 16.Bxd6 Rxd6 17.Bd3 c4 18.Bg6 Ne7 19.Rhg1 Qb4 20.Kd2 Rb6 21.f3 Rh6 22.Bf7 Nf5 23.Qh2 Qe7 24.Nb5 Qxf7 25.Na7+ Kd7 26.Qb8 Nd6 27.Rg5 Nfe8 28.Rdg1 Rf6 29.f4 g6 30.Kc1 Qh7 31.c3 Qf7 32.Kb1 Qe7 33.Ka2 Rf8 34.Nb5 Nxb5 35.axb5 Nc7 36.Qa7 Qd6 37.Rxg6 Nxb5 38.Rg7+ Kc6 39.Qxa5 Ra6",
    ),
  },
  {
    id: "catalan",
    name: "Catalan Opening",
    variation: "Open Catalan",
    eco: "E04",
    repertoire: "white",
    middlegameFocus: "Long-diagonal bishop pressure & queenside endgame grind",
    white:
      "Combine Queen’s Gambit central space with a g2-fianchetto to exert lasting pressure on b7 and c6.",
    black:
      "Take on c4 to gain active piece play or build a solid c6–d5 wall to blunt the Catalan bishop.",
    notes: {
      5: "g3 prepares Bg2 so White’s light-squared bishop dominates the h1–a8 diagonal.",
      7: "Bg2 eyes d5 and the entire Black queenside.",
      8: "dxc4 accepts the pawn while asking White to invest time recovering it.",
    },
    model: modelGame(
      "Kramnik vs Anand · Bonn World Championship 2008, game 11",
      "https://www.pgnmentor.com/players/Kramnik.zip",
      "1/2-1/2",
      "1. d4 Nf6 2. c4 e6 3. g3 d5 4. Bg2 dxc4 5. Nf3 a6 6. Ne5 c5 7. Na3 cxd4 8. Naxc4 Bc5 9. O-O O-O 10. Bg5 h6 11. Bxf6 Qxf6 12. Nd3 Ba7 13. Qa4 Nc6 14. Rac1 e5 15. Bxc6 bxc6 16. Ncxe5 c5 17. Qc6 Qxc6 18. Nxc6",
    ),
  },
  {
    id: "nimzo-indian",
    name: "Nimzo-Indian Defense",
    variation: "Classical / Rubinstein",
    eco: "E46",
    repertoire: "black",
    middlegameFocus: "Blockading doubled pawns & e4 square control",
    white:
      "Fight for the e4 advance with e3 and Bd3, using the bishop pair if Black captures on c3.",
    black:
      "Pin the c3-knight with …Bb4 to restrain e4 and inflict static queenside pawn weaknesses.",
    notes: {
      6: "Bb4 pins Nc3, preventing White from playing e4 unhindered.",
      7: "e3 opens a path for the f1-bishop and reinforces d4.",
      8: "O-O safeguards the king before choosing between …c5 and …d5.",
    },
    model: modelGame(
      "Capablanca vs Nimzowitsch · New York 1927",
      "https://www.pgnmentor.com/players/Nimzowitsch.zip",
      "1-0",
      "1. d4 Nf6 2. c4 e6 3. Nf3 b6 4. g3 Bb7 5. Bg2 Bb4+ 6. Bd2 Bxd2+ 7. Qxd2 O-O 8. Nc3 Ne4 9. Qc2 Nxc3 10. Ng5 Ne4 11. Bxe4 Bxe4 12. Qxe4 Qxg5 13. Qxa8 Nc6 14. Qb7 Nxd4 15. Rd1 c5 16. e3 Nc2+ 17. Kd2 Qf5 18. Kc1 Nb4 19. Rd2",
    ),
  },
  {
    id: "grunfeld-defense",
    name: "Grünfeld Defense",
    variation: "Russian / Bf4 System",
    eco: "D92",
    repertoire: "black",
    middlegameFocus: "Dynamic piece fire against White’s broad pawn centre",
    white:
      "Maintain the d4+e4 pawn centre to restrict Black’s pieces and convert space into an attack.",
    black:
      "Strike d4 with …d5 and …c5 while unleashing the g7-bishop against White’s queenside.",
    notes: {
      6: "Bg7 prepares hypermodern pressure down the long dark diagonal.",
      10: "d5 challenges White’s centre directly rather than settling for a passive setup.",
    },
    model: modelGame(
      "Byrne vs Fischer · New York 1956",
      "https://www.pgnmentor.com/players/Fischer.zip",
      "0-1",
      "1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36.Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2#",
    ),
  },
  {
    id: "kings-indian",
    name: "King’s Indian Defense",
    variation: "Classical main line",
    eco: "E97",
    repertoire: "black",
    middlegameFocus: "Closed-centre kingside f5 pawn break",
    white:
      "Develop behind a broad pawn centre and castle before opening files.",
    black: "Fianchetto the bishop and challenge the centre with e5.",
    notes: {
      6: "Bg7 puts pressure on the long diagonal.",
      14: "Nc6 increases pressure on d4.",
    },
    model: modelGame(
      "Prieditic vs Tal · LAT 1954",
      "https://www.pgnmentor.com/players/Tal.zip",
      "0-1",
      "1.c4 Nf6 2.Nc3 g6 3.Nf3 Bg7 4.e4 d6 5.Be2 O-O 6.O-O e5 7.d4 Nc6 8.dxe5 Nxe5 9.Nxe5 dxe5 10.Qxd8 Rxd8 11.Bg5 c6 12.Rad1 Be6 13.f3 h6 14.Be3 Re8 15.Rd2 Nd7 16.Rfd1 Nf8 17.Na4 b6 18.Rd6 Rac8 19.Nc3 f5 20.b3 f4 21.Bc1 Bf6 22.Bb2 Be7 23.R6d3 Bc5+ 24.Kf1 Bd4 25.Na4 c5 26.Nc3 Kf7 27.Ba1 Bd7 28.Nd5 Ne6 29.Bc3 g5 30.Ke1 Rh8 31.Kd2 Rcg8 32.Rh1 h5 33.Kc1 g4 34.Rdd1 gxf3 35.Bxf3 Ng5 36.Bxd4 cxd4 37.Rhg1 h4 38.Rdf1 h3 39.gxh3 Bxh3 40.Rf2 Nxf3 41.Rxg8 Rxg8 42.Rxf3 Rg1+ 43.Kb2 Rg2+ 44.Ka3 Bg4 45.Rf1 Be2 46.Rh1 f3",
    ),
  },
  {
    id: "english",
    name: "English Opening",
    variation: "Reversed Sicilian",
    eco: "A20",
    repertoire: "white",
    middlegameFocus: "Outposts on d5 & flexible flank expansion",
    white:
      "Use the c-pawn to influence d5 and develop the knights toward the centre.",
    black:
      "Answer flank pressure with space in the centre and develop quickly.",
    notes: {
      2: "e5 claims central space.",
      6: "Nc6 develops with tempo against the knight on d4.",
    },
    model: modelGame(
      "Tartakower vs Alekhine · Warsaw 1935",
      "https://www.pgnmentor.com/players/Alekhine.zip",
      "1/2-1/2",
      "1.c4 e5 2.Nf3 e4 3.Nd4 Nc6 4.Nxc6 dxc6 5.d3 exd3 6.Qxd3 Qxd3 7.exd3 Bf5 8.Be3 O-O-O 9.d4 Nf6 10.f3 Bb4+ 11.Nc3 Rhe8 12.Kf2 Bf8 13.Rd1 g6 14.Bd3 Bxd3 15.Rxd3 Bg7 16.Rhd1 Nd7 17.Bg5 Bf6 18.Bxf6 Nxf6 19.Re3 Nh5 20.g3 Ng7 21.Rxe8 Rxe8 22.Re1 Rxe1 23.Kxe1 Nf5 24.Ne2 Kd7 25.Kd2 Kd6 26.b4 b5 27.cxb5 cxb5 28.Kd3 Ke6 29.Nc3 c6 30.d5+ Kd6 31.Ke4 f6 32.dxc6 Kxc6 33.Nd5 Nd6+ 34.Kd4 Nf5+",
    ),
  },
  {
    id: "reti-opening",
    name: "Réti Opening",
    variation: "Hypermodern Double Fianchetto",
    eco: "A09",
    repertoire: "white",
    middlegameFocus: "Prophylaxis & long-diagonal flank convergence",
    white:
      "Control d5 and e4 with knights and fianchettoed bishops before committing central pawns.",
    black:
      "Claim central space solidly with d5 and c6/e6 without overextending into White’s crossfire.",
    notes: {
      1: "Nf3 develops flexibly while preventing an immediate …e5.",
      3: "c4 undermines Black’s d5 outpost from the flank.",
      5: "g3 prepares Bg2 to rake the centre.",
    },
    model: modelGame(
      "Réti vs Rubinstein · Karlsbad 1923",
      "https://www.pgnmentor.com/players/Reti.zip",
      "1-0",
      "1. Nf3 d5 2. g3 Nf6 3. Bg2 g6 4. c4 d4 5. d3 Bg7 6. b4 O-O 7. Nbd2 c5 8. Nb3 cxb4 9. Bb2 Nc6 10. Nbxd4 Nxd4 11. Bxd4 b6 12. a3 Bb7 13. Bb2 bxa3 14. Rxa3 Qc7 15. Qa1 Ne8 16. Bxg7 Nxg7 17. O-O Ne6 18. Rb1",
    ),
  },
  ...exactOpeningCoverage,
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
