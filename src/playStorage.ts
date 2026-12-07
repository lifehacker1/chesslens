import { Chess, DEFAULT_POSITION } from "chess.js";
import { defaultOptions, engineUrl, type AnalysisOptions } from "./engine";
import { sameOptions, validOptions } from "./reviewStorage";
import {
  clockRemaining,
  playTimeControls,
  startPlayClock,
  updatePlayClock,
  type PlayClock,
} from "./playClock";

export const playStrengthPresets = [
  { id: "casual", label: "Casual · Depth 4", depth: 4, movetime: 250 },
  { id: "club", label: "Club · Depth 8", depth: 8, movetime: 600 },
  {
    id: "master",
    label: "Master · Depth 12",
    depth: defaultOptions.depth,
    movetime: defaultOptions.movetime,
  },
  { id: "max", label: "Max · Depth 16", depth: 16, movetime: 2200 },
] as const;

export type PlayStrengthId = (typeof playStrengthPresets)[number]["id"];

export function describePlayStrength(options: Pick<AnalysisOptions, "depth">) {
  const match = playStrengthPresets.find((p) => p.depth === options.depth);
  return match ? match.label : `Custom · Depth ${options.depth}`;
}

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
  clock?: PlayClock;
  endedBy?: "timeout" | "resign" | "draw";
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
  initialMs?: number,
  incrementMs?: number,
  strength: PlayStrengthId = "master",
): PlaySession {
  const board = new Chess(fen);
  const preset =
    playStrengthPresets.find((p) => p.id === strength) ??
    playStrengthPresets[2];
  return {
    version: 1,
    id: crypto.randomUUID(),
    revision: 0,
    startingFen: board.fen(),
    moves: [],
    side,
    options: {
      ...defaultOptions,
      depth: preset.depth,
      movetime: preset.movetime,
      multiPV: 1,
      cpuMode: "single",
      useCache: false,
    },
    status: board.isGameOver() ? "completed" : "in-progress",
    result: gameResult(board),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    source,
    ...(initialMs && !board.isGameOver()
      ? { clock: startPlayClock(initialMs, Date.now(), incrementMs) }
      : {}),
  };
}

export function settlePlayTimeout(
  s: PlaySession,
  now = Date.now(),
): PlaySession {
  if (!s.clock || s.status !== "in-progress") return s;
  const turn = playBoard(s).turn();
  if (clockRemaining(s.clock, turn, now)[turn] > 0) return s;
  return {
    ...s,
    clock: updatePlayClock(s.clock, turn, now, false),
    status: "completed",
    result: turn === "w" ? "0-1" : "1-0",
    endedBy: "timeout",
    updatedAt: now,
  };
}

export function resignPlay(s: PlaySession, now = Date.now()): PlaySession {
  if (s.status !== "in-progress") return s;
  const turn = playBoard(s).turn();
  return {
    ...s,
    clock: s.clock && updatePlayClock(s.clock, turn, now, false),
    status: "completed",
    result: s.side === "w" ? "0-1" : "1-0",
    endedBy: "resign",
    updatedAt: now,
  };
}

export function drawPlay(s: PlaySession, now = Date.now()): PlaySession {
  if (s.status !== "in-progress") return s;
  const turn = playBoard(s).turn();
  return {
    ...s,
    clock: s.clock && updatePlayClock(s.clock, turn, now, false),
    status: "completed",
    result: "1/2-1/2",
    endedBy: "draw",
    updatedAt: now,
  };
}

export function advancePlay(
  s: PlaySession,
  move: string,
  now = Date.now(),
): PlaySession {
  if (s.status !== "in-progress") throw Error("This game has ended.");
  const expired = settlePlayTimeout(s, now);
  if (expired !== s) return expired;
  const board = playBoard(s);
  const turn = board.turn();
  const m = board.move(move);
  const clock =
    s.clock && updatePlayClock(s.clock, turn, now, !board.isGameOver());
  if (clock) clock.remaining[turn] += clock.incrementMs ?? 0;
  return {
    ...s,
    moves: [...s.moves, m.from + m.to + (m.promotion || "")],
    status: board.isGameOver() ? "completed" : "in-progress",
    result: gameResult(board),
    updatedAt: now,
    clock,
  };
}

export function undoPlayTurn(s: PlaySession): PlaySession {
  if (s.clock) return s;
  const moves = [...s.moves];
  if (moves.length) moves.pop();
  if (moves.length && playBoard({ ...s, moves }).turn() !== s.side) moves.pop();
  const board = playBoard({ ...s, moves });
  return {
    ...s,
    moves,
    endedBy: undefined,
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
  if (s.clock) {
    const base = s.clock.initialMs / 1000;
    board.setHeader(
      "TimeControl",
      s.clock.incrementMs
        ? `${base}+${s.clock.incrementMs / 1000}`
        : String(base),
    );
  }
  if (s.endedBy === "timeout") board.setHeader("Termination", "time forfeit");
  else if (s.endedBy === "resign") board.setHeader("Termination", "normal");
  else if (s.endedBy === "draw") board.setHeader("Termination", "agreement");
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
    s.clock &&
    (!playTimeControls.some(
      ({ initialMs, incrementMs }) =>
        initialMs === s.clock?.initialMs &&
        incrementMs === (s.clock.incrementMs ?? 0),
    ) ||
      !["w", "b"].every((side) => {
        const ms = s.clock?.remaining?.[side as "w" | "b"];
        return (
          typeof ms === "number" &&
          Number.isFinite(ms) &&
          ms >= 0 &&
          ms <=
            s.clock!.initialMs +
              Math.ceil(s.moves.length / 2) * (s.clock!.incrementMs ?? 0)
        );
      }) ||
      (s.status === "in-progress"
        ? !Number.isFinite(s.clock.startedAt)
        : s.clock.startedAt !== null))
  )
    throw Error("Invalid play clock.");
  if (s.endedBy !== undefined) {
    if (!["timeout", "resign", "draw"].includes(s.endedBy))
      throw Error("Invalid endedBy reason.");
    if (board.isGameOver() || s.status !== "completed")
      throw Error("Invalid special termination state.");
    if (
      s.endedBy === "timeout" &&
      (s.clock?.remaining[board.turn()] !== 0 ||
        s.result !== (board.turn() === "w" ? "0-1" : "1-0"))
    )
      throw Error("Invalid timeout result.");
    if (
      s.endedBy === "resign" &&
      s.result !== (s.side === "w" ? "0-1" : "1-0")
    )
      throw Error("Invalid resign result.");
    if (s.endedBy === "draw" && s.result !== "1/2-1/2")
      throw Error("Invalid draw result.");
  } else if (
    s.result !== gameResult(board) ||
    (s.status === "completed") !== board.isGameOver()
  ) {
    throw Error("Invalid play result.");
  }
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

export async function deletePlaySession(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("sessions", "readwrite");
      tx.objectStore("sessions").delete(id);
      tx.oncomplete = () => {
        window.dispatchEvent(new Event("chesslens-play-updated"));
        resolve();
      };
      tx.onabort = tx.onerror = () =>
        reject(Error("Could not delete saved game."));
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
