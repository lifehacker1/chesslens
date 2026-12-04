import { Chess, DEFAULT_POSITION } from "chess.js";
import { defaultOptions, engineUrl, type AnalysisOptions } from "./engine";
import { sameOptions, validOptions } from "./reviewStorage";
export interface PlaySession {
  version: 1;
  id: string;
  revision: number;
  startingFen: string;
  moves: string[];
  side: "w" | "b";
  options: AnalysisOptions;
  status: "in-progress" | "completed" | "abandoned";
  result: string;
  createdAt: number;
  updatedAt: number;
  source?: { pgn: string; ply: number };
}
export function playBoard(s: Pick<PlaySession, "startingFen" | "moves">) {
  const board = new Chess(s.startingFen);
  for (const move of s.moves) board.move(move);
  return board;
}
export function gameResult(board: Chess) {
  return board.isCheckmate()
    ? board.turn() === "w"
      ? "0-1"
      : "1-0"
    : board.isDraw()
      ? "1/2-1/2"
      : "*";
}
export function newPlaySession(
  fen = DEFAULT_POSITION,
  side: "w" | "b" = "w",
  source?: PlaySession["source"],
): PlaySession {
  const board = new Chess(fen);
  return {
    version: 1,
    id: crypto.randomUUID(),
    revision: 0,
    startingFen: board.fen(),
    moves: [],
    side,
    options: {
      ...defaultOptions,
      multiPV: 1,
      cpuMode: "single",
      useCache: false,
    },
    status: board.isGameOver() ? "completed" : "in-progress",
    result: gameResult(board),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    source,
  };
}
export function advancePlay(s: PlaySession, move: string): PlaySession {
  if (s.status !== "in-progress") throw Error("This game has ended.");
  const board = playBoard(s);
  const m = board.move(move);
  return {
    ...s,
    moves: [...s.moves, m.from + m.to + (m.promotion || "")],
    status: board.isGameOver() ? "completed" : "in-progress",
    result: gameResult(board),
    updatedAt: Date.now(),
  };
}
export function undoPlayTurn(s: PlaySession): PlaySession {
  const moves = [...s.moves];
  if (moves.length) moves.pop();
  if (moves.length && playBoard({ ...s, moves }).turn() !== s.side) moves.pop();
  const board = playBoard({ ...s, moves });
  return {
    ...s,
    moves,
    status: board.isGameOver() ? "completed" : "in-progress",
    result: gameResult(board),
    updatedAt: Date.now(),
  };
}
export function playPgn(s: PlaySession) {
  const board = playBoard(s);
  board.header(
    "Event",
    s.source ? "ChessLens position practice" : "ChessLens game",
    "White",
    s.side === "w" ? "You" : s.options.engine.name,
    "Black",
    s.side === "b" ? "You" : s.options.engine.name,
    "Result",
    s.result,
  );
  return board.pgn();
}
export function validatePlay(value: unknown): PlaySession {
  const s = value as PlaySession;
  if (
    !s ||
    s.version !== 1 ||
    typeof s.id !== "string" ||
    !s.id ||
    s.id.length > 200 ||
    !Number.isInteger(s.revision) ||
    s.revision < 0 ||
    typeof s.startingFen !== "string" ||
    !Array.isArray(s.moves) ||
    s.moves.length > 10000 ||
    s.moves.some(
      (m) => typeof m !== "string" || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m),
    ) ||
    !["w", "b"].includes(s.side) ||
    !["in-progress", "completed", "abandoned"].includes(s.status) ||
    !Number.isFinite(s.createdAt) ||
    !Number.isFinite(s.updatedAt) ||
    !s.options ||
    !sameOptions(s.options, validOptions(s.options))
  )
    throw Error("Invalid play session.");
  engineUrl(
    s.options.engine.url,
    typeof document === "undefined"
      ? "https://chesslens.invalid/"
      : document.baseURI,
  );
  const board = playBoard(s);
  if (
    s.result !== gameResult(board) ||
    (s.status === "completed") !== board.isGameOver()
  )
    throw Error("Invalid play result.");
  if (
    s.source &&
    (typeof s.source.pgn !== "string" ||
      s.source.pgn.length > 1000000 ||
      !Number.isInteger(s.source.ply) ||
      s.source.ply < 0)
  )
    throw Error("Invalid source game.");
  return {
    ...s,
    options: {
      ...validOptions(s.options),
      multiPV: 1,
      cpuMode: "single",
      useCache: false,
    },
  };
}
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("chesslens-play", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("sessions", { keyPath: "id" });
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(Error("Close other ChessLens tabs and retry."));
    request.onsuccess = () => resolve(request.result);
  });
}
export async function listPlaySessions(): Promise<PlaySession[]> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const r = db.transaction("sessions").objectStore("sessions").getAll();
      r.onerror = () => reject(r.error);
      r.onsuccess = () => {
        try {
          resolve(
            r.result
              .map(validatePlay)
              .sort((a, b) => b.updatedAt - a.updatedAt),
          );
        } catch (e) {
          reject(e);
        }
      };
    });
  } finally {
    db.close();
  }
}
export async function savePlaySession(
  session: PlaySession,
  restore = false,
): Promise<PlaySession> {
  const clean = validatePlay(session),
    db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("sessions", "readwrite"),
        store = tx.objectStore("sessions"),
        get = store.get(clean.id);
      let saved = clean,
        conflict = false;
      get.onsuccess = () => {
        const previous = get.result as PlaySession | undefined;
        if (restore && previous) {
          saved = previous;
          return;
        }
        if (!restore && (previous?.revision ?? 0) !== clean.revision) {
          conflict = true;
          tx.abort();
          return;
        }
        saved = { ...clean, revision: clean.revision + 1 };
        store.put(saved);
      };
      tx.oncomplete = () => {
        window.dispatchEvent(new Event("chesslens-play-updated"));
        resolve(saved);
      };
      tx.onabort = tx.onerror = () =>
        reject(
          Error(
            conflict
              ? "This game changed in another tab. Close this session and resume the latest copy."
              : "Game could not be saved. Check browser storage and retry.",
          ),
        );
    });
  } finally {
    db.close();
  }
}
