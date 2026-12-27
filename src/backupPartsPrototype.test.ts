import { describe, expect, it, vi } from "vitest";
import {
  encodeFixtureFrame,
  encodeFixtureManifest,
  preflightFixture,
  sections,
  volumeName,
  type Manifest,
} from "./backupPartsPrototype";

const id = "12345678-abcd-4abc-8def-123456789012";
const date = "2026-12-27T00:00:00.000Z";
const caps = {
  manifest: 4096,
  volume: 512,
  frame: 256,
  records: 2,
  volumes: 3,
  frames: 4,
  total: 1024,
  section: 5,
};
const asBlob = (v: unknown) => new Blob([JSON.stringify(v)]);
const row = (key: string, payload = "తెలుగు ♞") => ({ key, payload });

async function fixture() {
  const a = await encodeFixtureFrame(
    id,
    1,
    "saved",
    [row("a"), row("b")],
    0,
    caps,
  );
  const b = await encodeFixtureFrame(
    id,
    2,
    "saved",
    [row("c")],
    a.blob.size,
    caps,
  );
  const c = await encodeFixtureFrame(id, 3, "play", [row("a")], 0, caps);
  const first = new Blob([a.blob, b.blob]);
  const second = c.blob;
  const manifest: Manifest = {
    format: "chesslens-backup-parts",
    version: 2,
    id,
    createdAt: date,
    volumes: [
      {
        ordinal: 1,
        name: volumeName(id, 1),
        bytes: first.size,
        frames: [a.descriptor, b.descriptor],
      },
      {
        ordinal: 2,
        name: volumeName(id, 2),
        bytes: second.size,
        frames: [c.descriptor],
      },
    ],
    totalBytes: first.size + second.size,
    counts: { saved: 3, play: 1 },
    included: ["saved", "play"],
    excluded: sections.filter((s) => s !== "saved" && s !== "play"),
    consistency: {
      captureStartedAt: date,
      captureEndedAt: date,
      sources: [
        { section: "saved", observedRevision: "r1" },
        { section: "play", observedRevision: "r2" },
      ],
    },
  };
  return {
    manifest,
    parts: [
      { name: manifest.volumes[0].name, blob: first },
      { name: manifest.volumes[1].name, blob: second },
    ],
  };
}

async function replacement(f: Awaited<ReturnType<typeof fixture>>, blob: Blob) {
  const v = f.manifest.volumes[1];
  v.bytes = blob.size;
  v.frames[0].bytes = blob.size;
  v.frames[0].sha256 = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  f.manifest.totalBytes = f.manifest.volumes[0].bytes + blob.size;
  f.parts[1].blob = blob;
}

describe("multipart backup synthetic fixture, not real restore records", () => {
  it("round trips multiple volumes with exact UTF-8 hashes and bounded slices", async () => {
    const { manifest, parts } = await fixture();
    const spies = parts.map((p) => ({
      whole: vi.spyOn(p.blob, "arrayBuffer"),
      slice: vi.spyOn(p.blob, "slice"),
    }));
    const blob = encodeFixtureManifest(manifest, caps);
    const result = await preflightFixture(blob, [parts[1], parts[0]], caps);
    expect(result).toEqual({
      manifest,
      frames: 3,
      recordsRead: 4,
      maxReadBytes: Math.max(
        ...manifest.volumes.flatMap((v) => v.frames.map((f) => f.bytes)),
      ),
    });
    expect(spies.map((s) => s.whole.mock.calls.length)).toEqual([0, 0]);
    expect(spies[0].slice.mock.calls).toEqual(
      manifest.volumes[0].frames.map((f) => [f.offset, f.offset + f.bytes]),
    );
    expect(spies[1].slice).toHaveBeenCalledTimes(1);
    expect(manifest.volumes[0].frames[0].bytes).toBeGreaterThan(
      (await parts[0].blob.slice(0, manifest.volumes[0].frames[0].bytes).text())
        .length,
    );
    vi.restoreAllMocks();
  });
  it("distinguishes an included empty section from an omitted one", async () => {
    const { manifest } = await fixture();
    manifest.volumes = [];
    manifest.totalBytes = 0;
    manifest.counts = { saved: 0, play: 0 };
    expect(
      (await preflightFixture(encodeFixtureManifest(manifest, caps), [], caps))
        .recordsRead,
    ).toBe(0);
    delete manifest.counts.play;
    await expect(preflightFixture(asBlob(manifest), [], caps)).rejects.toThrow(
      "fields",
    );
  });
  it.each([
    [
      "version",
      (m: Manifest) => {
        Object.assign(m, { version: 3 });
      },
    ],
    [
      "extra field",
      (m: Manifest) => {
        Object.assign(m, { unexpected: true });
      },
    ],
    [
      "unknown section",
      (m: Manifest) => {
        Object.assign(m, { included: ["saved", "current"] });
      },
    ],
    [
      "duplicate included",
      (m: Manifest) => {
        m.included = ["saved", "saved"];
      },
    ],
    [
      "missing excluded",
      (m: Manifest) => {
        m.excluded.pop();
      },
    ],
    [
      "foreign id",
      (m: Manifest) => {
        m.id = "00000000-0000-4000-8000-000000000000";
      },
    ],
    [
      "path traversal",
      (m: Manifest) => {
        m.volumes[0].name = "../" + m.volumes[0].name;
      },
    ],
    [
      "volume order",
      (m: Manifest) => {
        m.volumes.reverse();
      },
    ],
    [
      "duplicate volume",
      (m: Manifest) => {
        m.volumes[1] = m.volumes[0];
      },
    ],
    [
      "reordered frames",
      (m: Manifest) => {
        m.volumes[0].frames.reverse();
      },
    ],
    [
      "overlap",
      (m: Manifest) => {
        m.volumes[0].frames[1].offset--;
      },
    ],
    [
      "gap",
      (m: Manifest) => {
        m.volumes[0].frames[1].offset++;
      },
    ],
    [
      "trailing bytes",
      (m: Manifest) => {
        m.volumes[0].bytes++;
        m.totalBytes++;
      },
    ],
    [
      "unsafe bytes",
      (m: Manifest) => {
        m.volumes[0].frames[0].bytes = Number.MAX_SAFE_INTEGER + 1;
      },
    ],
    [
      "fractional record count",
      (m: Manifest) => {
        m.volumes[0].frames[0].records = 1.5;
      },
    ],
    [
      "over count",
      (m: Manifest) => {
        m.counts.saved = 4;
      },
    ],
    [
      "aggregate mismatch",
      (m: Manifest) => {
        m.totalBytes++;
      },
    ],
    [
      "digest syntax",
      (m: Manifest) => {
        m.volumes[0].frames[0].sha256 = "A".repeat(64);
      },
    ],
    [
      "missing revision",
      (m: Manifest) => {
        m.consistency.sources.pop();
      },
    ],
    [
      "duplicate revision",
      (m: Manifest) => {
        m.consistency.sources[1] = m.consistency.sources[0];
      },
    ],
    [
      "invalid date",
      (m: Manifest) => {
        m.consistency.captureStartedAt = "2026-02-30T00:00:00.000Z";
      },
    ],
  ] as const)("rejects %s before any part read", async (_name, mutate) => {
    const { manifest, parts } = await fixture();
    mutate(manifest);
    const spies = parts.map((p) => vi.spyOn(p.blob, "slice"));
    await expect(
      preflightFixture(asBlob(manifest), parts, caps),
    ).rejects.toThrow("Invalid backup parts fixture");
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
  it("rejects missing, duplicate, extra, foreign and swapped files before any part read", async () => {
    const { manifest, parts } = await fixture();
    const spies = parts.map((p) => vi.spyOn(p.blob, "slice"));
    for (const selection of [
      [parts[0]],
      [parts[0], parts[0]],
      [...parts, parts[0]],
      [parts[0], { ...parts[1], name: "other.clbpart" }],
      [
        { ...parts[0], blob: parts[1].blob },
        { ...parts[1], blob: parts[0].blob },
      ],
    ]) {
      await expect(
        preflightFixture(asBlob(manifest), selection, caps),
      ).rejects.toThrow("Invalid backup parts fixture");
    }
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
  it("rejects tampering even with same size, and a foreign envelope with recomputed hash", async () => {
    const f = await fixture();
    const bytes = new Uint8Array(await f.parts[1].blob.arrayBuffer());
    bytes[10] ^= 1;
    f.parts[1].blob = new Blob([bytes]);
    await expect(
      preflightFixture(asBlob(f.manifest), f.parts, caps),
    ).rejects.toThrow("digest");
    await replacement(
      f,
      asBlob({
        id: "00000000-0000-4000-8000-000000000000",
        ordinal: 3,
        section: "play",
        records: [row("a")],
      }),
    );
    await expect(
      preflightFixture(asBlob(f.manifest), f.parts, caps),
    ).rejects.toThrow("envelope");
  });
  it.each([
    [
      "malformed UTF-8",
      () => new Blob([new Uint8Array([0xc3, 0x28])]),
      "UTF-8",
    ],
    ["BOM", () => new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), "{}"]), "BOM"],
    ["malformed JSON", () => new Blob(["{"]), "JSON"],
    [
      "record shape",
      () =>
        asBlob({
          id,
          ordinal: 3,
          section: "play",
          records: [{ key: "a", extra: 1 }],
        }),
      "fields",
    ],
    [
      "count mismatch",
      () =>
        asBlob({
          id,
          ordinal: 3,
          section: "play",
          records: [row("a"), row("b")],
        }),
      "frame count",
    ],
    [
      "in-frame order",
      () =>
        asBlob({
          id,
          ordinal: 3,
          section: "play",
          records: [row("b"), row("a")],
        }),
      "unordered",
    ],
  ] as const)(
    "rejects %s with valid recomputed digest",
    async (_name, create, error) => {
      const f = await fixture();
      await replacement(f, create());
      await expect(
        preflightFixture(asBlob(f.manifest), f.parts, caps),
      ).rejects.toThrow(error);
    },
  );
  it("rejects duplicate keys across frames even when digest and descriptors agree", async () => {
    const f = await fixture();
    const frame = await encodeFixtureFrame(
      id,
      2,
      "saved",
      [row("b")],
      f.manifest.volumes[0].frames[0].bytes,
      caps,
    );
    const v = f.manifest.volumes[0];
    v.frames[1] = frame.descriptor;
    f.parts[0].blob = new Blob([
      f.parts[0].blob.slice(0, frame.descriptor.offset),
      frame.blob,
    ]);
    await expect(
      preflightFixture(asBlob(f.manifest), f.parts, caps),
    ).rejects.toThrow("duplicate or unordered");
  });
  it("enforces exact wire byte limits and all aggregate caps before reads", async () => {
    const { manifest, parts } = await fixture();
    const blob = asBlob(manifest);
    const maxFrame = Math.max(
      ...manifest.volumes.flatMap((v) => v.frames.map((f) => f.bytes)),
    );
    const maxVolume = Math.max(...manifest.volumes.map((v) => v.bytes));
    await expect(
      preflightFixture(blob, parts, {
        ...caps,
        manifest: blob.size,
        frame: maxFrame,
        volume: maxVolume,
        total: manifest.totalBytes,
        section: 3,
        frames: 3,
        volumes: 2,
      }),
    ).resolves.toMatchObject({ frames: 3 });
    const spy = vi.spyOn(parts[0].blob, "slice");
    for (const smaller of [
      { manifest: blob.size - 1 },
      { frame: maxFrame - 1 },
      { volume: maxVolume - 1 },
      { total: manifest.totalBytes - 1 },
      { section: 2 },
      { frames: 2 },
      { volumes: 1 },
      { records: 1 },
      { frame: 5 * 1024 * 1024 },
    ]) {
      await expect(
        preflightFixture(blob, parts, { ...caps, ...smaller }),
      ).rejects.toThrow("Invalid backup parts fixture");
    }
    expect(spy).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    const encoded = await encodeFixtureFrame(
      id,
      1,
      "saved",
      [row("a", "♞".repeat(25))],
      0,
      caps,
    );
    await expect(
      encodeFixtureFrame(id, 1, "saved", [row("a", "♞".repeat(25))], 0, {
        ...caps,
        frame: encoded.blob.size - 1,
      }),
    ).rejects.toThrow("byte limit");
  });
  it("stops cancellation between bounded reads and retains no record results", async () => {
    const { manifest, parts } = await fixture();
    const controller = new AbortController();
    const original = parts[0].blob.slice.bind(parts[0].blob);
    const spy = vi
      .spyOn(parts[0].blob, "slice")
      .mockImplementation((...args) => {
        const result = original(...args);
        controller.abort(new Error("cancelled"));
        return result;
      });
    await expect(
      preflightFixture(asBlob(manifest), parts, caps, controller.signal),
    ).rejects.toThrow("cancelled");
    expect(spy).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });
});

it("preflights 10,000 synthetic records over 50 MiB in bounded frames", async () => {
  const manifest: Manifest = {
    format: "chesslens-backup-parts",
    version: 2,
    id,
    createdAt: date,
    volumes: [],
    totalBytes: 0,
    counts: { saved: 10000 },
    included: ["saved"],
    excluded: sections.filter((s) => s !== "saved"),
    consistency: {
      captureStartedAt: date,
      captureEndedAt: date,
      sources: [{ section: "saved", observedRevision: "fixture" }],
    },
  };
  const parts: { name: string; blob: Blob }[] = [];
  let buffers: Blob[] = [];
  let volumeBytes = 0;
  let frames: Manifest["volumes"][number]["frames"] = [];
  const flush = () => {
    const ordinal = parts.length + 1;
    const name = volumeName(id, ordinal);
    const blob = new Blob(buffers);
    manifest.volumes.push({ ordinal, name, bytes: blob.size, frames });
    manifest.totalBytes += blob.size;
    parts.push({ name, blob });
    buffers = [];
    frames = [];
    volumeBytes = 0;
  };
  let ordinal = 0;
  const payload = "x".repeat(6144);
  for (let i = 0; i < 10000; i += 30) {
    const values = Array.from({ length: Math.min(30, 10000 - i) }, (_, j) =>
      row(String(i + j).padStart(5, "0"), payload),
    );
    const f = await encodeFixtureFrame(id, ++ordinal, "saved", values);
    if (volumeBytes + f.blob.size > 32 * 1024 * 1024) flush();
    buffers.push(f.blob);
    frames.push({ ...f.descriptor, offset: volumeBytes });
    volumeBytes += f.blob.size;
  }
  flush();
  expect(manifest.totalBytes).toBeGreaterThan(50 * 1024 * 1024);
  expect(parts).toHaveLength(2);
  const whole = parts.map((p) => vi.spyOn(p.blob, "arrayBuffer"));
  const result = await preflightFixture(encodeFixtureManifest(manifest), parts);
  expect(result).toMatchObject({ frames: 334, recordsRead: 10000 });
  expect(result.maxReadBytes).toBeLessThan(200 * 1024);
  for (const spy of whole) expect(spy).not.toHaveBeenCalled();
  vi.restoreAllMocks();
}, 15000);
