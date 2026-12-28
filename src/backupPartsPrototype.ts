// PERF-22 synthetic wire-format proof. No production callers or storage writes.
import { backupTextFits } from "./backupSize";

export const sections = [
  "saved",
  "play",
  "current",
  "analyses",
  "collections",
  "practice",
  "scorecards",
  "coach",
  "coordinates",
  "preferences",
  "calendar-index",
  "calendar-source",
] as const;
type Section = (typeof sections)[number];
type FixtureSection = "saved" | "play";
export type FixtureRecord = { key: string; payload: string };
export type FrameDescriptor = {
  ordinal: number;
  section: FixtureSection;
  offset: number;
  bytes: number;
  records: number;
  sha256: string;
};
export type VolumeDescriptor = {
  ordinal: number;
  name: string;
  bytes: number;
  frames: FrameDescriptor[];
};
export type Manifest = {
  format: "chesslens-backup-parts";
  version: 2;
  id: string;
  createdAt: string;
  volumes: VolumeDescriptor[];
  totalBytes: number;
  counts: Partial<Record<FixtureSection, number>>;
  included: FixtureSection[];
  excluded: Section[];
  consistency: {
    captureStartedAt: string;
    captureEndedAt: string;
    sources: { section: FixtureSection; observedRevision: string }[];
  };
};
const MiB = 1024 * 1024;
export const fixtureCaps = Object.freeze({
  manifest: 2 * MiB,
  volume: 32 * MiB,
  frame: 4 * MiB,
  records: 30,
  volumes: 512,
  frames: 8192,
  total: 2048 * MiB,
  section: 25000,
});
export type PrototypeCaps = { [K in keyof typeof fixtureCaps]: number };
type Caps = PrototypeCaps;
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hash = /^[0-9a-f]{64}$/;
const key = /^[A-Za-z0-9_-]{1,128}$/;

function check(condition: unknown, why: string): asserts condition {
  if (!condition) throw Error("Invalid backup parts fixture: " + why);
}
function limits(overrides: Partial<Caps>): Caps {
  const result = { ...fixtureCaps, ...overrides };
  for (const name of Object.keys(result) as (keyof Caps)[]) {
    check(integer(result[name], 1, fixtureCaps[name]), "invalid limit");
  }
  return result;
}
function integer(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= min &&
    value <= max
  );
}
function object(
  value: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  check(
    value && typeof value === "object" && !Array.isArray(value),
    "object expected",
  );
  const obj = value as Record<string, unknown>;
  const actual = Object.keys(obj);
  check(
    actual.length === keys.length && keys.every((k) => Object.hasOwn(obj, k)),
    "unexpected/missing fields",
  );
  return obj;
}
function array(value: unknown, max: number): unknown[] {
  check(Array.isArray(value) && value.length <= max, "array limit");
  return value;
}
function timestamp(value: unknown): string {
  check(
    typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value),
    "timestamp",
  );
  check(
    Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString() === value,
    "timestamp",
  );
  return value;
}
function supported(value: unknown): value is FixtureSection {
  return value === "saved" || value === "play";
}
function identifier(value: unknown): asserts value is string {
  check(typeof value === "string" && uuid.test(value), "export id");
}
function abort(signal?: AbortSignal) {
  signal?.throwIfAborted();
}
function decode(bytes: ArrayBuffer): unknown {
  const v = new Uint8Array(bytes);
  check(!(v[0] === 0xef && v[1] === 0xbb && v[2] === 0xbf), "BOM");
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw Error("Invalid backup parts fixture: UTF-8 or JSON");
  }
}
async function digest(bytes: ArrayBuffer): Promise<string> {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
export function volumeName(id: string, ordinal: number): string {
  identifier(id);
  check(integer(ordinal, 1, fixtureCaps.volumes), "volume ordinal");
  return `chesslens-${id}-${String(ordinal).padStart(6, "0")}.clbpart`;
}

// Complete descriptor admission before touching volume contents. Only a parsed,
// bounded manifest reaches this private function.
function validateManifest(value: unknown, cap: Caps): Manifest {
  const m = object(value, [
    "format",
    "version",
    "id",
    "createdAt",
    "volumes",
    "totalBytes",
    "counts",
    "included",
    "excluded",
    "consistency",
  ]);
  check(
    m.format === "chesslens-backup-parts" && m.version === 2,
    "format/version",
  );
  identifier(m.id);
  const created = timestamp(m.createdAt);
  const included = array(m.included, 2);
  check(
    included.length > 0 &&
      included.every(supported) &&
      new Set(included).size === included.length,
    "unsupported or duplicate included section",
  );
  const excluded = array(m.excluded, sections.length);
  check(
    new Set(excluded).size === excluded.length &&
      excluded.every(
        (s) =>
          sections.includes(s as Section) &&
          !(supported(s) && included.includes(s)),
      ),
    "excluded sections",
  );
  check(
    included.length + excluded.length === sections.length,
    "section coverage",
  );
  const counts = object(m.counts, included as string[]);
  const consistency = object(m.consistency, [
    "captureStartedAt",
    "captureEndedAt",
    "sources",
  ]);
  const start = timestamp(consistency.captureStartedAt);
  const end = timestamp(consistency.captureEndedAt);
  check(start <= end && end <= created, "capture interval");
  const sourceSections = new Set<unknown>();
  for (const value of array(consistency.sources, included.length)) {
    const s = object(value, ["section", "observedRevision"]);
    check(
      supported(s.section) &&
        included.includes(s.section) &&
        !sourceSections.has(s.section) &&
        typeof s.observedRevision === "string" &&
        key.test(s.observedRevision),
      "source revision",
    );
    sourceSections.add(s.section);
  }
  check(sourceSections.size === included.length, "missing source revision");
  const totals = { saved: 0, play: 0 };
  for (const s of included)
    check(
      integer(counts[s as FixtureSection], 0, cap.section),
      "section count",
    );
  let ordinal = 0,
    total = 0,
    volumeOrdinal = 0;
  for (const value of array(m.volumes, cap.volumes)) {
    const v = object(value, ["ordinal", "name", "bytes", "frames"]);
    check(
      v.ordinal === ++volumeOrdinal &&
        v.name === volumeName(m.id, volumeOrdinal),
      "volume order/name",
    );
    check(integer(v.bytes, 1, cap.volume), "volume bytes");
    let offset = 0;
    for (const raw of array(v.frames, cap.frames - ordinal)) {
      const f = object(raw, [
        "ordinal",
        "section",
        "offset",
        "bytes",
        "records",
        "sha256",
      ]);
      check(++ordinal <= cap.frames && f.ordinal === ordinal, "frame ordinal");
      check(
        supported(f.section) && included.includes(f.section),
        "frame section",
      );
      check(
        f.offset === offset &&
          integer(f.bytes, 1, cap.frame) &&
          f.bytes <= v.bytes - offset,
        "frame range",
      );
      check(integer(f.records, 1, cap.records), "frame records");
      check(
        typeof f.sha256 === "string" && hash.test(f.sha256),
        "frame digest",
      );
      offset += f.bytes;
      totals[f.section] += f.records;
      check(totals[f.section] <= cap.section, "section limit");
    }
    check(offset === v.bytes, "uncovered volume bytes");
    total += v.bytes;
    check(total <= cap.total, "aggregate byte limit");
  }
  check(m.totalBytes === total, "total bytes");
  for (const s of included)
    check(
      counts[s as FixtureSection] === totals[s as FixtureSection],
      "count mismatch",
    );
  return value as Manifest;
}

// Descriptor admission only. This does not validate any real record codec.
export function admitFixtureManifest(
  value: unknown,
  overrides: Partial<Caps> = {},
) {
  return validateManifest(value, limits(overrides));
}
export function prototypeLimits(overrides: Partial<Caps> = {}) {
  return limits(overrides);
}

function records(
  value: unknown,
  section: FixtureSection,
  previous: Partial<Record<FixtureSection, string>>,
  cap: Caps,
) {
  const list = array(value, cap.records);
  check(list.length > 0, "empty frame");
  for (const value of list) {
    const r = object(value, ["key", "payload"]);
    check(
      typeof r.key === "string" &&
        key.test(r.key) &&
        typeof r.payload === "string" &&
        r.payload.length <= cap.frame,
      "synthetic record shape",
    );
    check(
      previous[section] === undefined || previous[section]! < r.key,
      "duplicate or unordered key",
    );
    previous[section] = r.key;
  }
  return list.length;
}

// Encoder is intentionally frame-only, not a portable exporter. It accepts
// one bounded fixture record batch and returns exact immutable bytes.
export async function encodeFixtureFrame(
  id: string,
  ordinal: number,
  section: FixtureSection,
  values: FixtureRecord[],
  offset = 0,
  overrides: Partial<Caps> = {},
): Promise<{ descriptor: FrameDescriptor; blob: Blob }> {
  const cap = limits(overrides);
  identifier(id);
  check(
    integer(ordinal, 1, cap.frames) &&
      integer(offset, 0, cap.volume - 1) &&
      supported(section),
    "frame identity",
  );
  const count = records(values, section, {}, cap);
  // Reject impossible lower bound before JSON serialization; escaped text
  // may be larger, so check exact wire bytes again below.
  let lower = 0;
  for (const r of values) {
    lower += r.key.length + r.payload.length;
    check(lower <= cap.frame, "frame byte limit");
  }
  const text = JSON.stringify({ id, ordinal, section, records: values });
  check(
    backupTextFits(text, Math.min(cap.frame, cap.volume - offset)),
    "frame byte limit",
  );
  const blob = new Blob([text]);
  return {
    descriptor: {
      ordinal,
      section,
      offset,
      bytes: blob.size,
      records: count,
      sha256: await digest(await blob.arrayBuffer()),
    },
    blob,
  };
}

export function encodeFixtureManifest(
  manifest: Manifest,
  overrides: Partial<Caps> = {},
): Blob {
  const cap = limits(overrides);
  validateManifest(manifest, cap);
  const text = JSON.stringify(manifest);
  check(backupTextFits(text, cap.manifest), "manifest byte limit");
  return new Blob([text]);
}

type Part = { name: string; blob: Blob };
export async function preflightFixture(
  manifestBlob: Blob,
  parts: readonly Part[],
  overrides: Partial<Caps> = {},
  signal?: AbortSignal,
) {
  const cap = limits(overrides);
  abort(signal);
  check(integer(manifestBlob.size, 1, cap.manifest), "manifest byte limit");
  const bytes = await manifestBlob.arrayBuffer();
  abort(signal);
  check(bytes.byteLength === manifestBlob.size, "manifest byte length");
  const manifest = validateManifest(decode(bytes), cap);
  check(parts.length === manifest.volumes.length, "missing/extra parts");
  const names = new Map<string, Blob>();
  for (const p of parts) {
    check(!names.has(p.name), "duplicate part");
    names.set(p.name, p.blob);
  }
  // Validate every volume name and size before the first frame read.
  for (const v of manifest.volumes)
    check(
      names.get(v.name)?.size === v.bytes,
      "missing/foreign/wrong-sized part",
    );
  const previous: Partial<Record<FixtureSection, string>> = {};
  let frames = 0,
    maxReadBytes = 0,
    recordsRead = 0;
  for (const v of manifest.volumes) {
    const blob = names.get(v.name)!;
    for (const f of v.frames) {
      abort(signal);
      const data = await blob.slice(f.offset, f.offset + f.bytes).arrayBuffer();
      abort(signal);
      check(
        data.byteLength === f.bytes && (await digest(data)) === f.sha256,
        "frame byte length/digest",
      );
      abort(signal);
      const envelope = object(decode(data), [
        "id",
        "ordinal",
        "section",
        "records",
      ]);
      check(
        envelope.id === manifest.id &&
          envelope.ordinal === f.ordinal &&
          envelope.section === f.section,
        "frame envelope identity",
      );
      check(
        records(envelope.records, f.section, previous, cap) === f.records,
        "frame count",
      );
      frames++;
      recordsRead += f.records;
      maxReadBytes = Math.max(maxReadBytes, data.byteLength);
    }
  }
  abort(signal);
  return { manifest, frames, recordsRead, maxReadBytes };
}
