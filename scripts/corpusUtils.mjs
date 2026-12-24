import { createHash } from "node:crypto";
import { Chess } from "chess.js";

/**
 * Strip all third-party prose commentary `{...}`, `;...`, recursive variations `(...)`,
 * and Numeric Annotation Glyphs `$1..$255` so only uncopyrightable factual moves
 * and PGN tags remain.
 */
export function stripThirdPartyAnnotations(rawPgn) {
  const lines = rawPgn.split(/\r?\n/);
  const headerLines = [];
  const bodyLines = [];
  let inHeaders = true;
  for (const line of lines) {
    if (inHeaders && /^\[\w+\s+"(?:[^"\\]|\\.)*"\]\s*$/.test(line)) {
      headerLines.push(line);
    } else if (inHeaders && !line.trim()) {
      continue;
    } else {
      inHeaders = false;
      bodyLines.push(line);
    }
  }

  let body = bodyLines.join("\n");
  // Remove brace comments and line comments
  body = body.replace(/\{[^}]*\}/g, " ").replace(/;[^\r\n]*/g, " ");
  // Remove nested parenthetical variations safely
  let depth = 0;
  let cleaned = "";
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (depth === 0) cleaned += ch;
  }
  // Remove NAGs ($1..$255) and informal !/? suffixes on SAN tokens
  cleaned = cleaned
    .replace(/\$\d+/g, " ")
    .replace(/([a-h1-8NBRQK+#=O-]+)[!?]+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  return `${headerLines.join("\n")}\n\n${cleaned}`;
}

export function sha256Hex(bufferOrText) {
  return createHash("sha256").update(bufferOrText).digest("hex");
}

/** A complete civil PGN date, not an archive timestamp or guessed partial date. */
export function isExactPgnDate(value) {
  if (!/^\d{4}\.\d{2}\.\d{2}$/.test(value ?? "")) return false;
  const [year, month, day] = value.split(".").map(Number);
  if (year < 1000 || month < 1 || month > 12 || day < 1) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() + 1 === month &&
    parsed.getUTCDate() === day
  );
}

/** Same legal move sequence is not proof of the same game. Match both players,
 * civil date, event and round as well. Incomplete/cross-source metadata needs
 * a separate reconciliation pass; don't merge distinct games by moves alone. */
export function canonicalGameFingerprint(headers, moveHash) {
  const norm = (value) =>
    String(value ?? "")
      .normalize("NFKC")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  const identity = (side) =>
    /^\d+$/.test(headers[side + "FideId"] ?? "")
      ? "fide:" + headers[side + "FideId"]
      : "name:" + norm(headers[side]);
  return sha256Hex(
    JSON.stringify([
      identity("White"),
      identity("Black"),
      norm(headers.Date),
      norm(headers.Event),
      norm(headers.Round),
      moveHash,
    ]),
  );
}

/**
 * Replay PGN legally with chess.js, returning normalized PGN, UCI move list,
 * canonical move-sequence hash for cross-export deduplication, and endgame signature.
 */
export function verifyAndNormalizeScore(rawPgn, expectedResult) {
  const stripped = stripThirdPartyAnnotations(rawPgn);
  const board = new Chess();
  board.loadPgn(stripped);
  const verbose = board.history({ verbose: true });
  if (!verbose.length) throw Error("Empty move list.");
  const headers = board.getHeaders();
  if (expectedResult && headers.Result !== expectedResult) {
    throw Error(`Result mismatch: ${headers.Result} !== ${expectedResult}`);
  }
  const ucis = verbose.map((m) => m.from + m.to + (m.promotion ?? ""));
  const moveHash = sha256Hex(ucis.join(" ")).slice(0, 20);

  // Classify final/late endgame material signature if <= 4 non-pawn/non-king pieces reached
  let endgame = null;
  for (let i = Math.max(0, verbose.length - 16); i < verbose.length; i++) {
    const probe = new Chess(verbose[i].after);
    const pieces = probe
      .board()
      .flat()
      .filter((p) => p && p.type !== "k" && p.type !== "p");
    if (pieces.length <= 4) {
      const types = new Set(pieces.map((p) => p.type));
      if (pieces.length === 0) endgame = "pawn";
      else if (types.size === 1 && types.has("r")) endgame = "rook";
      else if (types.size === 1 && types.has("q")) endgame = "queen";
      else if (!types.has("r") && !types.has("q")) endgame = "minor";
      else endgame = "mixed";
      break;
    }
  }

  return {
    pgn: board.pgn(),
    plies: verbose.length,
    ucis,
    fens: verbose.map((m) => m.after),
    moveHash,
    headers,
    endgame,
  };
}

/**
 * Build a fast position lookup from `src/openings.json` (CC0 Lichess openings)
 * and match the deepest reached named opening by 4-field FEN.
 */
export function buildOpeningMatcher(openingsList) {
  const byPosition = new Map();
  for (const entry of openingsList) {
    byPosition.set(entry.position, { eco: entry.eco, name: entry.name });
  }
  return function matchOpening(fens, fallbackEco, fallbackOpening) {
    const maxCheck = Math.min(fens.length, 36);
    for (let i = maxCheck - 1; i >= 0; i--) {
      const key = fens[i].split(" ").slice(0, 4).join(" ");
      const hit = byPosition.get(key);
      if (hit) return hit;
    }
    if (fallbackEco && /^[A-E]\d\d$/.test(fallbackEco)) {
      return {
        eco: fallbackEco,
        name: fallbackOpening || fallbackEco,
      };
    }
    return undefined;
  };
}

/**
 * Partition event game maps into bounded shards (`maxGamesPerShard`, default 80)
 * so single large super-tournaments or open events stay ~50-150 KB per HTTP fetch.
 */
export function shardEventGames(entries, maxGamesPerShard = 80) {
  if (!Number.isSafeInteger(maxGamesPerShard) || maxGamesPerShard <= 0)
    throw Error("Invalid shard size");
  const limit = 150 * 1024;
  const byEvent = new Map();
  for (const item of entries) {
    if (!byEvent.has(item.metadata.event)) byEvent.set(item.metadata.event, []);
    byEvent.get(item.metadata.event).push(item);
  }
  const shards = new Map();
  const indexed = [];
  for (const [event, items] of byEvent) {
    let part = [],
      bytes = 3;
    const parts = [];
    for (const item of items) {
      const itemBytes =
        Buffer.byteLength(JSON.stringify({ [item.metadata.id]: item.pgn })) - 2;
      if (itemBytes + 3 > limit)
        throw Error("Single PGN exceeds the shard limit");
      if (part.length >= maxGamesPerShard || bytes + itemBytes + 1 > limit) {
        parts.push(part);
        part = [];
        bytes = 3;
      }
      bytes += itemBytes + (part.length ? 1 : 0);
      part.push(item);
    }
    if (part.length) parts.push(part);
    for (const [i, group] of parts.entries()) {
      const name = parts.length === 1 ? event : event + "-p" + (i + 1);
      if (shards.has(name)) throw Error("Duplicate shard name: " + name);
      const pack = {};
      for (const { metadata, pgn } of group) {
        pack[metadata.id] = pgn;
        indexed.push(name === event ? metadata : { ...metadata, shard: name });
      }
      shards.set(name, pack);
    }
  }
  return { shards, games: indexed };
}
