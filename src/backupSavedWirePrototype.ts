// PERF-24: real Saved records in a test-only envelope, deliberately not the
// synthetic PERF-22 format or an activated portable backup manifest.
import {
  captureSavedSource,
  validateSavedSourceRecord,
  verifySavedSourceEnd,
} from "./backupSavedSourcePrototype";
import { fixtureCaps } from "./backupPartsPrototype";
import type { SavedGame } from "./reviewStorage";

const schema = "chesslens-saved-wire-prototype-1";
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hash = /^[0-9a-f]{64}$/;
type Limits = { frameBytes?: number; signal?: AbortSignal };
export type SavedWireDescriptor = {
  ordinal: number;
  bytes: number;
  records: number;
  sha256: string;
};
function check(value: unknown, why: string): asserts value {
  if (!value) throw Error("Saved backup wire: " + why);
}
function integer(value: number, max: number) {
  return Number.isSafeInteger(value) && value > 0 && value <= max;
}
function frameLimit(value: number = fixtureCaps.frame) {
  check(integer(value, fixtureCaps.frame), "frame limit");
  return value;
}
function prefix(id: string, ordinal: number) {
  check(uuid.test(id), "export id");
  check(integer(ordinal, fixtureCaps.frames), "frame ordinal");
  return (
    JSON.stringify({ schema, id, ordinal, section: "saved" }).slice(0, -1) +
    ',"records":['
  );
}
const suffix = "]}";
async function digest(bytes: ArrayBuffer) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}

// Strict producer representation: accept only exact normalized Saved records,
// never repair a downloaded wire value. The canonical JSON spelling check
// rejects duplicate properties, alternate numeric spellings, whitespace and
// unknown envelope fields. This is local to this prototype, not a v2 promise.
function wireRecord(value: unknown) {
  check(
    value &&
      typeof value === "object" &&
      "id" in value &&
      typeof value.id === "string",
    "record identity",
  );
  const { game } = validateSavedSourceRecord(value.id, value);
  check(
    JSON.stringify(value) === JSON.stringify(game),
    "noncanonical wire record",
  );
  return game;
}

export async function decodeSavedWireFrame(
  frame: Blob,
  descriptor: SavedWireDescriptor,
  id: string,
  ordinal: number,
  previous: string | null,
  options: Limits = {},
): Promise<{ games: SavedGame[]; lastKey: string }> {
  const limit = frameLimit(options.frameBytes);
  const header = prefix(id, ordinal);
  check(
    descriptor.ordinal === ordinal &&
      integer(descriptor.bytes, limit) &&
      integer(descriptor.records, fixtureCaps.records) &&
      hash.test(descriptor.sha256) &&
      frame.size === descriptor.bytes,
    "descriptor",
  );
  options.signal?.throwIfAborted();
  const data = await frame.arrayBuffer();
  options.signal?.throwIfAborted();
  check(
    data.byteLength === descriptor.bytes &&
      (await digest(data)) === descriptor.sha256,
    "frame digest",
  );
  options.signal?.throwIfAborted();
  const bytes = new Uint8Array(data);
  check(!(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf), "BOM");
  let text: string, value: unknown;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    value = JSON.parse(text);
  } catch {
    throw Error("Saved backup wire: UTF-8 or JSON");
  }
  check(
    value &&
      typeof value === "object" &&
      "records" in value &&
      Array.isArray(value.records) &&
      value.records.length === descriptor.records,
    "frame records",
  );
  const games: SavedGame[] = [];
  let lastKey = previous;
  for (const raw of value.records) {
    options.signal?.throwIfAborted();
    const game = wireRecord(raw);
    check(lastKey === null || game.id > lastKey, "record order or duplicate");
    lastKey = game.id;
    games.push(game);
  }
  check(
    text === header + games.map((g) => JSON.stringify(g)).join(",") + suffix,
    "noncanonical envelope",
  );
  options.signal?.throwIfAborted();
  return { games, lastKey: lastKey! };
}

// The sink receives one provisional frame at a time, with backpressure.
// It must not certify or publish an archive. Retained buffers/sink storage
// and peak heap are not bounded by our logical frame limit. Source validation
// materializes one raw record; at a boundary we may hold one next record too.
export async function captureSavedWireFrames(
  db: IDBDatabase,
  id: string,
  sink: (frame: Blob, descriptor: SavedWireDescriptor) => Promise<void>,
  options: Limits & { finishSink?: () => Promise<void> } = {},
) {
  const limit = frameLimit(options.frameBytes);
  prefix(id, 1);
  let ordinal = 1,
    totalBytes = 0,
    count = 0,
    maxBytes = 0;
  let texts: string[] = [],
    payloadBytes = 0,
    lastKey: string | null = null;
  const envelopeBytes = () => prefix(id, ordinal).length + suffix.length;
  async function flush() {
    if (!texts.length) return;
    options.signal?.throwIfAborted();
    const frame = new Blob([prefix(id, ordinal), texts.join(","), suffix]);
    check(frame.size === envelopeBytes() + payloadBytes, "frame accounting");
    check(
      frame.size <= limit && frame.size <= fixtureCaps.total - totalBytes,
      "frame or aggregate byte limit",
    );
    const sha256 = await digest(await frame.arrayBuffer());
    options.signal?.throwIfAborted();
    const records = texts.length;
    await sink(frame, { ordinal, bytes: frame.size, records, sha256 });
    options.signal?.throwIfAborted();
    totalBytes += frame.size;
    count += records;
    maxBytes = Math.max(maxBytes, frame.size);
    ordinal++;
    texts = [];
    payloadBytes = 0;
  }
  const source = await captureSavedSource(
    db,
    async (game, bytes) => {
      const text = JSON.stringify(game);
      check(bytes === new Blob([text]).size, "record accounting");
      check(lastKey === null || game.id > lastKey, "record order");
      if (
        texts.length &&
        (texts.length === fixtureCaps.records ||
          envelopeBytes() + payloadBytes + 1 + bytes > limit)
      )
        await flush();
      check(envelopeBytes() + bytes <= limit, "record does not fit frame");
      payloadBytes += (texts.length ? 1 : 0) + bytes;
      texts.push(text);
      lastKey = game.id;
    },
    { signal: options.signal },
  );
  await flush();
  // A bounded volume sink may still have buffered frames. Its awaited final
  // flush is also provisional and must happen before the final source fence.
  options.signal?.throwIfAborted();
  await options.finishSink?.();
  // The last flush can occur after captureSavedSource's EOF. Recheck after
  // the awaited sink so a late Saved write cannot yield completion proof.
  await verifySavedSourceEnd(db, source.revision, lastKey, options.signal);
  check(count === source.count, "source count");
  return {
    revision: source.revision,
    count,
    frames: ordinal - 1,
    totalBytes,
    maxBytes,
  };
}
