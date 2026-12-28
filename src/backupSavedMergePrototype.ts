// Test-only v1 Saved merge planner. Production storage and restore stay unchanged.
import { validateSavedSourceRecord } from "./backupSavedSourcePrototype";
import {
  analysisKey,
  canonicalPgn,
  mergeSavedAnalysis,
  mergeCachedAnalysis,
  sameOptions,
  type ReviewSession,
  type SavedGame,
} from "./reviewStorage";

export function equalRestoreValue(a: unknown, b: unknown): boolean {
  // Compare JSON projection: undefined optional properties are not part of the wire.
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => equalRestoreValue(v, b[i]))
    );
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const x = a as Record<string, unknown>,
    y = b as Record<string, unknown>;
  const keys = Object.keys(x).filter((k) => x[k] !== undefined);
  return (
    keys.length === Object.keys(y).filter((k) => y[k] !== undefined).length &&
    keys.every((k) => Object.hasOwn(y, k) && equalRestoreValue(x[k], y[k]))
  );
}

function check(condition: unknown, reason: string): asserts condition {
  if (!condition) throw Error("Saved legacy merge fixture: " + reason);
}

function strictSaved(game: SavedGame) {
  const validated = validateSavedSourceRecord(game.id, game).game;
  check(
    equalRestoreValue(game, validated),
    "unsupported local or incoming record normalization",
  );
  return validated;
}

export type FixtureCache = ReviewSession & { analysisCache: true };

export function validateFixtureCache(key: string, cache: FixtureCache) {
  check(cache?.analysisCache === true, "invalid cached analysis marker");
  const { analysisCache: _, ...session } = cache;
  const game = strictSaved({
    id: canonicalPgn(session.pgn),
    name: "Fixture",
    collections: [],
    downloadOnly: false,
    session,
  });
  check(
    analysisKey(game.session.pgn, game.session.options) === key,
    "cache key mismatch",
  );
  return cache;
}

export function planLegacySavedMerge(
  existing: SavedGame | undefined,
  incoming: SavedGame,
) {
  const g = strictSaved(incoming);
  if (existing) {
    strictSaved(existing);
    check(existing.id === g.id, "different game identity");
  }
  const localOptions =
    !!existing && !sameOptions(existing.session.options, g.session.options);
  const review = localOptions ? existing!.session : g.session;
  // Mirror restoreBackup's metadata precedence, followed by saveGame's merge.
  // No fallback name support until a fixture proves it; an empty local name is
  // allowed if incoming provides a name.
  check(!!(existing?.name || g.name), "empty game names unsupported");
  const game: SavedGame = {
    ...existing,
    id: g.id,
    name: existing?.name || g.name,
    collections: [
      ...new Set([...(existing?.collections || []), ...(g.collections || [])]),
    ],
    sourceUrl: existing?.sourceUrl || g.sourceUrl,
    playedAt: existing?.playedAt || g.playedAt,
    timeClass: existing?.timeClass || g.timeClass,
    downloadOnly:
      existing?.downloadOnly === false
        ? false
        : (g.downloadOnly ?? existing?.downloadOnly ?? false),
    session: existing ? mergeSavedAnalysis(existing.session, review) : review,
  };
  strictSaved(game);
  return {
    game,
    localOptions,
    cacheKey: Object.keys(g.session.evaluations).length
      ? analysisKey(g.session.pgn, g.session.options)
      : null,
  };
}

export function planLegacyCacheMerge(
  key: string,
  previous: FixtureCache | undefined,
  incoming: ReviewSession,
) {
  if (previous) validateFixtureCache(key, previous);
  check(
    key === analysisKey(incoming.pgn, incoming.options),
    "incoming cache key mismatch",
  );
  let replaced = 0,
    shallower = 0;
  for (const [ply, e] of Object.entries(incoming.evaluations)) {
    const old = previous?.evaluations[Number(ply)];
    if (old && !equalRestoreValue(old, e)) {
      replaced++;
      if (e.depth < old.depth) shallower++;
    }
  }
  // Actual v1 cacheGameAnalysis uses incoming values for overlapping plies,
  // unlike mergeSavedAnalysis. Make that distinction visible in the preview.
  const cache: FixtureCache = {
    ...incoming,
    analysisCache: true,
    evaluations: { ...previous?.evaluations, ...incoming.evaluations },
  };
  validateFixtureCache(key, cache);
  return { cache, replaced, shallower };
}

/** Safer production policy, contrasted with historical v1 cache behavior. */
export function planDepthPreservingCacheMerge(
  key: string,
  previous: FixtureCache | undefined,
  incoming: ReviewSession,
) {
  if (previous) validateFixtureCache(key, previous);
  check(
    key === analysisKey(incoming.pgn, incoming.options),
    "incoming cache key mismatch",
  );
  const cache = mergeCachedAnalysis(previous, incoming);
  let replaced = 0,
    shallower = 0,
    retainedDeeper = 0;
  for (const [ply, e] of Object.entries(incoming.evaluations)) {
    const old = previous?.evaluations[Number(ply)],
      next = cache.evaluations[Number(ply)];
    if (old && !equalRestoreValue(old, next)) {
      replaced++;
      if (next.depth < old.depth) shallower++;
    }
    if (old && old.depth > e.depth && equalRestoreValue(old, next))
      retainedDeeper++;
  }
  validateFixtureCache(key, cache);
  return { cache, replaced, shallower, retainedDeeper };
}
