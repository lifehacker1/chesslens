import { Worker } from "node:worker_threads";
import {
  readFileSync,
  writeFileSync,
  appendFileSync,
  mkdtempSync,
  rmSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
const [sampleArg, outputArg, limitArg = "96"] = process.argv.slice(2);
if (!sampleArg || !outputArg || limitArg !== "96")
  throw Error(
    "Usage: node benchmarks/calibrate-play-policy.mjs <frozen-human-sample.json> <new-or-partial-results.jsonl> [96]",
  );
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
// Reproduction/resumption is only valid for the unchanged measured policy,
// actual Stockfish binary and bundle. A changed policy requires new evidence.
const pin = JSON.parse(
  readFileSync(
    "benchmarks/data/human-rating-v1/engine-source-pin.json",
    "utf8",
  ),
);
const sha256 = (file) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");
if (
  sha256(bundle) !== pin.policyBundleSha256 ||
  Object.entries(pin.files).some(
    ([path, expected]) => sha256(path) !== expected,
  )
) {
  rmSync(temp, { recursive: true, force: true });
  throw Error("Measured production policy or engine changed");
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
const samplePath = resolve(sampleArg);
const raw = readFileSync(samplePath);
const hash = createHash("sha256").update(raw).digest("hex");
if (hash !== "03b5ed7a52ee56e4a6034f9f53881d255fca9b578b3eee533ea917ecdfa41f07")
  throw Error("Sample changed");
const sample = JSON.parse(raw);
const selected = sample.rows.filter((r) => r.split === "holdout");
if (selected.length !== 96) throw Error("Unexpected locked holdout sample");
const output = resolve(outputArg);
let alreadyDone = 0;
if (existsSync(output)) {
  const prior = readFileSync(output, "utf8").trim().split("\n").map(JSON.parse);
  if (
    prior[0].sample !== hash ||
    prior[0].count !== selected.length ||
    prior[0].stockfish !== pkg.version
  )
    throw Error("Resume metadata mismatch");
  const done = prior.filter((r) => r.results);
  for (const [n, r] of done.entries()) {
    const expect = selected[n];
    if (
      !expect ||
      r.sourceMonth !== expect.sourceMonth ||
      r.sourceOrdinal !== expect.sourceOrdinal ||
      r.band !== expect.band ||
      r.phase !== expect.phase ||
      r.turn !== expect.side ||
      r.ply !== expect.ply ||
      r.results.find((v) => v.id === "human")?.selected !== expect.played
    )
      throw Error("Resume row mismatch");
    const board = new Chess(expect.fen);
    const legal = new Set(board.moves({ verbose: true }).map((m) => m.lan));
    if (r.results.length !== 6 || r.results.some((v) => !legal.has(v.selected)))
      throw Error("Invalid resume legal choices");
  }
  alreadyDone = done.length;
} else {
  writeFileSync(
    output,
    JSON.stringify({
      sample: hash,
      stockfish: pkg.version,
      reference:
        "full-single, 200000 nodes per unconstrained and restricted query, fresh hash",
      preset:
        "lite-single, fresh hash per search, production depth + movetime, warm workers",
      count: selected.length,
      candidate:"frozen beginner-probe-v2 196a2dd02bfef200b740c915083be95f0fd11090ed953b497915c3bd55663c79",
    }) + "\n",
    { flag: "wx" },
  );
}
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
const lite = new Uci("lite-single"),
  full = new Uci("single");
try {
  const startLite = await lite.init(),
    startFull = await full.init();
  appendFileSync(
    output,
    JSON.stringify({ startup: { liteMs: startLite, fullMs: startFull } }) +
      "\n",
  );
  for (const [offset, row] of selected.slice(alreadyDone).entries()) {
    const i = offset + alreadyDone;
    const board = new Chess(row.fen),
      legal = new Set(board.moves({ verbose: true }).map((m) => m.lan)),
      turn = board.turn();
    const results = [];
    for (const preset of playStrengthPresets) {
      const session = {
        strengthId: preset.id,
        options: {
          ...defaultOptions,
          depth: preset.depth,
          movetime: preset.movetime,
          multiPV: 1,
          cpuMode: "single",
          useCache: false,
        },
      };
      const opts = opponentSearchOptions(session);
      const result = await lite.search(
        row.fen,
        opts.multiPV,
        "depth " + opts.depth + " movetime " + opts.movetime,
      );
      const selected = chooseOpponentMove(
        session,
        turn,
        result.evaluation,
        (m) => legal.has(m),
      );
      if (!legal.has(selected))
        throw Error("Illegal policy result " + selected);
      results.push({
        id: preset.id,
        selected,
        engineBest: result.evaluation.best,
        depth: result.evaluation.depth,
        ms: result.ms,
        matchExact: !!result.exact,
      });
    }
    const result=await lite.search(row.fen,16,"depth 4 movetime 250");
    const e=result.evaluation;
    const sign=turn==="w"?1:-1;
    const loss=v=>sign*(e.cp-v.cp);
    const candidates=(e.lines??[]).map((v,i)=>({...v,rank:i}))
      .filter(v=>v.best!==e.best&&legal.has(v.best)&&v.depth===e.depth&&v.mate==null&&Number.isFinite(loss(v))&&loss(v)>0&&loss(v)<=750)
      .sort((a,b)=>loss(b)-loss(a)||a.rank-b.rank||a.best.localeCompare(b.best));
    const choice=e.mate!=null||!legal.has(e.best)?e.best:candidates[0]?.best??e.best;
    if(!legal.has(choice))throw Error("Illegal candidate move");
    results.push({id:"beginner",selected:choice,engineBest:e.best,depth:e.depth,ms:result.ms,matchExact:!!result.exact});
    if (!legal.has(row.played)) throw Error("Illegal recorded human choice");
    results.push({
      id: "human",
      selected: row.played,
      engineBest: null,
      depth: null,
      ms: null,
      matchExact: null,
    });
    const ref = await full.search(row.fen, 1, "nodes 200000");
    const reference = ref.exact;
    const scores = new Map();
    if (reference) scores.set(reference.best, reference);
    for (const result of results) {
      if (!scores.has(result.selected)) {
        const restricted = await full.search(
          row.fen,
          1,
          "nodes 200000 searchmoves " + result.selected,
        );
        scores.set(result.selected, restricted.exact);
      }
      const evalMove = scores.get(result.selected);
      const sign = turn === "w" ? 1 : -1;
      result.referenceBest = reference?.best ?? null;
      result.referenceCp = reference?.cp ?? null;
      result.selectedCp = evalMove?.cp ?? null;
      result.referenceMate = reference?.mate ?? null;
      result.selectedMate = evalMove?.mate ?? null;
      result.regret =
        reference && evalMove && reference.mate == null && evalMove.mate == null
          ? sign * (reference.cp - evalMove.cp)
          : null;
    }
    appendFileSync(
      output,
      JSON.stringify({
        sourceMonth: row.sourceMonth,
        sourceOrdinal: row.sourceOrdinal,
        band: row.band,
        rating: row.rating,
        opponentRating: row.opponentRating,
        ply: row.ply,
        phase: row.phase,
        turn,
        results,
      }) + "\n",
    );
    console.log(
      i + 1,
      selected.length,
      row.phase,
      turn,
      results
        .map(
          (v) =>
            v.id +
            ":" +
            v.selected +
            "/" +
            v.regret +
            "/" +
            Math.round(v.ms) +
            "ms",
        )
        .join(" "),
    );
  }
} finally {
  await Promise.all([lite.close(), full.close()]);
}
