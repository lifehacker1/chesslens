import { Chess, DEFAULT_POSITION } from "chess.js";
import {
  validTargetElo,
  defaultOptions,
  engineUrl,
  type AnalysisOptions,
} from "./engine";
import { sameOptions, validOptions } from "./reviewStorage";
import {
  clockRemaining,
  dailyMoveMs,
  elapsedPlayTime,
  isSupportedPlayClock,
  startElapsedPlayClock,
  startPlayClock,
  updatePlayClock,
  type PlayClock,
  type ClockSide,
  type ElapsedPlayClock,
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

export function describePlayStrength(
  options: Pick<AnalysisOptions, "depth">,
  targetElo?: number,
) {
  if (targetElo !== undefined) return `Target ${targetElo} Elo`;
  const match = playStrengthPresets.find((p) => p.depth === options.depth);
  return match ? match.label : `Custom · Depth ${options.depth}`;
}

export type PlaySessionType = "new-game" | "position-practice";

export type PlayPracticeSource =
  | {
      kind: "review";
      label: string;
      pgn: string;
      ply: number;
      branch?: string | null;
      betterMovesOpen?: boolean;
      alternativeCursor?: { best: string; step: number };
    }
  | {
      kind: "opening";
      label: string;
      openingId: string;
      mode: "study" | "model" | "drill";
      ply: number;
      side?: "w" | "b";
      deviationUci?: string;
      hint?: boolean;
    }
  | {
      kind: "coach";
      label: string;
      pgn: string;
      ply: number;
      comparing?: boolean;
      line?: "played" | "engine";
      step?: number;
      fromReview?: boolean;
    }
  | {
      kind: "puzzle";
      label: string;
      puzzleId: string;
      fen: string;
    }
  | {
      kind: "master-game";
      label: string;
      gameId: string;
      pointIdx: number;
      replayPly?: number | null;
      origin?: "home" | "practice";
      solved?: boolean;
      revealed?: boolean;
      hintShown?: boolean;
      coachPath?: "anand-v1";
    }
  | {
      kind: "championship";
      label: string;
      packId: string;
      checkpointId: string;
    }
  | {
      kind: "middlegame";
      label: string;
      lessonId: string;
      fen: string;
    }
  | {
      kind: "endgame";
      label: string;
      lessonId: string;
      fen: string;
    };

export interface PlaySession {
  version: 1;
  id: string;
  revision: number;
  strengthId?: PlayStrengthId;
  targetElo?: number;
  title?: string;
  taggedPgn?: boolean;
  sessionType?: PlaySessionType;
  startingFen: string;
  moves: string[];
  side: "w" | "b";
  options: AnalysisOptions;
  status: "in-progress" | "completed" | "abandoned";
  result: string;
  createdAt: number;
  updatedAt: number;
  source?: { pgn: string; ply: number };
  practiceSource?: PlayPracticeSource;
  priorFen?: string;
  priorMoves?: string[];
  clock?: PlayClock;
  elapsedClock?: ElapsedPlayClock;
  endedBy?: "timeout" | "resign" | "draw";
}

export function resolvePlaySessionType(
  s: Pick<
    PlaySession,
    "sessionType" | "startingFen" | "source" | "practiceSource"
  >,
): PlaySessionType {
  if (s.sessionType === "new-game" || s.sessionType === "position-practice")
    return s.sessionType;
  const normalizedStart = new Chess(s.startingFen).fen();
  return s.practiceSource || s.source || normalizedStart !== DEFAULT_POSITION
    ? "position-practice"
    : "new-game";
}

export function describePlaySource(
  s: Pick<
    PlaySession,
    "sessionType" | "startingFen" | "source" | "practiceSource"
  >,
): string | undefined {
  if (s.practiceSource?.label) return s.practiceSource.label;
  if (s.source)
    return s.source.ply > 0
      ? `Review · ply ${s.source.ply}`
      : "Review · Starting position";
  if (resolvePlaySessionType(s) === "position-practice")
    return "Custom position";
  return undefined;
}

export function playSessionBoard(
  s: Pick<PlaySession, "startingFen" | "moves">,
) {
  const board = new Chess(s.startingFen);
  for (const move of s.moves) board.move(move);
  return board;
}

export function playBoard(
  s: Pick<PlaySession, "startingFen" | "moves" | "priorFen" | "priorMoves">,
) {
  if (s.priorMoves?.length) {
    const board = new Chess(s.priorFen ?? DEFAULT_POSITION);
    for (const move of s.priorMoves) board.move(move);
    for (const move of s.moves) board.move(move);
    return board;
  }
  return playSessionBoard(s);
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

export interface PlaySessionInit {
  targetElo?: number;
  engine?: AnalysisOptions["engine"];
  sessionType?: PlaySessionType;
  practiceSource?: PlayPracticeSource;
  priorFen?: string;
  priorMoves?: string[];
}

function newPlayId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // getRandomValues is also available on a local HTTP address opened by a phone.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export function newPlaySession(
  fen = DEFAULT_POSITION,
  side: "w" | "b" = "w",
  source?: PlaySession["source"],
  initialMs?: number,
  incrementMs?: number,
  strength: PlayStrengthId = "master",
  init?: PlaySessionInit,
): PlaySession {
  const startBoard = new Chess(fen);
  const startingFen = startBoard.fen();
  let priorFen: string | undefined;
  let priorMoves: string[] | undefined;
  if (init?.priorMoves?.length) {
    const rootFen = new Chess(init.priorFen ?? DEFAULT_POSITION).fen();
    const prefixBoard = new Chess(rootFen);
    const normalizedPrefix: string[] = [];
    let validPrefix = true;
    for (const rawMove of init.priorMoves) {
      try {
        const m = prefixBoard.move(rawMove);
        normalizedPrefix.push(m.from + m.to + (m.promotion || ""));
      } catch {
        validPrefix = false;
        break;
      }
    }
    if (validPrefix && prefixBoard.fen() === startingFen) {
      priorMoves = normalizedPrefix;
      if (rootFen !== DEFAULT_POSITION) priorFen = rootFen;
    }
  }
  const practiceSource = init?.practiceSource;
  const legacySource =
    source ??
    (practiceSource?.kind === "review"
      ? { pgn: practiceSource.pgn, ply: practiceSource.ply }
      : undefined);
  const sessionType: PlaySessionType =
    init?.sessionType ??
    (practiceSource || legacySource || startingFen !== DEFAULT_POSITION
      ? "position-practice"
      : "new-game");
  const board = playBoard({
    startingFen,
    moves: [],
    priorFen,
    priorMoves,
  });
  if (init?.targetElo !== undefined) {
    if (!validTargetElo(init.targetElo, init.engine ?? defaultOptions.engine))
      throw Error("Invalid opponent Elo.");
    strength = "max";
  }
  const preset =
    playStrengthPresets.find((p) => p.id === strength) ??
    playStrengthPresets[2];
  return {
    version: 1,
    id: newPlayId(),
    revision: 0,
    strengthId: preset.id,
    targetElo: init?.targetElo,
    taggedPgn: true,
    sessionType,
    startingFen,
    moves: [],
    side,
    options: {
      ...defaultOptions,
      engine: init?.engine ?? defaultOptions.engine,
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
    source: legacySource,
    ...(practiceSource ? { practiceSource } : {}),
    ...(priorFen ? { priorFen } : {}),
    ...(priorMoves ? { priorMoves } : {}),
    ...(initialMs && !board.isGameOver()
      ? { clock: startPlayClock(initialMs, Date.now(), incrementMs) }
      : {}),
  };
}

export function playElapsedClock(s: PlaySession): ElapsedPlayClock {
  return (
    s.elapsedClock ??
    startElapsedPlayClock(
      s.status === "in-progress"
        ? s.moves.length
          ? s.updatedAt
          : s.createdAt
        : null,
    )
  );
}

function advanceElapsedClock(
  s: PlaySession,
  turn: ClockSide,
  now: number,
  running: boolean,
): ElapsedPlayClock | undefined {
  if (s.clock) return undefined;
  return {
    spent: elapsedPlayTime(playElapsedClock(s), turn, now),
    startedAt: running ? now : null,
  };
}

/** A saved offline game has no running clock until it is opened again. */
export function playClockRunning(s: PlaySession): boolean {
  return (
    s.status === "in-progress" &&
    (s.clock
      ? s.clock.startedAt !== null
      : playElapsedClock(s).startedAt !== null)
  );
}

export function pausePlayClocks(s: PlaySession, now = Date.now()): PlaySession {
  if (!playClockRunning(s)) return s;
  const turn = playBoard(s).turn();
  return {
    ...s,
    clock: s.clock && updatePlayClock(s.clock, turn, now, false),
    elapsedClock: advanceElapsedClock(s, turn, now, false),
  };
}

export function resumePlayClocks(
  s: PlaySession,
  now = Date.now(),
): PlaySession {
  if (s.status !== "in-progress" || playClockRunning(s)) return s;
  return s.clock
    ? { ...s, clock: { ...s.clock, startedAt: now } }
    : { ...s, elapsedClock: { ...playElapsedClock(s), startedAt: now } };
}

/** Freeze legacy saves at their last persisted turn boundary, not at reopen. */
export function freezeSavedPlayClocks(s: PlaySession): PlaySession {
  const startedAt = s.clock ? s.clock.startedAt : playElapsedClock(s).startedAt;
  return pausePlayClocks(s, startedAt ?? s.updatedAt);
}

export function clockCheckpointKey(id: string) {
  return "chesslens-play-clock-v1:" + id;
}

/** Synchronous checkpoint survives pagehide even when IndexedDB cannot finish.
 * Only clock values are stored; the board and revision remain in IndexedDB.
 */
export function checkpointPlayClocks(s: PlaySession, now = Date.now()) {
  if (s.status !== "in-progress") return;
  const frozen = pausePlayClocks(s, now);
  try {
    const key = clockCheckpointKey(s.id);
    const previous = JSON.parse(localStorage.getItem(key) ?? "null");
    if (previous?.revision > s.revision) return;
    // One atomic localStorage value, not a second independently written key.
    // A failed random source must not cost the user their clock checkpoint;
    // the tokenless fallback is readable by legacy clients but uncertifiable.
    let token: string | undefined;
    try {
      token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
    } catch {}
    localStorage.setItem(
      key,
      JSON.stringify({
        revision: s.revision,
        token,
        clock: frozen.clock,
        elapsedClock: frozen.elapsedClock,
      }),
    );
  } catch {}
}

function applyClockCheckpoint(s: PlaySession, raw: string | null) {
  if (s.status !== "in-progress") return { session: s, applied: false };
  try {
    const checkpoint = JSON.parse(raw ?? "null");
    if (checkpoint?.revision === s.revision) {
      const candidate = validatePlay({
        ...s,
        clock: checkpoint.clock,
        elapsedClock: checkpoint.elapsedClock,
      });
      // Never change clock presets or allow a stale clock to grant extra time.
      if (
        s.clock &&
        candidate.clock &&
        s.clock.initialMs === candidate.clock.initialMs &&
        (s.clock.incrementMs ?? 0) === (candidate.clock.incrementMs ?? 0) &&
        candidate.clock.startedAt === null &&
        candidate.clock.remaining.w <= s.clock.remaining.w &&
        candidate.clock.remaining.b <= s.clock.remaining.b
      )
        return { session: candidate, applied: true };
      if (
        !s.clock &&
        !candidate.clock &&
        candidate.elapsedClock?.startedAt === null &&
        candidate.elapsedClock.spent.w >= playElapsedClock(s).spent.w &&
        candidate.elapsedClock.spent.b >= playElapsedClock(s).spent.b
      )
        return { session: candidate, applied: true };
    }
  } catch {}
  return { session: s, applied: false };
}

/** Apply the exact observed checkpoint once, without another storage read.
 * The existing reader intentionally accepts tokenless legacy checkpoints. */
export function resolveSavedPlayCheckpoint(value: unknown, raw: string | null) {
  return applyClockCheckpoint(freezeSavedPlayClocks(validatePlay(value)), raw);
}

export function readSavedPlay(value: unknown): PlaySession {
  const s = freezeSavedPlayClocks(validatePlay(value));
  if (s.status !== "in-progress") return s;
  try {
    return applyClockCheckpoint(
      s,
      localStorage.getItem(clockCheckpointKey(s.id)),
    ).session;
  } catch {}
  return s;
}

// Narrow proven case of FIDE 6.9: a legal bare king cannot give mate.
// Do not generalize material heuristics to other helpmate possibilities.
function nonFlaggingSideHasOnlyKing(board: Chess) {
  const flag = board.turn();
  return !board
    .board()
    .some((rank) =>
      rank.some((piece) => piece && piece.color !== flag && piece.type !== "k"),
    );
}

export function settlePlayTimeout(
  s: PlaySession,
  now = Date.now(),
): PlaySession {
  if (!s.clock || s.status !== "in-progress") return s;
  const board = playBoard(s);
  const turn = board.turn();
  if (clockRemaining(s.clock, turn, now)[turn] > 0) return s;
  return {
    ...s,
    clock: updatePlayClock(s.clock, turn, now, false),
    status: "completed",
    result: nonFlaggingSideHasOnlyKing(board)
      ? "1/2-1/2"
      : turn === "w"
        ? "0-1"
        : "1-0",
    endedBy: "timeout",
    updatedAt: (s.clock.startedAt ?? now) + s.clock.remaining[turn],
  };
}

export function resignPlay(s: PlaySession, now = Date.now()): PlaySession {
  if (s.status !== "in-progress") return s;
  const turn = playBoard(s).turn();
  return {
    ...s,
    clock: s.clock && updatePlayClock(s.clock, turn, now, false),
    elapsedClock: advanceElapsedClock(s, turn, now, false),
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
    elapsedClock: advanceElapsedClock(s, turn, now, false),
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
  if (clock) {
    if (clock.initialMs === dailyMoveMs)
      clock.remaining[turn] = clock.initialMs;
    else clock.remaining[turn] += clock.incrementMs ?? 0;
  }
  return {
    ...s,
    moves: [...s.moves, m.from + m.to + (m.promotion || "")],
    status: board.isGameOver() ? "completed" : "in-progress",
    result: gameResult(board),
    updatedAt: now,
    clock,
    elapsedClock: advanceElapsedClock(s, turn, now, !board.isGameOver()),
  };
}

export function undoPlayTurn(s: PlaySession): PlaySession {
  if (s.clock) return s;
  const moves = [...s.moves];
  if (moves.length) moves.pop();
  if (moves.length && playBoard({ ...s, moves }).turn() !== s.side) moves.pop();
  const board = playBoard({ ...s, moves });
  const now = Date.now();
  return {
    ...s,
    moves,
    endedBy: undefined,
    status: board.isGameOver() ? "completed" : "in-progress",
    result: gameResult(board),
    updatedAt: now,
    elapsedClock: advanceElapsedClock(
      s,
      playBoard(s).turn(),
      now,
      !board.isGameOver(),
    ),
  };
}

export function playPgn(s: PlaySession) {
  const board = playSessionBoard(s);
  const isPractice = resolvePlaySessionType(s) === "position-practice";
  board.header(
    "Event",
    isPractice ? "ChessLens position practice" : "ChessLens game",
    "White",
    s.side === "w" ? "You" : s.options.engine.name,
    "Black",
    s.side === "b" ? "You" : s.options.engine.name,
    "Result",
    s.result,
  );
  if (!s.moves.length && s.status !== "in-progress")
    board.setHeader("ChessLensStatus", "finished");
  if (s.targetElo) board.setHeader("ChessLensTargetElo", String(s.targetElo));
  if (s.taggedPgn) board.setHeader("ChessLensId", s.id);
  if (s.clock) {
    const base = s.clock.initialMs / 1000;
    board.setHeader(
      "TimeControl",
      s.clock.initialMs === dailyMoveMs
        ? "1/86400"
        : s.clock.incrementMs
          ? `${base}+${s.clock.incrementMs / 1000}`
          : String(base),
    );
  }
  if (s.endedBy === "timeout") board.setHeader("Termination", "time forfeit");
  else if (s.endedBy === "resign") board.setHeader("Termination", "normal");
  else if (s.endedBy === "draw") board.setHeader("Termination", "agreement");
  return board.pgn();
}

function validatePracticeSource(value: unknown): PlayPracticeSource {
  const src = value as PlayPracticeSource | null;
  if (
    !src ||
    typeof src !== "object" ||
    typeof src.label !== "string" ||
    !src.label.trim() ||
    src.label.length > 240
  )
    throw Error("Invalid practice source.");
  switch (src.kind) {
    case "review": {
      if (
        typeof src.pgn !== "string" ||
        src.pgn.length > 1_000_000 ||
        !Number.isInteger(src.ply) ||
        src.ply < 0 ||
        (src.branch !== undefined &&
          src.branch !== null &&
          typeof src.branch !== "string") ||
        (src.betterMovesOpen !== undefined &&
          typeof src.betterMovesOpen !== "boolean") ||
        (src.alternativeCursor !== undefined &&
          (typeof src.alternativeCursor?.best !== "string" ||
            !Number.isInteger(src.alternativeCursor.step) ||
            src.alternativeCursor.step < 0))
      )
        throw Error("Invalid review practice source.");
      let branch: string | null | undefined = src.branch;
      if (typeof branch === "string") branch = new Chess(branch).fen();
      return {
        kind: "review",
        label: src.label,
        pgn: src.pgn,
        ply: src.ply,
        ...(branch !== undefined ? { branch } : {}),
        ...(src.betterMovesOpen !== undefined
          ? { betterMovesOpen: src.betterMovesOpen }
          : {}),
        ...(src.alternativeCursor
          ? {
              alternativeCursor: {
                best: src.alternativeCursor.best,
                step: src.alternativeCursor.step,
              },
            }
          : {}),
      };
    }
    case "opening": {
      if (
        typeof src.openingId !== "string" ||
        !src.openingId ||
        src.openingId.length > 120 ||
        !["study", "model", "drill"].includes(src.mode) ||
        !Number.isInteger(src.ply) ||
        src.ply < 0 ||
        src.ply > 1000 ||
        (src.side !== undefined && !["w", "b"].includes(src.side)) ||
        (src.deviationUci !== undefined &&
          (typeof src.deviationUci !== "string" ||
            !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(src.deviationUci))) ||
        (src.hint !== undefined && typeof src.hint !== "boolean")
      )
        throw Error("Invalid opening practice source.");
      return {
        kind: "opening",
        label: src.label,
        openingId: src.openingId,
        mode: src.mode,
        ply: src.ply,
        ...(src.side ? { side: src.side } : {}),
        ...(src.deviationUci ? { deviationUci: src.deviationUci } : {}),
        ...(src.hint !== undefined ? { hint: src.hint } : {}),
      };
    }
    case "coach": {
      if (
        typeof src.pgn !== "string" ||
        src.pgn.length > 1_000_000 ||
        !Number.isInteger(src.ply) ||
        src.ply < 0 ||
        (src.comparing !== undefined && typeof src.comparing !== "boolean") ||
        (src.line !== undefined && !["played", "engine"].includes(src.line)) ||
        (src.step !== undefined &&
          (!Number.isInteger(src.step) || src.step < 0 || src.step > 1000)) ||
        (src.fromReview !== undefined && typeof src.fromReview !== "boolean")
      )
        throw Error("Invalid coach practice source.");
      return {
        kind: "coach",
        label: src.label,
        pgn: src.pgn,
        ply: src.ply,
        ...(src.comparing !== undefined ? { comparing: src.comparing } : {}),
        ...(src.line ? { line: src.line } : {}),
        ...(src.step !== undefined ? { step: src.step } : {}),
        ...(src.fromReview !== undefined ? { fromReview: src.fromReview } : {}),
      };
    }
    case "puzzle": {
      if (
        typeof src.puzzleId !== "string" ||
        !src.puzzleId ||
        src.puzzleId.length > 200 ||
        typeof src.fen !== "string"
      )
        throw Error("Invalid puzzle practice source.");
      return {
        kind: "puzzle",
        label: src.label,
        puzzleId: src.puzzleId,
        fen: new Chess(src.fen).fen(),
      };
    }
    case "master-game": {
      if (
        typeof src.gameId !== "string" ||
        !src.gameId ||
        src.gameId.length > 120 ||
        !Number.isInteger(src.pointIdx) ||
        src.pointIdx < 0 ||
        src.pointIdx > 1000 ||
        (src.replayPly !== undefined &&
          src.replayPly !== null &&
          (!Number.isInteger(src.replayPly) ||
            src.replayPly < 0 ||
            src.replayPly > 1000)) ||
        (src.origin !== undefined &&
          !["home", "practice"].includes(src.origin)) ||
        (src.solved !== undefined && typeof src.solved !== "boolean") ||
        (src.revealed !== undefined && typeof src.revealed !== "boolean") ||
        (src.hintShown !== undefined && typeof src.hintShown !== "boolean") ||
        (src.coachPath !== undefined && src.coachPath !== "anand-v1")
      )
        throw Error("Invalid master-game practice source.");
      return {
        kind: "master-game",
        label: src.label,
        gameId: src.gameId,
        pointIdx: src.pointIdx,
        ...(src.replayPly !== undefined ? { replayPly: src.replayPly } : {}),
        ...(src.origin ? { origin: src.origin } : {}),
        ...(src.solved !== undefined ? { solved: src.solved } : {}),
        ...(src.revealed !== undefined ? { revealed: src.revealed } : {}),
        ...(src.hintShown !== undefined ? { hintShown: src.hintShown } : {}),
        ...(src.coachPath ? { coachPath: src.coachPath } : {}),
      };
    }
    case "championship": {
      if (
        typeof src.packId !== "string" ||
        !src.packId ||
        src.packId.length > 120 ||
        typeof src.checkpointId !== "string" ||
        !src.checkpointId ||
        src.checkpointId.length > 120
      )
        throw Error("Invalid championship practice source.");
      return {
        kind: "championship",
        label: src.label,
        packId: src.packId,
        checkpointId: src.checkpointId,
      };
    }
    case "middlegame": {
      if (
        typeof src.lessonId !== "string" ||
        !src.lessonId ||
        src.lessonId.length > 120 ||
        typeof src.fen !== "string"
      )
        throw Error("Invalid middlegame practice source.");
      return {
        kind: "middlegame",
        label: src.label,
        lessonId: src.lessonId,
        fen: new Chess(src.fen).fen(),
      };
    }
    case "endgame": {
      if (
        typeof src.lessonId !== "string" ||
        !src.lessonId ||
        src.lessonId.length > 120 ||
        typeof src.fen !== "string"
      )
        throw Error("Invalid endgame practice source.");
      return {
        kind: "endgame",
        label: src.label,
        lessonId: src.lessonId,
        fen: new Chess(src.fen).fen(),
      };
    }
    default:
      throw Error("Invalid practice source.");
  }
}

export function validatePlay(value: unknown): PlaySession {
  const s = value as PlaySession;
  if (
    !s ||
    s.version !== 1 ||
    typeof s.id !== "string" ||
    !s.id ||
    (s.title !== undefined &&
      (typeof s.title !== "string" || s.title.length > 120)) ||
    (s.taggedPgn !== undefined && typeof s.taggedPgn !== "boolean") ||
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
  if (
    s.sessionType !== undefined &&
    s.sessionType !== "new-game" &&
    s.sessionType !== "position-practice"
  )
    throw Error("Invalid session type.");
  if (
    s.strengthId !== undefined &&
    !playStrengthPresets.some(
      (preset) =>
        preset.id === s.strengthId &&
        preset.depth === s.options.depth &&
        preset.movetime === s.options.movetime,
    )
  )
    throw Error("Invalid play difficulty.");
  if (
    s.targetElo !== undefined &&
    (s.strengthId !== "max" ||
      !validTargetElo(s.targetElo, s.options.engine) ||
      s.options.useCache !== false ||
      s.options.multiPV !== 1)
  )
    throw Error("Invalid opponent Elo.");
  const startBoard = new Chess(s.startingFen);
  if (s.priorFen !== undefined && typeof s.priorFen !== "string")
    throw Error("Invalid prior FEN.");
  if (s.priorMoves !== undefined) {
    if (
      !Array.isArray(s.priorMoves) ||
      !s.priorMoves.length ||
      s.priorMoves.length > 10000 ||
      s.priorMoves.some(
        (m) =>
          typeof m !== "string" || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m),
      )
    )
      throw Error("Invalid prior move history.");
    const prefixBoard = new Chess(s.priorFen ?? DEFAULT_POSITION);
    for (const m of s.priorMoves) prefixBoard.move(m);
    if (prefixBoard.fen() !== startBoard.fen())
      throw Error("Prior move history does not match starting FEN.");
  } else if (s.priorFen !== undefined) {
    throw Error("Invalid prior FEN without prior move history.");
  }
  const practiceSource =
    s.practiceSource !== undefined
      ? validatePracticeSource(s.practiceSource)
      : undefined;
  engineUrl(
    s.options.engine.url,
    typeof document === "undefined"
      ? "https://chesslens.invalid/"
      : document.baseURI,
  );
  const board = playBoard(s);
  if (
    s.clock &&
    (!isSupportedPlayClock(s.clock.initialMs, s.clock.incrementMs ?? 0) ||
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
        ? s.clock.startedAt !== null && !Number.isFinite(s.clock.startedAt)
        : s.clock.startedAt !== null))
  )
    throw Error("Invalid play clock.");
  if (
    s.elapsedClock !== undefined &&
    (!s.elapsedClock ||
      s.clock ||
      !(["w", "b"] as const).every((side) => {
        const ms = s.elapsedClock?.spent?.[side];
        return typeof ms === "number" && Number.isFinite(ms) && ms >= 0;
      }) ||
      (s.status === "in-progress"
        ? s.elapsedClock.startedAt !== null &&
          !Number.isFinite(s.elapsedClock.startedAt)
        : s.elapsedClock.startedAt !== null))
  )
    throw Error("Invalid elapsed clock.");
  if (s.endedBy !== undefined) {
    if (!["timeout", "resign", "draw"].includes(s.endedBy))
      throw Error("Invalid endedBy reason.");
    if (board.isGameOver() || s.status !== "completed")
      throw Error("Invalid special termination state.");
    if (
      s.endedBy === "timeout" &&
      (s.clock?.remaining[board.turn()] !== 0 ||
        // Reader-first compatibility: retain previously recorded decisive
        // results even in bare-king positions. New draws must be provable.
        (s.result !== (board.turn() === "w" ? "0-1" : "1-0") &&
          !(s.result === "1/2-1/2" && nonFlaggingSideHasOnlyKing(board))))
    )
      throw Error("Invalid timeout result.");
    if (s.endedBy === "resign" && s.result !== (s.side === "w" ? "0-1" : "1-0"))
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
  const sessionType = resolvePlaySessionType({
    ...s,
    practiceSource,
  });
  return {
    ...s,
    sessionType,
    startingFen: startBoard.fen(),
    ...(practiceSource ? { practiceSource } : {}),
    options: {
      ...validOptions(s.options),
      multiPV: 1,
      cpuMode: "single",
      useCache: false,
    },
  };
}

// An explicit future layout, created only in isolated fixtures until rollback
// and backup recovery are proven. Ordinary opens never upgrade v1.
export const PLAY_HISTORY_META = "play-history-meta";
export const PLAY_HISTORY_REVISION = "play-history-revision-v1";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("chesslens-play");
    let abandoned = false;
    request.onupgradeneeded = (event) => {
      if (event.oldVersion !== 0) {
        request.transaction?.abort();
        return;
      }
      request.result.createObjectStore("sessions", { keyPath: "id" });
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      abandoned = true;
      reject(Error("Close other ChessLens tabs and retry."));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (abandoned) {
        db.close();
        return;
      }
      let obsolete = false;
      db.onversionchange = () => {
        obsolete = true;
        db.close();
      };
      let probe: IDBTransaction | undefined;
      try {
        const names = [...db.objectStoreNames];
        const legacy = db.version === 1 && names.length === 1;
        const fenced =
          db.version === 2 &&
          names.length === 2 &&
          names.includes(PLAY_HISTORY_META);
        if ((!legacy && !fenced) || !names.includes("sessions"))
          throw Error("Unsupported Play storage layout.");
        probe = db.transaction(names, "readonly");
        const sessions = probe.objectStore("sessions");
        if (sessions.keyPath !== "id" || sessions.autoIncrement)
          throw Error("Incompatible Play sessions store.");
        if (fenced) {
          const meta = probe.objectStore(PLAY_HISTORY_META);
          if (meta.keyPath !== null || meta.autoIncrement)
            throw Error("Incompatible Play history revision store.");
        }
        // Even a metadata-only transaction remains active until completion.
        // Returning a close-pending connection can block an immediate upgrade.
        probe.oncomplete = () => {
          if (obsolete) reject(Error("Play storage version changed. Retry."));
          else resolve(db);
        };
        const currentProbe = probe;
        probe.onabort = () => {
          db.close();
          reject(
            currentProbe.error ?? Error("Play storage probe interrupted."),
          );
        };
      } catch (error) {
        db.close();
        // A rejected layout may still have an active schema probe. Wait for
        // that transaction to settle before exposing the rejection.
        if (probe) probe.oncomplete = probe.onabort = () => reject(error);
        else reject(error);
      }
    };
  });
}

function playWriteTransaction(db: IDBDatabase): IDBTransaction {
  return db.transaction(
    db.version === 2 ? ["sessions", PLAY_HISTORY_META] : "sessions",
    "readwrite",
  );
}

/** Atomically fence original IndexedDB history mutations in the experimental
 * layout. This deliberately does not certify separate pagehide checkpoints. */
function markPlayHistoryRevision(tx: IDBTransaction) {
  if (tx.db.version !== 2) return;
  try {
    const token = Array.from(
      crypto.getRandomValues(new Uint8Array(16)),
      (byte) => byte.toString(16).padStart(2, "0"),
    ).join("");
    tx.objectStore(PLAY_HISTORY_META).put(
      { kind: PLAY_HISTORY_REVISION, token },
      PLAY_HISTORY_REVISION,
    );
  } catch {
    tx.abort();
  }
}

export async function readPlayHistoryRevision(): Promise<string | null> {
  const db = await openDb();
  try {
    if (db.version !== 2) return null;
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(PLAY_HISTORY_META, "readonly");
      const request = tx
        .objectStore(PLAY_HISTORY_META)
        .get(PLAY_HISTORY_REVISION);
      tx.oncomplete = () => {
        const value = request.result;
        resolve(
          value?.kind === PLAY_HISTORY_REVISION &&
            typeof value.token === "string" &&
            /^[0-9a-f]{32}$/.test(value.token)
            ? value.token
            : null,
        );
      };
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? Error("Play history revision read interrupted."));
    });
  } finally {
    db.close();
  }
}

export async function getPlaySession(id: string): Promise<PlaySession | null> {
  const db = await openDb();
  try {
    const value = await new Promise<unknown>((resolve, reject) => {
      const read = db.transaction("sessions").objectStore("sessions").get(id);
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    });
    return value ? readSavedPlay(value) : null;
  } finally {
    db.close();
  }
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
              .map(readSavedPlay)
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

/** Bounded snapshot for the isolated joined-index experiment. The count and
 * payload use the same readonly transaction. Above the admission limit, no
 * Play payload is cloned; the existing live library reader is unchanged. */
export async function readPlaySessionSnapshot(
  maxRecords: number,
): Promise<PlaySession[] | null> {
  if (!Number.isSafeInteger(maxRecords) || maxRecords < 1 || maxRecords > 1000)
    throw Error("Invalid play snapshot limit.");
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("sessions", "readonly");
      const store = tx.objectStore("sessions");
      let value: PlaySession[] | null = null;
      const count = store.count();
      count.onsuccess = () => {
        if (count.result > maxRecords) return;
        const read = store.getAll(undefined, maxRecords);
        read.onsuccess = () => {
          try {
            value = read.result
              .map(readSavedPlay)
              .sort((a, b) => b.updatedAt - a.updatedAt);
          } catch (err) {
            reject(err);
            tx.abort();
          }
        };
      };
      tx.oncomplete = () => resolve(value);
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? Error("Play snapshot interrupted."));
    });
  } finally {
    db.close();
  }
}

export async function renamePlaySession(id: string, title: string) {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = playWriteTransaction(db);
      const store = tx.objectStore("sessions");
      const read = store.get(id);
      read.onsuccess = () => {
        if (!read.result) {
          tx.abort();
          return;
        }
        store.put({ ...read.result, title: title.trim().slice(0, 120) });
        markPlayHistoryRevision(tx);
      };
      tx.oncomplete = () => {
        playChanged();
        resolve();
      };
      tx.onabort = tx.onerror = () =>
        reject(
          Error(
            "Could not rename this game. Reopen its details and try again.",
          ),
        );
    });
  } finally {
    db.close();
  }
}
let playChannel: BroadcastChannel | undefined;
try {
  if (
    typeof window !== "undefined" &&
    typeof BroadcastChannel !== "undefined"
  ) {
    playChannel = new BroadcastChannel("chesslens-play-v1");
    playChannel.onmessage = () =>
      window.dispatchEvent(new Event("chesslens-play-updated"));
  }
} catch {}
function playChanged() {
  window.dispatchEvent(new Event("chesslens-play-updated"));
  playChannel?.postMessage("changed");
}

export async function deletePlaySession(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = playWriteTransaction(db);
      tx.objectStore("sessions").delete(id);
      markPlayHistoryRevision(tx);
      tx.oncomplete = () => {
        try {
          localStorage.removeItem(clockCheckpointKey(id));
        } catch {}
        playChanged();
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
      const tx = playWriteTransaction(db),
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
        saved = {
          ...clean,
          title: previous?.title ?? clean.title,
          revision: clean.revision + 1,
        };
        store.put(saved);
        markPlayHistoryRevision(tx);
      };
      tx.oncomplete = () => {
        playChanged();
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
