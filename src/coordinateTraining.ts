export const files = "abcdefgh",
  ranks = "12345678";
export const squares = Array.from(
  { length: 64 },
  (_, i) => files[i % 8] + (8 - Math.floor(i / 8)),
);
export function board(black: boolean) {
  return black ? [...squares].reverse() : squares;
}
export function nextSquare(previous?: string, random = Math.random) {
  const pool = squares.filter((s) => s !== previous);
  return pool[Math.floor(random() * pool.length)];
}
export const modes = ["Find", "Name"] as const,
  sides = ["White", "Black", "Mixed"] as const,
  labels = ["All", "Edges", "Hidden"] as const,
  durations = ["30s", "60s", "Unlimited"] as const;
export interface Config {
  mode: (typeof modes)[number];
  side: (typeof sides)[number];
  labels: (typeof labels)[number];
  duration: (typeof durations)[number];
}
export const defaults: Config = {
  mode: "Find",
  side: "White",
  labels: "Edges",
  duration: "30s",
};
export type Counts = Record<
  string,
  [hits: number, attempts: number, ms: number]
>;
export type Round = {
  id: string;
  startedAt: number;
  config: Config;
  black: boolean;
  elapsed: number;
  interrupted: boolean;
  target: string;
  counts: Counts;
  streak: number;
  longest: number;
};
export function start(config: Config, lastBlack: boolean): Round {
  return {
    config,
    black: config.side === "Mixed" ? !lastBlack : config.side === "Black",
    id: crypto.randomUUID(),
    startedAt: Date.now(),
    elapsed: 0,
    interrupted: false,
    target: nextSquare(),
    counts: {},
    streak: 0,
    longest: 0,
  };
}
export function limit(c: Config) {
  return c.duration === "Unlimited" ? Infinity : parseInt(c.duration) * 1000;
}
export function record(
  round: Round,
  guess: string,
  elapsed: number,
  response: number,
): Round {
  const { target, counts } = round;
  const [hits, n, ms] = counts[target] ?? [0, 0, 0];
  const correct = target === guess;
  const streak = correct ? round.streak + 1 : 0;
  return {
    ...round,
    elapsed,
    streak,
    longest: Math.max(streak, round.longest),
    target: nextSquare(target),
    counts: {
      ...counts,
      [target]: [hits + Number(correct), n + 1, ms + response],
    },
  };
}
export function totals(counts: Counts) {
  let hits = 0,
    n = 0,
    ms = 0;
  for (const [h, a, t] of Object.values(counts)) {
    hits += h;
    n += a;
    ms += t;
  }
  return {
    hits,
    n,
    accuracy: n ? Math.round((100 * hits) / n) : 0,
    average: n ? (ms / n / 1000).toFixed(2) : "—",
  };
}
export function heatmap(rounds: Round[], black: boolean, mode: Config["mode"]) {
  const counts: Counts = {};
  for (const r of rounds) {
    if (r.black !== black || r.config.mode !== mode) continue;
    for (const [s, [h, n, t]] of Object.entries(r.counts)) {
      const c = (counts[s] ??= [0, 0, 0]);
      c[0] += h;
      c[1] += n;
      c[2] += t;
    }
  }
  return counts;
}
export type Progress = {
  version: 1;
  history: Round[];
  best: Record<string, number>;
};
export const empty = (): Progress => ({ version: 1, history: [], best: {} });
export const bestKey = (c: Config) =>
  [c.mode, c.side, c.mode === "Name" ? "Hidden" : c.labels, c.duration].join(
    "/",
  );
export function merge(a: Progress, b: Progress): Progress {
  const best = { ...a.best };
  for (const [key, n] of Object.entries(b.best))
    best[key] = Math.max(best[key] ?? 0, n);
  const rounds = new Map([...b.history, ...a.history].map((r) => [r.id, r]));
  return {
    version: 1,
    best,
    history: [...rounds.values()]
      .sort((a, b) => b.startedAt - a.startedAt)
      .slice(0, 50),
  };
}
export function finish(p: Progress, r: Round) {
  const best: Record<string, number> = {};
  if (!r.interrupted && r.elapsed >= limit(r.config))
    best[bestKey(r.config)] = totals(r.counts).hits;
  return merge(p, { version: 1, history: [r], best });
}
const integer = (n: number) => Number.isSafeInteger(n) && n >= 0;
export function validConfig(c: Config) {
  return (
    !!c &&
    Object.keys(c).length === 4 &&
    modes.includes(c.mode) &&
    sides.includes(c.side) &&
    labels.includes(c.labels) &&
    durations.includes(c.duration)
  );
}
const object = (v: unknown) =>
  !!v && typeof v === "object" && !Array.isArray(v);
export function validRound(r: Round) {
  return (
    !!r &&
    Object.keys(r).length === 10 &&
    integer(r.startedAt) &&
    typeof r.id === "string" &&
    /^[a-f0-9-]{36}$/.test(r.id) &&
    validConfig(r.config) &&
    typeof r.black === "boolean" &&
    (r.config.side === "Mixed" || r.black === (r.config.side === "Black")) &&
    typeof r.interrupted === "boolean" &&
    integer(r.elapsed) &&
    r.elapsed <= limit(r.config) &&
    squares.includes(r.target) &&
    integer(r.streak) &&
    integer(r.longest) &&
    r.streak <= r.longest &&
    object(r.counts) &&
    Object.entries(r.counts).every(
      ([s, v]) =>
        squares.includes(s) &&
        Array.isArray(v) &&
        v.length === 3 &&
        v.every(integer) &&
        v[0] <= v[1] &&
        v[1] > 0,
    )
  );
}
export function validateCoordinates(raw: unknown): Progress {
  const p = raw as Progress;
  if (
    !p ||
    Object.keys(p).length !== 3 ||
    p.version !== 1 ||
    !Array.isArray(p.history) ||
    p.history.length > 50 ||
    !p.history.every(validRound) ||
    new Set(p.history.map((r) => r.id)).size !== p.history.length ||
    !object(p.best) ||
    !Object.entries(p.best).every(
      ([key, value]) =>
        /^(Find|Name)\/(White|Black|Mixed)\/(All|Edges|Hidden)\/(30s|60s)$/.test(
          key,
        ) && integer(value),
    ) ||
    JSON.stringify(p).length > 250000
  )
    throw Error("Invalid coordinate training progress");
  return p;
}
export const progressKey = "chesslens-coordinates-v1",
  draftKey = progressKey + "-draft",
  configKey = progressKey + "-settings";
export function readProgress(): Progress {
  const text = localStorage.getItem(progressKey);
  return text === null ? empty() : validateCoordinates(JSON.parse(text));
}
export function summary() {
  try {
    if (localStorage.getItem(draftKey)) return "Resume training";
    const last = readProgress().history[0];
    if (last)
      return (
        last.config.mode + " · " + totals(last.counts).accuracy + "% last round"
      );
  } catch {
    /* Trainer will show a storage warning. */
  }
  return "Find or name a square";
}
