import { runJob, hasJob, inheritJob, jobCheckpoint, jobProgress } from "./jobs";
import { cpuBudget, type CpuMode } from "./cpuBudget";
import { downloadEngine } from "./engineDownloads";
import type { Evaluation, EngineLine } from "./game";
export interface EngineConfig {
  id: string;
  name: string;
  url: string;
}
export interface AnalysisOptions {
  depth: number;
  movetime: number;
  hash: number;
  multiPV: number;
  engine: EngineConfig;
  useCache?: boolean;
  cpuMode?: CpuMode;
}
export const builtinEngine: EngineConfig = {
  id: "stockfish-19-lite",
  name: "Stockfish 19 · Lite",
  url: "./engine/stockfish-19-lite-single.js",
};
export const bundledEngines: EngineConfig[] = [
  builtinEngine,
  {
    id: "stockfish-19-full",
    name: "Stockfish 19 · Full",
    url: "./engine/stockfish-19-single.js",
  },
  {
    id: "lozza-12.1-nnue",
    name: "Lozza 12.1 · Neural",
    url: "./engine/lozza/lozzaNNUE.js",
  },
  {
    id: "lozza-12.1-hce",
    name: "Lozza 12.1 · Classical",
    url: "./engine/lozza/lozzaHCE.js",
  },
];
export const eloRange = { min: 1320, max: 3190 };
export function supportsTargetElo(engine: EngineConfig) {
  return bundledEngines.some(
    (e) =>
      e.id.startsWith("stockfish-19-") &&
      e.id === engine.id &&
      e.url === engine.url,
  );
}
export function validTargetElo(elo: number, engine: EngineConfig) {
  return (
    supportsTargetElo(engine) &&
    Number.isInteger(elo) &&
    elo >= eloRange.min &&
    elo <= eloRange.max
  );
}
export const readCustomEngines = () => {
  try {
    const saved = JSON.parse(localStorage.getItem("chesslens-engines") || "[]");
    return Array.isArray(saved)
      ? saved
          .filter(
            (item): item is EngineConfig =>
              item &&
              typeof item.id === "string" &&
              typeof item.name === "string" &&
              typeof item.url === "string",
          )
          .slice(0, 10)
      : [];
  } catch {
    return [];
  }
};
export const defaultOptions: AnalysisOptions = {
  depth: 12,
  movetime: 2000,
  hash: 16,
  multiPV: 3,
  engine: builtinEngine,
};
export const presets = {
  battery: { depth: 6, movetime: 250 },
  quick: { depth: 8, movetime: 500 },
  balanced: { depth: 12, movetime: 2000 },
  deep: { depth: 18, movetime: 5000 },
  thorough: { depth: 22, movetime: 15000 },
};
const cache = new Map<string, Evaluation>();
export function clearAnalysisCache() {
  cache.clear();
}
export function engineUrl(path: string, base: string) {
  const url = new URL(path, base);
  if (
    url.origin !== new URL(base).origin ||
    !/\.js$/i.test(url.pathname) ||
    url.search ||
    url.hash
  )
    throw new Error(
      "Use a same-site JavaScript worker path, for example ./engine/my-engine.js.",
    );
  return url;
}
export function parseInfo(
  line: string,
  fen: string,
): (EngineLine & { rank: number }) | null {
  if (!line.startsWith("info ") || /\b(upperbound|lowerbound)\b/.test(line))
    return null;
  const score = line.match(/\bscore (cp|mate) (-?\d+)/),
    depth = line.match(/\bdepth (\d+)/);
  if (!score || !depth) return null;
  const n = Number(score[2]),
    sign = fen.split(" ")[1] === "w" ? 1 : -1;
  const pv =
    line
      .match(/\bpv\s+(.+)$/)?.[1]
      .trim()
      .split(/\s+/)
      .filter((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)) || [];
  return {
    rank: Number(line.match(/\bmultipv (\d+)/)?.[1] || 1),
    depth: Number(depth[1]),
    cp: sign * (score[1] === "mate" ? (n > 0 ? 10000 : -10000) : n),
    mate: score[1] === "mate" ? sign * n : undefined,
    pv,
    best: pv[0] || "",
  };
}
function positionKey(options: AnalysisOptions, fen: string) {
  const { cpuMode, ...search } = options;
  return JSON.stringify([search, fen]);
}
async function analyseUnlocked(
  fens: string[],
  onResult: (index: number, e: Evaluation) => void,
  signal: AbortSignal,
  options: AnalysisOptions = defaultOptions,
  completed: Record<number, Evaluation> = {},
  onDownload?: (message: string) => void,
  targetElo?: number,
) {
  if (signal.aborted) throw new Error("Analysis stopped.");
  if (
    targetElo !== undefined &&
    (!validTargetElo(targetElo, options.engine) ||
      options.useCache !== false ||
      options.multiPV !== 1)
  )
    throw Error("Invalid opponent Elo search.");
  const pending: number[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (signal.aborted) throw new Error("Analysis stopped.");
    const cached =
      options.useCache === false
        ? undefined
        : cache.get(positionKey(options, fens[i]));
    if (completed[i]) onResult(i, completed[i]);
    else if (cached) onResult(i, { ...cached, cached: true });
    else pending.push(i);
  }
  if (signal.aborted) throw new Error("Analysis stopped.");
  if (!pending.length) return;
  if (options.engine.id === "stockfish-19-full") {
    await downloadEngine(options.engine, signal, onDownload);
    onDownload?.("");
  }
  if (signal.aborted) throw new Error("Analysis stopped.");
  const pool = new AbortController();
  const abort = () => pool.abort();
  signal.addEventListener("abort", abort, { once: true });
  let cursor = 0;
  const next = () => pending[cursor++] ?? fens.length;
  inheritJob(signal, pool.signal);
  const jobs = Array.from(
    { length: cpuBudget(options, pending.length).workers },
    () =>
      analyseWorker(
        fens,
        (i, e) => {
          if (!pool.signal.aborted) onResult(i, e);
        },
        pool.signal,
        options,
        next,
        targetElo,
      ),
  );
  try {
    await Promise.all(jobs);
    if (signal.aborted) throw new Error("Analysis stopped.");
  } catch (error) {
    pool.abort();
    await Promise.allSettled(jobs);
    throw error;
  } finally {
    signal.removeEventListener("abort", abort);
    pool.abort();
  }
}
async function analyseWorker(
  fens: string[],
  onResult: (index: number, e: Evaluation) => void,
  signal: AbortSignal,
  options: AnalysisOptions,
  takeNext: () => number,
  targetElo?: number,
) {
  if (signal.aborted) throw new Error("Analysis stopped.");
  const worker = new Worker(engineUrl(options.engine.url, document.baseURI));
  let rejectPending: ((reason: Error) => void) | undefined;
  const abort = () => {
    worker.terminate();
    rejectPending?.(new Error("Analysis stopped."));
  };
  signal.addEventListener("abort", abort, { once: true });
  try {
    const supported = new Set<string>();
    const wait = (
      command: string,
      done: (line: string) => boolean,
      onLine?: (line: string) => void,
    ) =>
      new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(
          () => {
            cleanup();
            reject(
              new Error("Engine timed out. Retry or choose a lighter preset."),
            );
          },
          Math.max(45000, options.movetime + 10000),
        );
        const cleanup = () => {
          clearTimeout(timeout);
          worker.onmessage = null;
          worker.onerror = null;
          rejectPending = undefined;
        };
        rejectPending = (reason) => {
          cleanup();
          reject(reason);
        };
        worker.onmessage = (event) => {
          for (const raw of String(event.data).split("\n")) {
            const line = raw.trim();
            onLine?.(line);
            if (done(line)) {
              cleanup();
              resolve();
              break;
            }
          }
        };
        worker.onerror = () => {
          cleanup();
          reject(
            new Error(
              "Could not load the engine. Check its worker path, WASM files and browser compatibility.",
            ),
          );
        };
        if (signal.aborted) {
          cleanup();
          reject(new Error("Analysis stopped."));
          return;
        }
        worker.postMessage(command);
      });
    await wait(
      "uci",
      (line) => line === "uciok",
      (line) => {
        const name = line.match(/^option name (.+?) type /)?.[1];
        if (name) supported.add(name);
      },
    );
    if (supported.has("Hash"))
      worker.postMessage(`setoption name Hash value ${options.hash}`);
    if (supported.has("MultiPV"))
      worker.postMessage(`setoption name MultiPV value ${options.multiPV}`);
    if (targetElo !== undefined) {
      if (!supported.has("UCI_LimitStrength") || !supported.has("UCI_Elo"))
        throw Error(
          "This engine cannot set an Elo target. Choose a preset instead.",
        );
      worker.postMessage("setoption name UCI_LimitStrength value true");
      worker.postMessage(`setoption name UCI_Elo value ${targetElo}`);
    } else if (supported.has("UCI_AnalyseMode"))
      worker.postMessage("setoption name UCI_AnalyseMode value true");
    await wait("isready", (line) => line === "readyok");
    for (let i = takeNext(); i < fens.length; i = takeNext()) {
      await jobCheckpoint(signal);
      jobProgress(
        signal,
        `Position ${i + 1}/${fens.length} � ${options.engine.name}`,
      );
      if (signal.aborted) throw new Error("Analysis stopped.");
      const key = positionKey(options, fens[i]);
      worker.postMessage(`position fen ${fens[i]}`);
      const lines = new Map<number, EngineLine>();
      let best = "";
      await wait(
        `go depth ${options.depth} movetime ${options.movetime}`,
        (line) => line.startsWith("bestmove"),
        (line) => {
          const info = parseInfo(line, fens[i]);
          if (info) lines.set(info.rank, info);
          if (line.startsWith("bestmove")) best = line.split(/\s+/)[1] || "";
        },
      );
      const primary = lines.get(1);
      if (!primary)
        throw new Error(
          "The engine returned no evaluation. Try another compatible UCI worker.",
        );
      const alternatives = [...lines.entries()]
        .sort((a, b) => a[0] - b[0])
        .filter(([, line]) => line.depth === primary.depth)
        .map(([, line]) => line);
      const result: Evaluation = {
        ...primary,
        best,
        pv: primary.pv?.length
          ? primary.pv
          : best && best !== "(none)" && best !== "0000"
            ? [best]
            : [],
        lines: alternatives,
        engine: options.engine.name,
        cached: false,
      };
      if (options.useCache !== false) cache.set(key, result);
      if (cache.size > 400) cache.delete(cache.keys().next().value!);
      onResult(i, result);
    }
  } finally {
    signal.removeEventListener("abort", abort);
    worker.terminate();
  }
}

export async function analyse(
  ...args: Parameters<typeof analyseUnlocked>
): ReturnType<typeof analyseUnlocked> {
  const [fens, onResult, signal, options, ...rest] = args;
  if (hasJob(signal)) return analyseUnlocked(...args);
  try {
    return await runJob(
      signal,
      (managed) => analyseUnlocked(fens, onResult, managed, options, ...rest),
      "Engine analysis",
      true,
    );
  } catch (error) {
    if (
      signal.aborted ||
      (error instanceof DOMException && error.name === "AbortError")
    )
      throw new Error("Analysis stopped.");
    throw error;
  }
}
