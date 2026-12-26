// One bounded, local-only journal in the existing revision marker. It is
// written only by explicit v2 index-layout clients, never by the v1 path.
// Unknown/failing continuity is a rebuild request, not a usable index.
export const LIBRARY_REVISION = "library-revision-v1";
export const JOURNAL_LIMIT = 30;
export const JOURNAL_BYTES = 64 * 1024;
type Change = { from: string; to: string; key: string };
type Marker = {
  kind: typeof LIBRARY_REVISION;
  token: string;
  changes?: Change[];
};
const token = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{32}$/.test(v);
const bytes = (v: unknown) =>
  new TextEncoder().encode(JSON.stringify(v)).byteLength;
export function revisionToken(value: unknown): string | null {
  const v = value as Partial<Marker> | null;
  return v?.kind === LIBRARY_REVISION && token(v.token) ? v.token : null;
}
function chain(value: unknown): Change[] | null {
  const marker = value as Marker | null;
  const end = revisionToken(marker);
  if (!end || !Array.isArray(marker?.changes)) return null;
  const entries = marker.changes;
  if (!entries.length || entries.length > JOURNAL_LIMIT) return null;
  const safe: Change[] = [];
  const seen = new Set<string>();
  // Index iteration (rather than Array.every) rejects sparse arrays too.
  // Only copy recognized fields; local corrupted records can contain cycles.
  for (const e of entries) {
    if (
      !e ||
      !token(e.from) ||
      !token(e.to) ||
      typeof e.key !== "string" ||
      !e.key ||
      e.key.length > JOURNAL_BYTES ||
      e.from === e.to ||
      (safe.length && safe.at(-1)!.to !== e.from)
    )
      return null;
    if (!safe.length) seen.add(e.from);
    if (seen.has(e.to)) return null;
    seen.add(e.to);
    safe.push({ from: e.from, to: e.to, key: e.key });
  }
  if (safe.at(-1)!.to !== end) return null;
  return bytes(safe) <= JOURNAL_BYTES ? safe : null;
}
export function nextRevision(
  previous: unknown,
  next: string,
  key?: string,
): Marker {
  const marker: Marker = { kind: LIBRARY_REVISION, token: next };
  const from = revisionToken(previous);
  if (!from || from === next || !key || key.length > JOURNAL_BYTES)
    return marker;
  const prior = chain(previous) ?? [];
  const entries = [...prior, { from, to: next, key }].slice(-JOURNAL_LIMIT);
  while (entries.length && bytes(entries) > JOURNAL_BYTES) entries.shift();
  if (entries.length) marker.changes = entries;
  return marker;
}
/** Distinct keys after the exact completed checkpoint; null if the retained
 * journal cannot prove every intervening mutation. */
export function changedKeys(previous: string, value: unknown): string[] | null {
  const end = revisionToken(value);
  if (!end || !token(previous)) return null;
  if (previous === end) return [];
  const entries = chain(value);
  if (!entries) return null;
  const i = entries.findIndex((e) => e.from === previous);
  return i < 0 ? null : [...new Set(entries.slice(i).map((e) => e.key))];
}
