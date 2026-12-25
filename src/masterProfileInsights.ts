// Optional, version-scoped public companion. No scores, user records, or
// private storage are involved. Only requested profiles are fetched.
import {
  packBase,
  packCache,
  readBytes,
  save,
  verifyBytes,
} from "./masterPack";
import type { PartitionRef } from "./masterPartitionReader";

export const PROFILE_INSIGHTS_SOURCE =
  "8cf3d098d3a9c89d0b4af448de46af428afc030d4db829d03dc8607cce9acb82";
export const PROFILE_INSIGHTS_V4_SOURCE =
  "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12";
export const PROFILE_INSIGHTS_V5_SOURCE =
  "6c3e4a36b1eda7ebababeb1afb3c23a921e3992bfdae1830ecf1c9386b477514";
export const PROFILE_INSIGHTS_LATEST_SOURCE =
  "ef4be555d40725b1a64dbb9ed4a2dc3bbd2a5c92cbe287ae92704d96d25e58b0";
export function supportsProfileInsights(sourceVersion: string): boolean {
  return (
    sourceVersion === PROFILE_INSIGHTS_SOURCE ||
    sourceVersion === PROFILE_INSIGHTS_V4_SOURCE ||
    sourceVersion === PROFILE_INSIGHTS_V5_SOURCE ||
    sourceVersion === PROFILE_INSIGHTS_LATEST_SOURCE
  );
}
const SCOPE =
  "collected games only, not career record or ability/causal inference";
const HASH = /^[0-9a-f]{64}$/;
type Outcome = { wins: number; draws: number; losses: number };
type Opening = { eco: string; name: string; games: number };
export interface MasterProfileInsight {
  playerId: string;
  gameCount: number;
  bySide: { white: Outcome; black: Outcome };
  unresolvedSide: number;
  eventCount: number;
  firstDate: string;
  lastDate: string;
  openings: { white: Opening[]; black: Opening[] };
  timeControls: Record<string, number>;
}
type Roster = readonly { id: string; gameCount: number }[];
type FetchFile = (url: URL, init: RequestInit) => Promise<Response>;
const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const integer = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
function ref(v: unknown, path: string, limit: number): v is PartitionRef {
  return (
    obj(v) &&
    v.path === path &&
    integer(v.bytes) &&
    v.bytes > 0 &&
    v.bytes <= limit &&
    text(v.sha256) &&
    HASH.test(v.sha256)
  );
}
function civil(v: unknown): v is string {
  if (!text(v) || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const t = Date.parse(v + "T00:00:00Z");
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v;
}
function outcome(v: unknown): v is Outcome {
  return obj(v) && integer(v.wins) && integer(v.draws) && integer(v.losses);
}
function games(v: Outcome) {
  return v.wins + v.draws + v.losses;
}
function openings(v: unknown, total: number): v is Opening[] {
  if (!Array.isArray(v) || v.length > 5) return false;
  const seen = new Set<string>();
  let sum = 0;
  for (const o of v) {
    if (
      !obj(o) ||
      !text(o.eco) ||
      !/^[A-E][0-9]{2}$/.test(o.eco) ||
      !text(o.name) ||
      o.name.length > 250 ||
      !integer(o.games) ||
      o.games < 1 ||
      seen.has(o.eco + ":" + o.name)
    )
      return false;
    seen.add(o.eco + ":" + o.name);
    sum += o.games;
  }
  return sum <= total;
}
export function parseProfileInsight(
  v: unknown,
  sourceVersion: string,
  playerId: string,
  count: number,
): MasterProfileInsight {
  if (
    !obj(v) ||
    v.schemaVersion !== 1 ||
    v.sourceVersion !== sourceVersion ||
    v.scope !== SCOPE ||
    v.playerId !== playerId ||
    v.gameCount !== count ||
    !integer(v.eventCount) ||
    v.eventCount < 1 ||
    v.eventCount > count ||
    !civil(v.firstDate) ||
    !civil(v.lastDate) ||
    v.firstDate > v.lastDate ||
    !integer(v.unresolvedSide) ||
    !obj(v.bySide) ||
    !outcome(v.bySide.white) ||
    !outcome(v.bySide.black) ||
    games(v.bySide.white) + games(v.bySide.black) + v.unresolvedSide !==
      count ||
    !obj(v.openings) ||
    !openings(v.openings.white, games(v.bySide.white)) ||
    !openings(v.openings.black, games(v.bySide.black)) ||
    !obj(v.timeControls)
  )
    throw Error("Invalid collected-game profile");
  let sum = 0;
  for (const [key, n] of Object.entries(v.timeControls)) {
    // Official broadcast headers include descriptive classical time controls
    // (up to 179 characters in the verified V5/V6 data). Keep their exact
    // coverage without changing immutable profiles; never render the raw keys.
    // The verified profile object still has a 16 KiB total read limit.
    if (!key || key.length > 256 || !integer(n) || n < 1)
      throw Error("Invalid profile clock coverage");
    sum += n;
  }
  if (sum !== count) throw Error("Profile clock coverage mismatch");
  return v as unknown as MasterProfileInsight;
}

export async function loadMasterProfileInsight(
  sourceVersion: string,
  roster: Roster,
  selected: string,
  signal: AbortSignal,
  base = packBase(),
  cachePromise = packCache(base),
  fetchFile: FetchFile = fetch,
): Promise<MasterProfileInsight> {
  signal.throwIfAborted();
  if (!supportsProfileInsights(sourceVersion) || !/^\d+$/.test(selected))
    throw Error("Profile insights unavailable for this edition");
  const expected = new Map(roster.map((p) => [p.id, p.gameCount]));
  if (expected.size !== roster.length || !expected.has(selected))
    throw Error("Unknown profile");
  const cache = await cachePromise;
  const pointerUrl = new URL(
    "profile-insights-" + sourceVersion + ".json",
    base,
  );
  async function bytes(url: URL, limit: number, offline: boolean) {
    signal.throwIfAborted();
    if (!offline)
      return readBytes(
        await fetchFile(url, { signal, cache: "no-store" }),
        limit,
        signal,
      );
    const response = await cache?.match(url.href).catch(() => undefined);
    if (!response) throw Error("Profile insight not available offline");
    return readBytes(response, limit, signal);
  }
  async function verified(url: URL, r: PartitionRef, offline: boolean) {
    const previous = await cache?.match(url.href).catch(() => undefined);
    if (previous) {
      try {
        return await verifyBytes(
          await readBytes(previous, r.bytes, signal),
          r,
          signal,
        );
      } catch {
        signal.throwIfAborted();
        await cache?.delete(url.href).catch(() => undefined);
      }
    }
    if (offline) throw Error("Profile insight not available offline");
    const raw = await bytes(url, r.bytes, false);
    const result = await verifyBytes(raw, r, signal);
    await save(cache, url, raw);
    return result;
  }
  async function open(raw: Uint8Array<ArrayBuffer>, offline: boolean) {
    const p: unknown = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(raw),
    );
    if (
      !obj(p) ||
      p.schemaVersion !== 1 ||
      p.sourceVersion !== sourceVersion ||
      !text(p.version) ||
      !HASH.test(p.version) ||
      !ref(p.manifest, "manifest.json", 128 * 1024)
    )
      throw Error("Invalid profile insight pointer");
    const root = new URL("profile-insights/versions/" + p.version + "/", base);
    const m = await verified(
      new URL("manifest.json", root),
      p.manifest,
      offline,
    );
    if (
      !obj(m) ||
      m.schemaVersion !== 1 ||
      m.sourceVersion !== sourceVersion ||
      m.version !== p.version ||
      m.profileCount !== expected.size ||
      !integer(m.unresolvedSideAssociations) ||
      !Array.isArray(m.profiles) ||
      m.profiles.length !== expected.size
    )
      throw Error("Profile insight manifest mismatch");
    const { version, ...metadata } = m;
    const digest = Array.from(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(JSON.stringify(metadata) + "\n"),
        ),
      ),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
    if (digest !== version) throw Error("Invalid profile insight version");
    const seen = new Set<string>();
    let total = 0;
    let chosen: PartitionRef | undefined;
    for (const r of m.profiles) {
      if (
        !obj(r) ||
        !text(r.playerId) ||
        !/^\d+$/.test(r.playerId) ||
        seen.has(r.playerId) ||
        !integer(r.gameCount) ||
        !r.gameCount ||
        expected.get(r.playerId) !== r.gameCount ||
        !ref(r, "profiles/" + r.playerId + ".json", 16 * 1024)
      )
        throw Error("Invalid profile insight association");
      seen.add(r.playerId);
      total += r.gameCount;
      if (r.playerId === selected) chosen = r;
    }
    if (
      !chosen ||
      total !== m.associationCount ||
      m.unresolvedSideAssociations > total
    )
      throw Error("Profile insight coverage mismatch");
    const value = parseProfileInsight(
      await verified(new URL(chosen.path, root), chosen, offline),
      sourceVersion,
      selected,
      expected.get(selected)!,
    );
    signal.throwIfAborted();
    if (!offline) await save(cache, pointerUrl, raw);
    return value;
  }
  try {
    return await open(await bytes(pointerUrl, 4096, false), false);
  } catch (error) {
    signal.throwIfAborted();
    try {
      return await open(await bytes(pointerUrl, 4096, true), true);
    } catch {
      signal.throwIfAborted();
      throw error;
    }
  }
}
