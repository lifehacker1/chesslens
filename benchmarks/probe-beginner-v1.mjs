import { Worker } from "node:worker_threads";
import {
  readFileSync,
  writeFileSync,
  appendFileSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
const temp = mkdtempSync(join(tmpdir(), "chesslens-policy-"));
const bundle = join(temp, "policy.mjs");
try {
  await build({
    stdin: {
      contents:
        'export { parseInfo,defaultOptions } from "./src/engine"; export { playStrengthPresets } from "./src/playStorage"; export { chooseOpponentMove,opponentSearchOptions } from "./src/playDifficulty";',
      resolveDir: process.cwd(),
      loader: "ts",
    },
    bundle: true,
    platform: "node",
    format: "esm",
    outfile: bundle,
  });
} catch (error) {
  rmSync(temp, { recursive: true, force: true });
  throw error;
}
const {
  parseInfo,
  chooseOpponentMove,
  opponentSearchOptions,
  defaultOptions,
  playStrengthPresets,
} = await import(pathToFileURL(bundle).href);
rmSync(temp, { recursive: true, force: true });
const require = createRequire(resolve("package.json"));
const { Chess } = require("chess.js");
const pkg = require("stockfish/package.json");

const [sampleArg, resultsArg, outputArg] = process.argv.slice(2);
if (!sampleArg || !resultsArg || !outputArg)
  throw Error(
    "Usage: node benchmarks/paired-play-policy-dev.mjs <frozen-sample.json> <actual-baseline-results.jsonl> <new-output.jsonl>",
  );
const sampleRaw = readFileSync(sampleArg),
  sha = createHash("sha256").update(sampleRaw).digest("hex");
if (sha !== "8119af51a47fc831c6405755e3f9061fc4bef6ddc675b626e742ca16d9353aeb")
  throw Error("Sample changed");
const sample = JSON.parse(sampleRaw);
const scored = readFileSync(resultsArg, "utf8")
  .trim()
  .split("\n")
  .map(JSON.parse)
  .filter((x) => x.results);
if (scored.length !== 36) throw Error("Calibration sample mismatch");
const calibrationSha = createHash("sha256")
  .update(readFileSync(resultsArg))
  .digest("hex");
if (
  calibrationSha !==
  "1a48212ad1ea7480fa9b60fae65e89e67df725b7a3f54099c351fb31b766dd23"
)
  throw Error("Calibration results changed");
const byKey = new Map(scored.map((r) => [r.gameId + ":" + r.ply, r]));
const starts = ["opening", "middlegame", "endgame"].flatMap((phase) =>
  ["w", "b"].map((turn) => {
    const options = sample.rows
      .filter(
        (r) =>
          r.split === "calibration" &&
          r.phase === phase &&
          r.turn === turn &&
          byKey.has(r.gameId + ":" + r.ply),
      )
      .map((r) => {
        const ref = byKey.get(r.gameId + ":" + r.ply).results[0];
        return {
          ...r,
          referenceCp: ref.referenceCp,
          referenceMate: ref.referenceMate,
        };
      })
      .filter((r) => r.referenceCp !== null && r.referenceMate === null)
      .sort(
        (a, b) =>
          Math.abs(a.referenceCp) - Math.abs(b.referenceCp) ||
          a.gameId.localeCompare(b.gameId),
      );
    return options[0];
  }),
);
if (starts.some((r) => !r || Math.abs(r.referenceCp) > 150))
  throw Error("No balanced development position");
const output = resolve(outputArg);
writeFileSync(
  output,
  JSON.stringify({
    scope:
      "pre-registered beginner-probe-v1 against current Casual, exploratory dev only; not rating estimate",
    candidate:
      "depth2/250ms MultiPV12; deterministic 25% best,45% <=200cp loss,30% 200–650cp, legal and nonmate ranks",
    sample: sha,
    stockfish: pkg.version,
    clock: "3+2 simulated elapsed search time",
    plyLimit: 100,
    starts,
  }) + "\n",
  { flag: "wx" },
);
class Uci {
  constructor(build) {
    this.worker = new Worker(resolve("benchmarks/engine-worker.mjs"), {
      workerData: { build },
      execArgv: [],
    });
    this.failure = null;
    this.pending = null;
    this.worker.on("error", (e) => {
      this.failure = e;
      this.pending?.reject(e);
    });
    this.worker.on("exit", (code) => {
      this.failure = Error("worker exited " + code);
      this.pending?.reject(this.failure);
    });
    this.worker.on("message", (line) => this.pending?.line(line));
  }
  command(s) {
    if (this.failure) throw this.failure;
    this.worker.postMessage(s);
  }
  async wait(command, done, onLine = () => {}) {
    if (this.failure) throw this.failure;
    let timer;
    try {
      return await new Promise((resolve, reject) => {
        this.pending = {
          reject,
          line: (line) => {
            try {
              onLine(line);
              const result = done(line);
              if (result !== undefined) resolve(result);
            } catch (e) {
              reject(e);
            }
          },
        };
        timer = setTimeout(() => reject(Error("Timed out: " + command)), 60000);
        this.command(command);
      });
    } finally {
      clearTimeout(timer);
      this.pending = null;
    }
  }
  ready() {
    return this.wait("isready", (line) =>
      line === "readyok" ? true : undefined,
    );
  }
  async init() {
    const start = performance.now();
    const supported = new Set();
    await this.wait(
      "uci",
      (line) => (line === "uciok" ? true : undefined),
      (line) => {
        const opt = line.match(/^option name (.+?) type /);
        if (opt) supported.add(opt[1]);
      },
    );
    if (supported.has("Hash")) this.command("setoption name Hash value 16");
    if (supported.has("Threads"))
      this.command("setoption name Threads value 1");
    if (supported.has("UCI_AnalyseMode"))
      this.command("setoption name UCI_AnalyseMode value true");
    await this.ready();
    return performance.now() - start;
  }
  async search(fen, multiPV, go) {
    this.command("ucinewgame");
    this.command("setoption name MultiPV value " + multiPV);
    await this.ready();
    this.command("position fen " + fen);
    const lines = new Map(),
      frames = new Map(),
      start = performance.now();
    const best = await this.wait(
      "go " + go,
      (line) =>
        line.startsWith("bestmove ") ? line.split(/\s+/)[1] : undefined,
      (line) => {
        const e = parseInfo(line, fen);
        if (e) {
          lines.set(e.rank, e);
          if (!frames.has(e.depth)) frames.set(e.depth, new Map());
          frames.get(e.depth).set(e.rank, e);
        }
      },
    );
    const ms = performance.now() - start,
      primary = lines.get(1);
    if (!primary) throw Error("No exact primary");
    const ordered = [...lines.entries()]
      .sort((a, b) => a[0] - b[0])
      .filter(([, e]) => e.depth === primary.depth)
      .map(([, e]) => e);
    const matching = [...frames.values()]
      .reverse()
      .find((f) => f.get(1)?.best === best)
      ?.get(1);
    return {
      evaluation: { ...primary, best, lines: ordered },
      exact: matching ?? null,
      ms,
    };
  }
  close() {
    return this.worker.terminate();
  }
}

const workers = { w: new Uci("lite-single"), b: new Uci("lite-single") };
const init = await Promise.all(Object.values(workers).map((w) => w.init()));
appendFileSync(output, JSON.stringify({ startupMs: init }) + "\n");
const presets = Object.fromEntries(playStrengthPresets.map((p) => [p.id, p]));
function session(id) {
  const p = id === "beginner" ? { depth: 2, movetime: 250 } : presets[id];
  return {
    strengthId: id,
    options: {
      ...defaultOptions,
      depth: p.depth,
      movetime: p.movetime,
      multiPV: 1,
      cpuMode: "single",
      useCache: false,
    },
  };
}
try {
  for (const [index, start] of starts.entries())
    for (const casualColor of ["w", "b"]) {
      const board = new Chess(start.fen),
        clocks = { w: 180000, b: 180000 },
        moves = [];
      let termination = "ply_cap",
        winner = null;
      for (let ply = 0; ply < 100; ply++) {
        if (board.isGameOver()) break;
        const turn = board.turn(),
          id = turn === casualColor ? "beginner" : "casual",
          config = session(id);
        const opts =
            id === "beginner"
              ? { ...config.options, multiPV: 12 }
              : opponentSearchOptions(config),
          legal = new Set(board.moves({ verbose: true }).map((m) => m.lan));
        const result = await workers[turn].search(
          board.fen(),
          opts.multiPV,
          "depth " + opts.depth + " movetime " + opts.movetime,
        );
        let move;
        if (id !== "beginner")
          move = chooseOpponentMove(config, turn, result.evaluation, (m) =>
            legal.has(m),
          );
        else {
          const e = result.evaluation;
          const sign = turn === "w" ? 1 : -1;
          const hash = createHash("sha256")
            .update(
              ["beginner-probe-v1", index, casualColor, ply, board.fen()].join(
                "|",
              ),
            )
            .digest();
          const roll = hash.readUInt32BE(0) / 2 ** 32;
          const candidates = (e.lines ?? []).filter(
            (v) =>
              v.best !== e.best &&
              legal.has(v.best) &&
              v.depth === e.depth &&
              v.mate == null &&
              Number.isFinite(v.cp) &&
              sign * (e.cp - v.cp) > 0 &&
              sign * (e.cp - v.cp) <= 650,
          );
          const moderate = candidates.filter(
              (v) => sign * (e.cp - v.cp) <= 200,
            ),
            large = candidates.filter((v) => sign * (e.cp - v.cp) > 200);
          const pool =
            roll < 0.25 || e.mate != null
              ? []
              : roll < 0.7
                ? moderate.length
                  ? moderate
                  : large
                : large.length
                  ? large
                  : moderate;
          move = pool.length
            ? pool[hash.readUInt32BE(4) % pool.length].best
            : e.best;
        }
        if (!legal.has(move)) throw Error("Illegal policy move");
        clocks[turn] -= result.ms;
        if (clocks[turn] <= 0) {
          termination = "flag";
          winner = turn === "w" ? "b" : "w";
          break;
        }
        clocks[turn] += 2000;
        board.move({
          from: move.slice(0, 2),
          to: move.slice(2, 4),
          promotion: move[4],
        });
        moves.push({
          turn,
          policy: id,
          move,
          ms: Math.round(result.ms),
          depth: result.evaluation.depth,
          engineBest: result.evaluation.best,
        });
      }
      if (board.isCheckmate()) {
        termination = "checkmate";
        winner = board.turn() === "w" ? "b" : "w";
      } else if (board.isDraw()) {
        termination = board.isStalemate()
          ? "stalemate"
          : board.isThreefoldRepetition()
            ? "repetition"
            : board.isInsufficientMaterial()
              ? "insufficient"
              : "draw";
      }
      const r = {
        index,
        startId: start.gameId,
        phase: start.phase,
        casualColor,
        termination,
        winner,
        policyWinner:
          winner === null
            ? null
            : winner === casualColor
              ? "beginner"
              : "casual",
        clocks,
        finalFen: board.fen(),
        moves,
      };
      appendFileSync(output, JSON.stringify(r) + "\n");
      console.log(
        index,
        start.phase,
        casualColor,
        termination,
        r.policyWinner,
        moves.length,
      );
    }
} finally {
  await Promise.all(Object.values(workers).map((w) => w.close()));
}
