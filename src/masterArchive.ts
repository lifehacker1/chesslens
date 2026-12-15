const timeline = "https://worldchesschampionship2023.fide.com/chess-champions";

export interface MasterArchiveEntry {
  id: string;
  title: string;
  subtitle: string;
  achievement: string;
  studyFocus: string;
  gameIds: string[];
  source: string;
}

const havana = "capablanca-lasker-1921-game-10";
const moscow = "tal-botvinnik-1960-game-6";
const reykjavik = "fischer-spassky-1972-game-6";

export const grandmasters: MasterArchiveEntry[] = [
  {
    id: "anand",
    title: "Viswanathan Anand",
    subtitle: "World champion · calculation study",
    achievement:
      "Study Anand’s win with Black against Levon Aronian at Wijk aan Zee in 2013.",
    studyFocus:
      "Calculate an opponent’s capture, find the intermediate check, then identify the mate threat.",
    gameIds: ["aronian-anand-wijk-2013"],
    source: timeline,
  },
  {
    id: "lasker",
    title: "Emanuel Lasker",
    subtitle: "World champion · 1894–1921",
    achievement:
      "Won the title from Wilhelm Steinitz and held it for 27 years. He won the New York tournament in 1924 after losing the title.",
    studyFocus:
      "Compare Lasker’s efforts to hold the rook ending with Capablanca’s active rook.",
    gameIds: [havana],
    source: timeline,
  },
  {
    id: "capablanca",
    title: "José Raúl Capablanca",
    subtitle: "World champion · 1921–1927",
    achievement:
      "Won the title from Emanuel Lasker in Havana without losing a game in the match.",
    studyFocus:
      "Watch how a queenside pawn advance creates an entry square for the rook.",
    gameIds: [havana],
    source: timeline,
  },
  {
    id: "botvinnik",
    title: "Mikhail Botvinnik",
    subtitle: "World champion · 1948–1957, 1958–1960, 1961–1963",
    achievement:
      "Won the 1948 championship tournament and twice regained the title in rematches.",
    studyFocus:
      "Replay how Botvinnik responds to Tal’s attack, and look for the moment when a material advantage becomes hard to use.",
    gameIds: [moscow],
    source: timeline,
  },
  {
    id: "tal",
    title: "Mikhail Tal",
    subtitle: "World champion · 1960–1961",
    achievement:
      "Won the 1959 Candidates Tournament, then defeated Mikhail Botvinnik in the 1960 title match.",
    studyFocus:
      "Study which lines open after a sacrifice and which pieces can use them.",
    gameIds: [moscow, "tal-attack-1959"],
    source: timeline,
  },
  {
    id: "spassky",
    title: "Boris Spassky",
    subtitle: "World champion · 1969–1972",
    achievement:
      "Defeated Tigran Petrosian in their second title match in 1969.",
    studyFocus:
      "Look at how Spassky’s central pawns gain space and what happens when Fischer opens the f-file.",
    gameIds: [reykjavik],
    source: timeline,
  },
  {
    id: "fischer",
    title: "Bobby Fischer",
    subtitle: "World champion · 1972–1975",
    achievement:
      "Won title-contender matches against Taimanov, Larsen, and Petrosian before defeating Boris Spassky in Reykjavík.",
    studyFocus:
      "Study how a pawn break sets up an attack on a different part of the board.",
    gameIds: [reykjavik],
    source: timeline,
  },
];

export const championships: MasterArchiveEntry[] = [
  {
    id: "havana-1921",
    title: "1921 World Chess Championship",
    subtitle: "Havana · Lasker vs Capablanca",
    achievement:
      "Capablanca won four games, drew ten, and lost none, ending Lasker’s 27-year reign.",
    studyFocus:
      "In game 10, follow Capablanca’s transition into a rook ending and the rook’s invasion on a2.",
    gameIds: [havana],
    source: "https://classicchess.com/events/wcc-1921-capablanca-lasker/games/",
  },
  {
    id: "moscow-1960",
    title: "1960 World Chess Championship",
    subtitle: "Moscow · Botvinnik vs Tal",
    achievement:
      "Tal won the match 12½–8½. Botvinnik reclaimed the title in the 1961 rematch.",
    studyFocus:
      "In game 6, try Tal’s knight sacrifice and follow the f-pawn through a sequence of counterattacks.",
    gameIds: [moscow],
    source: timeline,
  },
  {
    id: "reykjavik-1972",
    title: "1972 World Chess Championship",
    subtitle: "Reykjavík · Fischer vs Spassky",
    achievement: "Fischer defeated the reigning champion Spassky 12½–8½.",
    studyFocus:
      "In game 6, watch Fischer transpose from the English Opening to a Queen’s Gambit Declined and bring both rooks to the f-file.",
    gameIds: [reykjavik],
    source: "https://www.olimpbase.org/~B-FISH/ind-wcc/wc1972-wch.html",
  },
];
