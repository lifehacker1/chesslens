import { createRequire } from "node:module";
import { Worker } from "node:worker_threads";

const require = createRequire(import.meta.url);
const common = {
  version: require("stockfish/package.json").version,
  threads: 1,
  hash: 16,
  multiPV: 3,
  resetHashPerPosition: true,
};
export const ENGINE_CONFIGS = Object.freeze({
  lite: Object.freeze({ ...common, build: "lite-single", depth: 12 }),
  full: Object.freeze({ ...common, build: "single", nodes: 200000 }),
});

const uciMove = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

// UCI scores refer to the side to move. ChessLens scores refer to White.
function readCandidate(line, sign) {
  if (!line.startsWith("info ") || /\b(upperbound|lowerbound)\b/.test(line))
    return;
  const score = line.match(/\bscore (cp|mate) (-?\d+)/);
  const depth = line.match(/\bdepth (\d+)/);
  const pv = line
    .match(/\bpv\s+(.+)$/)?.[1]
    .trim()
    .split(/\s+/);
  if (
    !score ||
    !depth ||
    !pv?.length ||
    !pv.every((move) => uciMove.test(move))
  )
    return;
  const value = Number(score[2]);
  return {
    rank: Number(line.match(/\bmultipv (\d+)/)?.[1] || 1),
    depth: Number(depth[1]),
    nodes: Number(line.match(/\bnodes (\d+)/)?.[1] || 0),
    cp: sign * (score[1] === "mate" ? (value > 0 ? 10000 : -10000) : value),
    ...(score[1] === "mate" ? { mate: sign * value } : {}),
    best: pv[0],
    pv,
  };
}

function terminalScore(board, engine) {
  // A threefold repetition or 50-move claim is optional in a recorded game.
  // The position command preserves history so the engine can consider the claim.
  const base = { engine, depth: 0, nodes: 0, best: "", pv: [], lines: [] };
  if (board.isCheckmate()) {
    return {
      ...base,
      terminal: "checkmate",
      mate: 0,
      cp: board.turn() === "w" ? -10000 : 10000,
    };
  }
  if (board.isStalemate()) return { ...base, terminal: "stalemate", cp: 0 };
  if (board.isInsufficientMaterial())
    return { ...base, terminal: "insufficient-material", cp: 0 };
}

export async function createEngine(profile) {
  const config = ENGINE_CONFIGS[profile];
  if (!config?.build) throw new Error(`Unknown Stockfish profile: ${profile}`);
  const engine = `stockfish-${config.version}-${config.build}`;
  const worker = new Worker(new URL("./engine-worker.mjs", import.meta.url), {
    workerData: { build: config.build },
    execArgv: [],
  });
  let pending;
  let failure;
  let busy = false;
  let closing;
  function rejectWorker(error) {
    failure ??= error;
    pending?.reject(failure);
  }
  worker.on("error", rejectWorker);
  worker.on("exit", (code) =>
    rejectWorker(new Error(`${engine} exited (${code})`)),
  );
  worker.on("message", (line) => pending?.onLine(line));

  async function exchange(command, complete) {
    if (failure) throw failure;
    const timeout = setTimeout(() => {
      rejectWorker(new Error(`${engine} timed out on ${command}`));
      void close();
    }, 60000);
    try {
      return await new Promise((resolve, reject) => {
        pending = {
          reject,
          onLine(line) {
            try {
              const result = complete(line);
              if (result !== undefined) resolve(result);
            } catch (error) {
              reject(error);
            }
          },
        };
        worker.postMessage(command);
      });
    } finally {
      clearTimeout(timeout);
      pending = undefined;
    }
  }
  function close() {
    rejectWorker(new Error(`${engine} closed`));
    return (closing ??= worker.terminate());
  }
  const ready = () =>
    exchange("isready", (line) => (line === "readyok" ? true : undefined));
  try {
    await exchange("uci", (line) => (line === "uciok" ? true : undefined));
    worker.postMessage(`setoption name Hash value ${config.hash}`);
    worker.postMessage(`setoption name MultiPV value ${config.multiPV}`);
    await ready();
  } catch (error) {
    await close();
    throw error;
  }

  async function evaluate({ initialFen, moves, board }) {
    if (failure) throw failure;
    if (busy)
      throw new Error("A benchmark engine accepts one position at a time");
    if (initialFen && /[\r\n]/.test(initialFen))
      throw new Error("Invalid starting FEN");
    if (!moves.every((move) => uciMove.test(move)))
      throw new Error("Invalid UCI move history");
    const terminal = terminalScore(board, engine);
    if (terminal) return terminal;
    busy = true;
    try {
      worker.postMessage("ucinewgame");
      await ready();
      const start = initialFen ? `fen ${initialFen}` : "startpos";
      worker.postMessage(
        `position ${start}${moves.length ? " moves " + moves.join(" ") : ""}`,
      );
      const sign = board.turn() === "w" ? 1 : -1;
      const frames = new Map();
      let nodes = 0;
      const limit = config.depth
        ? `depth ${config.depth}`
        : `nodes ${config.nodes}`;
      const best = await exchange(`go ${limit}`, (line) => {
        if (line.startsWith("bestmove ")) return line.split(/\s+/)[1];
        const candidate = readCandidate(line, sign);
        if (!candidate) return;
        nodes = Math.max(nodes, candidate.nodes);
        if (!frames.has(candidate.depth))
          frames.set(candidate.depth, new Map());
        frames.get(candidate.depth).set(candidate.rank, candidate);
      });
      // A node cap can interrupt an iteration. Never attach an old score to
      // a newly reported best move, or mix runners-up from a different depth.
      const newestFirst = [...frames.values()].reverse();
      const matching = newestFirst.find((ranks) => ranks.get(1)?.best === best);
      // A capped search can pick a move from an unfinished iteration whose
      // score is still a bound. Use the latest exact principal line instead.
      const frame = matching ?? (config.nodes
        ? newestFirst.find((ranks) => ranks.has(1))
        : undefined);
      if (!frame)
        throw new Error(
          `${engine} returned ${best} without an exact principal score`,
        );
      const lines = [...frame.values()].sort((a, b) => a.rank - b.rank);
      return { ...lines[0], engine, nodes, lines, ...(!matching && { unscoredBest: best }) };
    } finally {
      busy = false;
    }
  }
  return { evaluate, close };
}
