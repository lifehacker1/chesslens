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
const moscow1960 = "tal-botvinnik-1960-game-6";
const reykjavik = "fischer-spassky-1972-game-6";
const moscow1985 = "karpov-kasparov-1985-game-16";
const chennai2013 = "carlsen-anand-2013-game-5";

export const grandmasters: MasterArchiveEntry[] = [
  {
    id: "morphy",
    title: "Paul Morphy",
    subtitle: "American master · rapid development pioneer",
    achievement:
      "Dominated nineteenth-century match play across New York, London, and Paris through rapid development and open-line sacrifices.",
    studyFocus:
      "Watch how every move brings a new piece into the attack before launching a deflection sacrifice.",
    gameIds: ["morphy-opera-1858"],
    source: "https://www.pgnmentor.com/players/Morphy.zip",
  },
  {
    id: "anderssen",
    title: "Adolf Anderssen",
    subtitle: "Romantic era · tactical combinations",
    achievement:
      "Won the first international chess tournament in London 1851 and authored both the Immortal and Evergreen brilliancies.",
    studyFocus:
      "Study how heavy-piece sacrifices trade material for pure mating coordination with minor pieces.",
    gameIds: ["anderssen-immortal-1851"],
    source: "https://www.pgnmentor.com/players/Anderssen.zip",
  },
  {
    id: "steinitz",
    title: "Wilhelm Steinitz",
    subtitle: "1st World champion · 1886–1894",
    achievement:
      "Became the first official World Chess Champion in 1886 and formulated the foundational principles of positional accumulation.",
    studyFocus:
      "Follow how central control and an e6 knight outpost set up the unstoppable Hastings 1895 seventh-rank rook walk.",
    gameIds: ["steinitz-bardeleben-1895"],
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
    gameIds: [havana, "capablanca-endgame-1924", "capablanca-alekhine-1914"],
    source: timeline,
  },
  {
    id: "alekhine",
    title: "Alexander Alekhine",
    subtitle: "World champion · 1927–1935, 1937–1946",
    achievement:
      "Dethroned Capablanca in the marathon 1927 Buenos Aires match and blended deep positional structure with dynamic attacking combinations.",
    studyFocus:
      "Inspect the St. Petersburg 1914 struggle over hanging queenside pawns and tactical open-file counterplay.",
    gameIds: ["capablanca-alekhine-1914"],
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
    gameIds: [moscow1960],
    source: timeline,
  },
  {
    id: "smyslov",
    title: "Vasily Smyslov",
    subtitle: "World champion · 1957–1958",
    achievement:
      "Contested three consecutive World Championship matches with Botvinnik in the 1950s, winning the crown in 1957.",
    studyFocus:
      "Examine defensive resilience under Tal’s sharpest Candidates sacrifices.",
    gameIds: ["tal-attack-1959"],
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
    gameIds: [moscow1960, "tal-attack-1959"],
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
      "Study how a pawn break sets up an attack on a different part of the board, and compare his 1956 Game of the Century sacrifices.",
    gameIds: [reykjavik, "byrne-fischer-1956"],
    source: timeline,
  },
  {
    id: "karpov",
    title: "Anatoly Karpov",
    subtitle: "World champion · 1975–1985",
    achievement:
      "Reigned for a decade with a benchmark tournament record and fought five historic World Championship matches against Garry Kasparov.",
    studyFocus:
      "Observe how the Maróczy Bind attempts to clamp central space—and why allow-no-counterplay prophylaxis matters before an opponent breaks with …d5.",
    gameIds: [moscow1985],
    source: timeline,
  },
  {
    id: "kasparov",
    title: "Garry Kasparov",
    subtitle: "World champion · 1985–2000",
    achievement:
      "Became the youngest World Chess Champion in 1985 at age 22 and led world ratings for twenty years.",
    studyFocus:
      "Study the 1985 Game 16 pawn gambit and d3 ‘octopus’ knight that paralyzed White’s rooks.",
    gameIds: [moscow1985, "polgar-kasparov-2002"],
    source: timeline,
  },
  {
    id: "polgar",
    title: "Judit Polgár",
    subtitle: "Top-10 Grandmaster · dynamic & endgame mastery",
    achievement:
      "Reached World No. 8 overall with a peak classical rating of 2735 and defeated eleven reigning or former World Champions.",
    studyFocus:
      "Replay her 2002 Berlin endgame victory over Kasparov: anchoring an f5 outpost, activating the king, and invading on e6.",
    gameIds: ["polgar-kasparov-2002"],
    source: "https://www.pgnmentor.com/players/PolgarJ.zip",
  },
  {
    id: "anand",
    title: "Viswanathan Anand",
    subtitle: "World champion · 2007–2013 · calculation study",
    achievement:
      "Five-time World Champion across knockout, tournament, and classical match formats. Study Anand’s win with Black against Levon Aronian at Wijk aan Zee in 2013.",
    studyFocus:
      "Calculate an opponent’s capture, find the intermediate check and mate threat, then practise answering checks, choosing resilient defense, and advancing a passed pawn.",
    gameIds: [
      "aronian-anand-wijk-2013",
      "anand-nie-blitz-2026",
      "erigaisi-anand-blitz-2026",
      "anand-petrov-passed-pawn-2026",
      chennai2013,
    ],
    source: timeline,
  },
  {
    id: "carlsen",
    title: "Magnus Carlsen",
    subtitle: "World champion · 2013–2023",
    achievement:
      "Won five classical World Championship matches and achieved the highest FIDE classical rating in history (2882).",
    studyFocus:
      "Follow Game 5 in Chennai 2013 and study king activity and pawn conversion in Carlsen’s 2026 rook ending against Artemiev.",
    gameIds: [chennai2013, "artemiev-carlsen-rook-2026"],
    source: timeline,
  },
];

export const championships: MasterArchiveEntry[] = [
  {
    id: "hastings-1895",
    title: "1895 Hastings International",
    subtitle: "Hastings · Steinitz, Lasker, Chigorin & Tarrasch",
    achievement:
      "Brought together the first two World Champions and every leading contender of the late nineteenth century.",
    studyFocus:
      "In Steinitz vs. von Bardeleben, trace how central IQP dominance culminates in 22.Rxe7+!!.",
    gameIds: ["steinitz-bardeleben-1895"],
    source: "https://chess-console.com/classics/steinitz-von-bardeleben-1895",
  },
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
    gameIds: [moscow1960],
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
  {
    id: "moscow-1985",
    title: "1985 World Chess Championship",
    subtitle: "Moscow · Karpov vs Kasparov",
    achievement:
      "Kasparov won 13–11 to become the thirteenth and youngest World Chess Champion.",
    studyFocus:
      "In game 16, play Kasparov’s 8…d5 gambit, anchor the d3 octopus knight, and finish with the 34…Nf2+! combination.",
    gameIds: [moscow1985],
    source: timeline,
  },
  {
    id: "chennai-2013",
    title: "2013 World Chess Championship",
    subtitle: "Chennai · Anand vs Carlsen",
    achievement:
      "Magnus Carlsen defeated defending champion Viswanathan Anand 6½–3½ without losing a game.",
    studyFocus:
      "In game 5, study how Carlsen converts a symmetrical endgame through pawn breaks and active rook coordination.",
    gameIds: [chennai2013],
    source: timeline,
  },
];
