// PERF-25: test-only, Saved-only archive framing. No UI, file persistence,
// restore writes or portable format activation.
import {
  admitFixtureManifest,
  prototypeLimits,
  sections,
  volumeName,
  type Manifest,
  type PrototypeCaps,
  type VolumeDescriptor,
} from "./backupPartsPrototype";
import {
  captureSavedWireFrames,
  decodeSavedWireFrame,
} from "./backupSavedWirePrototype";

const format = "chesslens-saved-parts-prototype-1";
export type SavedPartsManifest = Omit<Manifest, "format" | "version"> & {
  format: typeof format;
  version: 1;
};
export type SavedPart = { name: string; blob: Blob };
type Options = { limits?: Partial<PrototypeCaps>; signal?: AbortSignal };
function check(condition: unknown, why: string): asserts condition {
  if (!condition) throw Error("Saved backup parts: " + why);
}
function admit(value: unknown, cap: PrototypeCaps): SavedPartsManifest {
  check(
    value &&
      typeof value === "object" &&
      "format" in value &&
      value.format === format &&
      "version" in value &&
      value.version === 1,
    "unsupported format/version",
  );
  // Reuse strict descriptor checks, not fixture record validation. The
  // schema discriminator is checked before projection: synthetic manifests
  // never reach this path, and this adapter permits only the Saved section.
  const m = admitFixtureManifest(
    { ...value, format: "chesslens-backup-parts", version: 2 },
    cap,
  );
  check(
    m.included.length === 1 &&
      m.included[0] === "saved" &&
      m.consistency.sources.length === 1 &&
      /^[0-9a-f]{32}$/.test(m.consistency.sources[0].observedRevision),
    "Saved section/revision",
  );
  return { ...m, format, version: 1 };
}
export function encodeSavedPartsManifest(
  value: SavedPartsManifest,
  options: Options = {},
) {
  options.signal?.throwIfAborted();
  const cap = prototypeLimits(options.limits);
  const admitted = admit(value, cap);
  const blob = new Blob([JSON.stringify(admitted)]);
  check(blob.size > 0 && blob.size <= cap.manifest, "manifest byte limit");
  return blob;
}

// At most one pending volume's frames plus the currently arriving frame.
// The sink must await its own write and treat ALL volumes as provisional;
// there is no manifest if any read, sink, final fence or admission fails.
export async function captureSavedParts(
  db: IDBDatabase,
  id: string,
  sink: (part: SavedPart, descriptor: VolumeDescriptor) => Promise<void>,
  options: Options = {},
) {
  const cap = prototypeLimits(options.limits);
  volumeName(id, 1);
  options.signal?.throwIfAborted();
  const captureStartedAt = new Date().toISOString();
  const volumes: VolumeDescriptor[] = [];
  let blobs: Blob[] = [],
    frames: VolumeDescriptor["frames"] = [];
  let bytes = 0,
    totalBytes = 0,
    count = 0,
    ordinal = 0;
  async function flush() {
    if (!frames.length) return;
    options.signal?.throwIfAborted();
    check(volumes.length < cap.volumes, "volume count");
    const descriptor: VolumeDescriptor = {
      ordinal: volumes.length + 1,
      name: volumeName(id, volumes.length + 1),
      bytes,
      frames,
    };
    const blob = new Blob(blobs);
    check(blob.size === bytes && bytes <= cap.volume, "volume accounting");
    // Give the sink a separate descriptor so mutations cannot alter the
    // manifest's admitted metadata. Blobs themselves are immutable.
    await sink({ name: descriptor.name, blob }, structuredClone(descriptor));
    options.signal?.throwIfAborted();
    volumes.push(descriptor);
    blobs = [];
    frames = [];
    bytes = 0;
  }
  const proof = await captureSavedWireFrames(
    db,
    id,
    async (blob, d) => {
      check(
        d.ordinal === ++ordinal &&
          ordinal <= cap.frames &&
          d.records <= cap.records &&
          d.records <= cap.section - count &&
          d.bytes <= cap.total - totalBytes &&
          d.bytes === blob.size &&
          d.bytes <= cap.volume &&
          d.bytes <= cap.frame,
        "frame/section/aggregate limit",
      );
      if (bytes && d.bytes > cap.volume - bytes) await flush();
      check(volumes.length < cap.volumes, "volume count");
      frames.push({ ...d, section: "saved", offset: bytes });
      blobs.push(blob);
      bytes += d.bytes;
      totalBytes += d.bytes;
      count += d.records;
    },
    {
      frameBytes: Math.min(cap.frame, cap.volume),
      signal: options.signal,
      finishSink: flush,
    },
  );
  options.signal?.throwIfAborted();
  check(
    proof.count === count &&
      proof.frames === ordinal &&
      proof.totalBytes === totalBytes &&
      frames.length === 0,
    "source/volume accounting",
  );
  const captureEndedAt = new Date().toISOString();
  const manifest: SavedPartsManifest = {
    format,
    version: 1,
    id,
    createdAt: captureEndedAt,
    volumes,
    totalBytes,
    counts: { saved: count },
    included: ["saved"],
    excluded: sections.filter((s) => s !== "saved"),
    consistency: {
      captureStartedAt,
      captureEndedAt,
      sources: [{ section: "saved", observedRevision: proof.revision }],
    },
  };
  const blob = encodeSavedPartsManifest(manifest, options);
  return { manifest, blob };
}

// Read every descriptor and admit every selected filename/size before
// reading a single frame. Full record preflight returns only proof metadata;
// callers cannot receive decoded games for a premature merge.
export async function preflightSavedParts(
  manifestBlob: Blob,
  parts: readonly SavedPart[],
  options: Options = {},
) {
  const cap = prototypeLimits(options.limits);
  options.signal?.throwIfAborted();
  check(
    manifestBlob.size > 0 && manifestBlob.size <= cap.manifest,
    "manifest byte limit",
  );
  const data = await manifestBlob.arrayBuffer();
  options.signal?.throwIfAborted();
  check(data.byteLength === manifestBlob.size, "manifest byte length");
  const bytes = new Uint8Array(data);
  check(
    !(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf),
    "manifest BOM",
  );
  let value: unknown, text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(data);
    value = JSON.parse(text);
  } catch {
    throw Error("Saved backup parts: manifest UTF-8 or JSON");
  }
  check(text === JSON.stringify(value), "noncanonical manifest");
  const manifest = admit(value, cap);
  check(parts.length === manifest.volumes.length, "missing/extra parts");
  const names = new Map<string, Blob>();
  for (const part of parts) {
    check(!names.has(part.name), "duplicate part");
    names.set(part.name, part.blob);
  }
  for (const descriptor of manifest.volumes)
    check(
      names.get(descriptor.name)?.size === descriptor.bytes,
      "missing/foreign/wrong-sized part",
    );
  let lastKey: string | null = null,
    frames = 0,
    recordsRead = 0,
    maxReadBytes = 0;
  for (const descriptor of manifest.volumes) {
    const volume = names.get(descriptor.name)!;
    for (const d of descriptor.frames) {
      options.signal?.throwIfAborted();
      const decoded = await decodeSavedWireFrame(
        volume.slice(d.offset, d.offset + d.bytes),
        d,
        manifest.id,
        ++frames,
        lastKey,
        { frameBytes: cap.frame, signal: options.signal },
      );
      lastKey = decoded.lastKey;
      recordsRead += decoded.games.length;
      maxReadBytes = Math.max(maxReadBytes, d.bytes);
    }
  }
  options.signal?.throwIfAborted();
  check(recordsRead === manifest.counts.saved, "record count");
  return { manifest, frames, recordsRead, maxReadBytes };
}
