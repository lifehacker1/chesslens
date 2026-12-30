// Original teaching notes for twelve exact ECO variants in the verified V6 corpus.
import records from "./openingCoverageScores.json";
import type { OpeningRepertoire } from "./openingCatalogue";

type TeachingLine = {
  eco: string;
  id: string;
  name: string;
  variation: string;
  repertoire: OpeningRepertoire;
  middlegameFocus: string;
  white: string;
  black: string;
  notes: Record<number, string>;
};

const teaching: TeachingLine[] = [
  {
    eco: "C57",
    id: "two-knights-fritz",
    name: "Two Knights Defense",
    variation: "Fritz Variation",
    repertoire: "white",
    middlegameFocus: "Open centre and exposed king after a tactical exchange",
    white:
      "Pressure f7, then calculate the central exchanges before committing to a sacrifice.",
    black:
      "Counter in the centre and look for activity instead of merely defending f7.",
    notes: {
      7: "Ng5 adds a second attacker to f7; Black must respond to the immediate threat.",
      8: "d5 interrupts the bishop's diagonal and challenges the centre.",
      10: "Nd4 avoids a routine recapture and places the knight centrally, inviting White to attack it.",
      11: "c3 attacks the knight on d4. White must calculate the consequences of the coming exchanges.",
    },
  },
  {
    eco: "C25",
    id: "vienna-max-lange",
    name: "Vienna · Max Lange",
    variation: "Max Lange Defense",
    repertoire: "white",
    middlegameFocus: "Flexible development before a central break",
    white:
      "Keep the f-pawn flexible and develop before choosing when to open the centre.",
    black: "Develop the knights and bishop, castle, then challenge the centre.",
    notes: {
      4: "Nc6 reinforces e5 and keeps the option of ...f5 or ...Nf6.",
      5: "a3 discourages ...Bb4 and prepares a possible queenside expansion.",
      7: "d3 consolidates e4 while leaving choices for White's kingside development.",
      9: "Nf3 develops and brings White a step closer to castling.",
    },
  },
  {
    eco: "C30",
    id: "kings-gambit-declined",
    name: "King’s Gambit · Declined",
    variation: "Classical Variation",
    repertoire: "white",
    middlegameFocus: "Central pawn breaks while respecting king safety",
    white:
      "Use the f-pawn challenge to fight for space, but develop and protect the exposed king.",
    black: "Decline the pawn, keep pressure on f2 and support e5 with d6.",
    notes: {
      3: "f4 challenges e5 but weakens the diagonal toward White's king.",
      4: "Bc5 develops actively instead of accepting the gambit.",
      6: "d6 supports e5 and opens a diagonal for the c8-bishop.",
      7: "c3 prepares d4, a direct challenge to Black's central pawn.",
    },
  },
  {
    eco: "B70",
    id: "sicilian-dragon-fianchetto",
    name: "Dragon · Fianchetto",
    variation: "Sicilian Dragon, Fianchetto Variation",
    repertoire: "black",
    middlegameFocus:
      "Long diagonals, central pressure and the semi-open c-file",
    white:
      "Fianchetto the king's bishop, castle, and restrict Black's central breaks.",
    black:
      "Develop the g7-bishop, castle, and use the c-file with pressure on d4.",
    notes: {
      10: "g6 prepares the Dragon bishop on g7.",
      11: "g3 chooses a fianchetto rather than the opposite-side castling attack.",
      12: "Bg7 eyes the d4-knight along the long diagonal once the f6-knight moves.",
      16: "Nc6 adds pressure on d4 and develops another defender of the centre.",
    },
  },
  {
    eco: "C02",
    id: "french-advance-euwe",
    name: "French · Advance",
    variation: "Euwe Variation",
    repertoire: "black",
    middlegameFocus:
      "Attack the base of the pawn chain and time the ...f6 break",
    white: "Maintain the e5 space advantage and support d4 with c3.",
    black: "Challenge d4 with c5 and Nc6; look for ...f6 at the right moment.",
    notes: {
      5: "e5 gains space and restricts the f6 square.",
      6: "c5 attacks d4, the base of White's advanced pawn chain.",
      7: "c3 supports d4 but temporarily occupies the b1-knight's natural square.",
      10: "Bd7 develops the light-square bishop and supports the c6-knight.",
    },
  },
  {
    eco: "B12",
    id: "caro-kann-advance-short",
    name: "Caro–Kann · Advance",
    variation: "Short Variation",
    repertoire: "black",
    middlegameFocus:
      "Develop the light-square bishop before challenging the pawn chain",
    white:
      "Use e5 for space and build a solid d4 base before choosing expansion.",
    black: "Develop Bf5 outside the pawn chain, then challenge d4 with ...c5.",
    notes: {
      5: "e5 gains space and discourages ...Nf6.",
      6: "Bf5 develops the bishop before ...e6 closes its route.",
      8: "e6 supports d5 and opens the f8-bishop's diagonal.",
      10: "c5 immediately tests the d4 pawn chain.",
    },
  },
  {
    eco: "D53",
    id: "qgd-bg5-be7",
    name: "Queen’s Gambit · D53",
    variation: "Declined, Bg5 and Be7",
    repertoire: "black",
    middlegameFocus:
      "Central tension and active pieces in the exchange structure",
    white: "Develop behind d4 and c4, with Bg5 pressuring the f6-knight.",
    black:
      "Make the central d5 pawn secure, develop Be7 and castle before deciding on exchanges.",
    notes: {
      6: "Nf6 completes the familiar Queen's Gambit Declined shape by transposition.",
      7: "Bg5 pins the knight against Black's queen.",
      8: "Be7 breaks the pin and prepares castling.",
      14: "exd5 leaves Black with an open e-file and a d5 pawn; both sides must plan around the resulting structure.",
    },
  },
  {
    eco: "D58",
    id: "qgd-tartakower",
    name: "QGD · Tartakower",
    variation: "Tartakower Defense",
    repertoire: "black",
    middlegameFocus:
      "Develop the c8-bishop and challenge the centre with ...c5",
    white:
      "Decide whether to keep central tension or exchange on d5, and watch the long diagonal.",
    black:
      "Prepare ...Bb7 with ...b6, develop the bishop and aim for a timely ...c5.",
    notes: {
      10: "h6 asks White's bishop to decide whether to exchange or retreat.",
      14: "b6 prepares the c8-bishop for b7, where it can exert long-range pressure.",
      18: "exd5 clears the e-file and leaves a pawn on d5.",
      20: "Bb7 activates the bishop along the long diagonal, though its own d5 pawn currently blocks it.",
    },
  },
  {
    eco: "E20",
    id: "nimzo-indian-kmoch",
    name: "Nimzo–Indian · Kmoch",
    variation: "Kmoch Variation",
    repertoire: "black",
    middlegameFocus: "Bishop-pair compensation versus damaged queenside pawns",
    white:
      "Support e4 with f3, accepting that the queenside structure and development may need care.",
    black:
      "Use the pin and ...c5 to challenge White's centre; consider whether trading the bishop on c3 is worth it.",
    notes: {
      6: "Bb4 pins the c3-knight and creates pressure on White's central expansion.",
      7: "f3 prepares e4 but delays the g1-knight's normal development.",
      8: "c5 attacks d4 before White consolidates the centre.",
      12: "Bxc3+ trades the bishop for the knight. After bxc3, White has the bishop pair but an unusual pawn structure.",
    },
  },
  {
    eco: "D85",
    id: "grunfeld-exchange-d85",
    name: "Grünfeld · Exchange",
    variation: "Exchange Variation",
    repertoire: "black",
    middlegameFocus: "Piece pressure against a broad d4/e4 centre",
    white:
      "Use the central pawns for space, but develop so they can be defended.",
    black:
      "Let White occupy the centre, then challenge it with ...Bg7 and ...c5.",
    notes: {
      6: "d5 challenges White immediately.",
      9: "e4 gains space and attacks the knight on d5.",
      11: "bxc3 rebuilds the pawn centre and opens the b-file.",
      14: "c5 attacks d4, coordinating with the g7-bishop's pressure.",
    },
  },
  {
    eco: "E15",
    id: "queens-indian-nimzowitsch",
    name: "Queen’s Indian Defense",
    variation: "Fianchetto, Nimzowitsch Variation",
    repertoire: "black",
    middlegameFocus: "Long-diagonal pressure and control of e4",
    white:
      "Fianchetto and develop carefully, responding to Black's pressure on c4.",
    black: "Use b6 and Ba6 to pressure c4, then play ...d5 while developing.",
    notes: {
      6: "b6 prepares the queenside bishop's development.",
      8: "Ba6 targets c4 instead of immediately placing the bishop on b7.",
      9: "Nbd2 defends c4 and prepares e4 or kingside development.",
      10: "d5 claims central space while White is still developing.",
    },
  },
  {
    eco: "A57",
    id: "benko-modern-accepted",
    name: "Benko Gambit · Accepted",
    variation: "Modern Variation",
    repertoire: "black",
    middlegameFocus:
      "Queenside files and activity in return for the offered pawn",
    white:
      "Decide how to consolidate development and extra material without conceding open files.",
    black:
      "Open queenside lines, develop actively and use pressure rather than rushing to regain a pawn.",
    notes: {
      6: "b5 offers the queenside pawn to open lines.",
      7: "cxb5 accepts the offer, so White must prepare for queenside pressure.",
      8: "a6 challenges b5 and encourages opening the a-file.",
      12: "Qa5+ uses the open diagonal toward the king and develops with tempo.",
    },
  },
];

export const exactOpeningCoverage = teaching.map((lesson) => {
  const record = records.find((r) => r.eco === lesson.eco)!;
  const event = record.event + " · " + record.date;
  return {
    ...lesson,
    model: {
      title: record.white + " vs " + record.black + " · " + event,
      white: record.white,
      black: record.black,
      event,
      result: record.result,
      source: record.source,
      sourceLicense: record.sourceLicense,
      pgn: record.pgn,
    },
  };
});
