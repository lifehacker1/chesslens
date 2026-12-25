// Derive only factual results of the collected source games. Called after the
// source scores have been legally replayed and partition graph verified.
import { createHash } from "node:crypto";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const json = (v) => Buffer.from(JSON.stringify(v) + "\n");
const scope =
  "collected games only, not career record or ability/causal inference";
export function deriveProfileInsights(files, sourceVersion) {
  if (!/^[0-9a-f]{64}$/.test(sourceVersion))
    throw Error("Invalid source version");
  const index = JSON.parse(files["index.json"]),
    players = new Map();
  const empty = () => ({ wins: 0, draws: 0, losses: 0 });
  for (const p of index.players) {
    if (typeof p.id !== "string" || !/^\d+$/.test(p.id) || players.has(p.id))
      throw Error("Invalid profile roster");
    players.set(p.id, {
      playerId: p.id,
      gameCount: 0,
      white: empty(),
      black: empty(),
      unresolvedSide: 0,
      events: new Set(),
      dates: [],
      openings: { white: new Map(), black: new Map() },
      timeControls: new Map(),
    });
  }
  const shardCache = new Map(),
    associations = new Set();
  for (const g of index.games) {
    const shard = g.shard || g.event;
    if (
      !/^[a-z0-9-]+$/i.test(shard) ||
      !/^[a-z0-9-]+$/i.test(g.id) ||
      !["1-0", "0-1", "1/2-1/2"].includes(g.result)
    )
      throw Error("Invalid profile game metadata");
    if (!shardCache.has(shard))
      shardCache.set(shard, JSON.parse(files["events/" + shard + ".json"]));
    const pgn = shardCache.get(shard)[g.id];
    if (typeof pgn !== "string") throw Error("Missing canonical PGN");
    const tags = Object.fromEntries(
      [...pgn.matchAll(/^\[(\w+) "((?:[^"\\]|\\.)*)"\]$/gm)].map(
        ([, key, value]) => [key, value],
      ),
    );
    if (tags.Result !== g.result) throw Error("PGN result mismatch");
    for (const id of g.players) {
      const s = players.get(id);
      const key = g.id + ":" + id;
      if (!s || associations.has(key))
        throw Error("Invalid player association");
      associations.add(key);
      s.gameCount++;
      s.events.add(g.event);
      s.dates.push(g.date);
      const control =
        tags.TimeControl && tags.TimeControl !== "?" && tags.TimeControl !== "-"
          ? tags.TimeControl
          : "unknown";
      s.timeControls.set(control, (s.timeControls.get(control) || 0) + 1);
      const side =
        tags.WhiteFideId === id && tags.BlackFideId !== id
          ? "white"
          : tags.BlackFideId === id && tags.WhiteFideId !== id
            ? "black"
            : null;
      if (!side) {
        s.unresolvedSide++;
        continue;
      }
      const result =
        g.result === "1/2-1/2"
          ? "draws"
          : (g.result === "1-0" && side === "white") ||
              (g.result === "0-1" && side === "black")
            ? "wins"
            : "losses";
      s[side][result]++;
      const group = JSON.stringify([g.eco, g.opening]),
        counts = s.openings[side];
      counts.set(group, (counts.get(group) || 0) + 1);
    }
  }
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const result = [...players.values()].map((s) => {
    if (!s.gameCount) throw Error("Profile without collected games");
    const dates = s.dates.sort();
    const openings = Object.fromEntries(
      ["white", "black"].map((side) => [
        side,
        [...s.openings[side]]
          .map(([k, games]) => {
            const [eco, name] = JSON.parse(k);
            return { eco, name, games };
          })
          .sort(
            (a, b) =>
              b.games - a.games || cmp(a.eco, b.eco) || cmp(a.name, b.name),
          )
          .slice(0, 5),
      ]),
    );
    const timeControls = Object.fromEntries(
      [...s.timeControls].sort(([a], [b]) => cmp(a, b)),
    );
    if (
      Object.values(s.white).reduce((a, b) => a + b, 0) +
        Object.values(s.black).reduce((a, b) => a + b, 0) +
        s.unresolvedSide !==
      s.gameCount
    )
      throw Error("Invalid outcome counts");
    return {
      playerId: s.playerId,
      gameCount: s.gameCount,
      bySide: { white: s.white, black: s.black },
      unresolvedSide: s.unresolvedSide,
      eventCount: s.events.size,
      firstDate: dates[0],
      lastDate: dates.at(-1),
      openings,
      timeControls,
    };
  });
  const output = new Map();
  function add(path, v) {
    const b = json(v);
    output.set(path, b);
    return { path, bytes: b.length, sha256: sha(b) };
  }
  const refs = result.map((x) => ({
    playerId: x.playerId,
    gameCount: x.gameCount,
    ...add("profiles/" + x.playerId + ".json", {
      schemaVersion: 1,
      sourceVersion,
      scope,
      ...x,
    }),
  }));
  const metadata = {
    schemaVersion: 1,
    sourceVersion,
    profileCount: refs.length,
    associationCount: associations.size,
    unresolvedSideAssociations: result.reduce(
      (n, x) => n + x.unresolvedSide,
      0,
    ),
    profiles: refs,
  };
  const version = sha(json(metadata)),
    manifest = add("manifest.json", { ...metadata, version });
  const pointer = json({ schemaVersion: 1, sourceVersion, version, manifest });
  return { version, pointer, output, metadata };
}
