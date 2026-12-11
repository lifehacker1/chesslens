import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import { Chess } from "chess.js";

const [broadcastPath, ratingsPath, month] = process.argv.slice(2);
if (!broadcastPath || !ratingsPath || !/^\d{4}-\d{2}$/.test(month))
  throw Error(
    "Usage: node scripts/build-current-masters.mjs broadcast.pgn.zst fide-ratings.txt YYYY-MM",
  );

const ratings = readFileSync(ratingsPath, "utf8").split(/\r?\n/);
const columns = ratings.shift();
const ratingStart = columns.indexOf("FOA") + 4;
const federationStart = columns.indexOf("Fed");
const titleStart = columns.indexOf("Tit");
const sexStart = columns.indexOf("Sex");
const players = new Map();
for (const line of ratings) {
  if (line.slice(titleStart, titleStart + 3).trim() !== "GM") continue;
  const id = line.slice(0, 15).trim();
  const rating = Number(line.slice(ratingStart, ratingStart + 5).trim());
  if (!/^\d+$/.test(id) || !rating) continue;
  players.set(id, {
    id,
    country: line.slice(federationStart, federationStart + 3).trim(),
    sex: line[sexStart],
    rating,
    games: [],
  });
}

// The broadcast export wraps each compressed frame with a four-byte length.
const archive = readFileSync(broadcastPath);
const blocks = [];
for (let start = 0; start < archive.length;) {
  if (
    archive.readUInt32LE(start) !== 0x184d2a50 ||
    archive.readUInt32LE(start + 4) !== 4
  )
    throw Error("Unexpected broadcast frame.");
  const length = archive.readUInt32LE(start + 8);
  const end = start + 12 + length;
  blocks.push(zstdDecompressSync(archive.subarray(start + 12, end)));
  start = end;
}

// The November broadcast export repeats an incorrect date for these five games.
// Use the official match dates: https://worldchampionship.fide.com/games
const fideMatchDates = new Map([
  ["j7pdr7s2", "2026.11.24"],
  ["p6HX9bPF", "2026.11.25"],
  ["RD8sbYw1", "2026.11.26"],
  ["IriXvwPw", "2026.11.28"],
  ["qF0qEop5", "2026.11.29"],
]);

const knownIds = new Set();
for (const score of Buffer.concat(blocks)
  .toString("utf8")
  .split(/(?=^\[Event ")/m)) {
  const tags = Object.fromEntries(
    Array.from(
      score.matchAll(/^\[(\w+) "((?:[^"\\]|\\.)*)"\]$/gm),
      ([, key, value]) => [key, value],
    ),
  );
  if (
    tags.Variant !== "Standard" ||
    !/^(?:0-1|1-0|1\/2-1\/2)$/.test(tags.Result)
  )
    continue;
  if (
    !/^\d{4}\.\d{2}\.\d{2}$/.test(tags.Date) ||
    !tags.Date.startsWith(month.slice(0, 4))
  )
    continue;
  const source = tags.GameURL;
  const url = source?.match(
    /^https:\/\/lichess\.org\/broadcast\/([a-z0-9-]+)\/[^/]+\/[a-zA-Z0-9]{8}\/([a-zA-Z0-9]{8})$/,
  );
  if (!url || knownIds.has(url[2])) continue;
  const participants = [tags.WhiteFideId, tags.BlackFideId];
  if (!participants.some((id) => players.has(id))) continue;
  knownIds.add(url[2]);
  const event = url[1];
  const correctedDate =
    event === "fide-world-chess-championship-2026"
      ? fideMatchDates.get(url[2])
      : undefined;
  const hasIncorrectDate =
    correctedDate &&
    (tags.Date !== correctedDate ||
      (tags.UTCDate && tags.UTCDate !== correctedDate));
  const game = {
    id: url[2],
    white: tags.White,
    black: tags.Black,
    players: participants,
    event,
    eventName: tags.BroadcastName || tags.Event,
    date: (correctedDate ?? tags.Date).replaceAll(".", "-"),
    result: tags.Result,
    source,
    score: hasIncorrectDate
      ? score
          .replace(
            /^\[(Date|UTCDate) "[^"]*"\]$/gm,
            (_, tag) => `[${tag} "${correctedDate}"]`,
          )
          .replace(/^\[UTCTime "[^"]*"\]\r?\n/m, "")
      : score,
  };
  for (const [i, id] of participants.entries()) {
    const profile = players.get(id);
    if (!profile) continue;
    profile.name = i === 0 ? tags.White : tags.Black;
    profile.games.push(game);
  }
}

const selectedProfiles = [];
const selectedGames = new Map();
for (const sex of ["F", "M"]) {
  const candidates = [...players.values()]
    .filter((player) => player.sex === sex && player.games.length >= 5)
    .sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id));
  for (const profile of candidates) {
    const picks = [];
    for (const game of profile.games.sort((a, b) =>
      b.date.localeCompare(a.date),
    )) {
      if (selectedGames.has(game.id)) continue;
      const board = new Chess();
      try {
        board.loadPgn(game.score.replace(/\{[^}]*\}/g, ""));
        if (
          !board.history().length ||
          board.getHeaders().Result !== game.result
        )
          continue;
      } catch {
        continue;
      }
      const { score, ...metadata } = game;
      picks.push({ metadata, pgn: board.pgn() });
      if (picks.length === 5) break;
    }
    if (picks.length !== 5) continue;
    const { id, name, country, rating } = profile;
    selectedProfiles.push({ id, name, country, rating });
    for (const item of picks) selectedGames.set(item.metadata.id, item);
    if (selectedProfiles.length % 10 === 0) break;
  }
}
if (selectedProfiles.length !== 20 || selectedGames.size !== 100)
  throw Error(
    `Expected 20 profiles and 100 games. Selected ${selectedProfiles.length} and ${selectedGames.size}.`,
  );

const out = "public/data/masters";
mkdirSync(join(out, "events"), { recursive: true });
const eventPacks = new Map();
const ids = new Set(selectedProfiles.map(({ id }) => id));
const games = [...selectedGames.values()]
  .map(({ metadata, pgn }) => {
    if (!eventPacks.has(metadata.event)) eventPacks.set(metadata.event, {});
    eventPacks.get(metadata.event)[metadata.id] = pgn;
    return {
      ...metadata,
      players: metadata.players.filter((id) => ids.has(id)),
    };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

for (const [event, pack] of eventPacks)
  writeFileSync(
    join(out, "events", `${event}.json`),
    JSON.stringify(pack) + "\n",
  );
writeFileSync(
  join(out, "index.json"),
  JSON.stringify(
    {
      ratingMonth: month,
      ratingSource: "https://ratings.fide.com/top_lists.phtml",
      players: selectedProfiles,
      games,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `Wrote ${selectedProfiles.length} profiles and ${games.length} games in ${eventPacks.size} event files.`,
);
