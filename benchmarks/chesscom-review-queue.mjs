import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { player: { type: "string", default: "zohhon" } } });
const player = values.player.toLowerCase();
if (!/^[a-z0-9_-]+$/.test(player)) throw new Error("Provide a Chess.com username.");
const directory = new URL("./results/chesscom/", import.meta.url);
const { games } = JSON.parse(await readFile(new URL(player + ".json", directory), "utf8"));
const links = games.flatMap(({ url, endTime, chessComAccuracy }) => {
  if (Number.isFinite(chessComAccuracy?.white) && Number.isFinite(chessComAccuracy?.black)) return [];
  const game = /^https:\/\/www\.chess\.com\/game\/(live|daily)\/(\d+)$/.exec(url);
  if (!game) return [];
  const [, kind, id] = game;
  const date = Number.isFinite(endTime) ? new Date(endTime * 1000).toISOString().slice(0, 10) : "";
  return [`<li>${date} <a href="https://www.chess.com/game/${kind}/${id}" target="chesscom-review" rel="noopener">Open ${kind} game ${id}</a></li>`];
});
const output = new URL(player + "-review-queue.html", directory);
await writeFile(output, `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Chess.com review queue for ${player}</title>
<h1>Chess.com review queue for ${player}</h1>
<p>${links.length} games without both published accuracy scores. A game may already have a review that has not appeared in the archive.</p>
<p>Open a game and choose Game Review on Chess.com. Refresh your export and rebuild this page later to pick up published scores.</p>
<ol>${links.join("\n")}</ol></html>
`);
console.log(`Wrote ${links.length} game links to benchmarks/results/chesscom/${player}-review-queue.html`);
