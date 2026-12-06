// Rebuild the frozen fixture from the published January 2013 Lichess archive.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { zstdDecompressSync } from "node:zlib";
import { Chess } from "chess.js";

const archiveUrl =
  "https://database.lichess.org/standard/lichess_db_standard_rated_2013-01.pgn.zst";
const archiveSha256 =
  "aa40b3671fa3cf1072eb182892cd90b0e1e003a4a5943492f64b77e7f3fd1635";
const seed = "chesslens-rapid-100-v1";
const hash = (input) => createHash("sha256").update(input).digest("hex");
const json = (value) => JSON.stringify(value, null, 2) + "\n";
const bandNames = ["<1400", "1400-1499", "1500-1599", "1600-1699", "1700+"];
const cutoffs = [1400, 1500, 1600, 1700, Infinity];

async function downloadArchive() {
  const response = await fetch(archiveUrl);
  if (!response.ok) throw new Error(`Archive returned HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

// This pinned archive uses pzstd's 12-byte skippable header before each frame.
function decodeArchive(buffer) {
  const frames = [];
  for (let offset = 0; offset < buffer.length;) {
    if (
      buffer.readUInt32LE(offset) !== 0x184d2a50 ||
      buffer.readUInt32LE(offset + 4) !== 4
    )
      throw new Error("Unexpected pzstd header");
    const length = buffer.readUInt32LE(offset + 8);
    offset += 12;
    frames.push(zstdDecompressSync(buffer.subarray(offset, offset + length)));
    offset += length;
  }
  return Buffer.concat(frames).toString("utf8");
}

const archive = process.argv[2]
  ? await readFile(process.argv[2])
  : await downloadArchive();
if (hash(archive) !== archiveSha256)
  throw new Error("Archive checksum mismatch");
const candidates = [];
for (const pgn of decodeArchive(archive).split(/\n\n(?=\[Event )/)) {
  if (
    !pgn.includes('[TimeControl "600+0"]') ||
    !pgn.startsWith('[Event "Rated ')
  )
    continue;
  const tags = Object.fromEntries(
    Array.from(pgn.matchAll(/^\[(\w+) "([^"\n]*)"\]$/gm), (m) => [m[1], m[2]]),
  );
  const id = /^https:\/\/lichess\.org\/([a-zA-Z0-9]{8})$/.exec(tags.Site)?.[1];
  if (
    !id ||
    !["1-0", "0-1", "1/2-1/2"].includes(tags.Result) ||
    tags.FEN ||
    tags.Variant
  )
    continue;
  if (
    ![tags.White, tags.Black].every(
      (name) => name && !["?", "anonymous"].includes(name.toLowerCase()),
    )
  )
    continue;
  const rating = (Number(tags.WhiteElo) + Number(tags.BlackElo)) / 2;
  if (!Number.isFinite(rating)) continue;
  const band = cutoffs.findIndex((upper) => rating < upper);
  candidates.push({ rank: hash(seed + "/" + id), id, pgn, tags, band });
}
candidates.sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0));

const counts = new Array(5).fill(0);
const usedPlayers = new Set();
const usedMoves = new Set();
const games = [];
for (const { id, pgn, tags, band } of candidates) {
  if (counts[band] === 20) continue;
  const players = [tags.White.toLowerCase(), tags.Black.toLowerCase()];
  if (
    players[0] === players[1] ||
    players.some((player) => usedPlayers.has(player))
  )
    continue;
  const board = new Chess();
  board.loadPgn(pgn);
  const moves = board.history();
  if (moves.length < 8 || usedMoves.has(moves.join(" "))) continue;
  board.removeComments();
  const slot = counts[band]++;
  games.push({
    id,
    pgn: board.pgn().trim(),
    split: slot >= 16 ? "holdout" : "development",
    pilot: slot === 0,
    ratingBand: bandNames[band],
    plies: moves.length,
  });
  players.forEach((player) => usedPlayers.add(player));
  usedMoves.add(moves.join(" "));
}
if (games.length !== 100)
  throw new Error(`Strata underfilled: ${counts.join(", ")}`);
const gameText = json(games);
const manifest = {
  version: 1,
  source: "Lichess rated standard game database, January 2013",
  archiveUrl,
  archiveSha256,
  checksumsUrl: "https://database.lichess.org/standard/sha256sums.txt",
  license: "CC0-1.0",
  licenseUrl: "https://database.lichess.org/",
  timeControl: "600+0",
  sample:
    "Historical Lichess labels this time control Classical. These games use the 10-minute rapid format.",
  selection:
    "Ascending SHA-256 of seed + '/' + Lichess game ID. Up to 20 games per player-pair mean rating band, unique players and main lines, at least 8 plies. Chess.js replays legal main lines and removes comments.",
  split:
    "Within each band the first 16 eligible games are development cases, including the first as pilot. The last four are reserved for final validation.",
  seed,
  bands: bandNames,
  games: 100,
  players: usedPlayers.size,
  pilot: 5,
  development: 80,
  holdout: 20,
  gamesSha256: hash(gameText),
};
const directory = new URL("./data/", import.meta.url);
await mkdir(directory, { recursive: true });
await writeFile(new URL("games.json", directory), gameText);
await writeFile(new URL("manifest.json", directory), json(manifest));
console.log(
  `Prepared ${games.length} games, ${usedPlayers.size} players, SHA-256 ${manifest.gamesSha256}`,
);
