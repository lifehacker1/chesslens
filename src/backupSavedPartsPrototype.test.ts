import { expect, it } from "vitest";
import { defaultOptions } from "./engine";
import { canonicalPgn } from "./reviewStorage";
import { validateSavedSourceRecord } from "./backupSavedSourcePrototype";
import {
  sections,
  volumeName,
  type VolumeDescriptor,
} from "./backupPartsPrototype";
import {
  encodeSavedPartsManifest,
  preflightSavedParts,
  type SavedPartsManifest,
} from "./backupSavedPartsPrototype";

const id = "ea10f610-bcc9-4df5-9a06-88d9d4d90148";
const date = "2026-12-27T00:00:00.000Z";
function game(i: number) {
  const pgn = '[White "Synthetic ' + i + '"]\n[Black "Opponent"]\n\n1. e4 e5 *';
  const key = canonicalPgn(pgn);
  return validateSavedSourceRecord(key, {
    id: key,
    name: "Synthetic ♞ " + i,
    collections: ["fixture"],
    downloadOnly: false,
    session: {
      version: 1,
      pgn,
      ply: 2,
      flipped: false,
      view: "review",
      source: "pgn",
      options: { ...defaultOptions, cpuMode: "single" },
      evaluations: {},
      running: false,
      updatedAt: i,
      branch: null,
      branchMove: null,
      branchCaptures: null,
      betterMovesOpen: false,
      filters: { speed: "all", result: "all", search: "" },
    },
  }).game;
}
async function fixture(indices = [0, 1, 2]) {
  const volumes: VolumeDescriptor[] = [];
  const parts: { name: string; blob: Blob }[] = [];
  let maxRead = 0,
    wholeReads = 0,
    slices = 0;
  // First volume contains two frames, second contains one.
  let frames: VolumeDescriptor["frames"] = [],
    blobs: Blob[] = [],
    size = 0,
    totalBytes = 0;
  for (let i = 0; i < indices.length; i++) {
    const blob = new Blob([
      JSON.stringify({
        schema: "chesslens-saved-wire-prototype-1",
        id,
        ordinal: i + 1,
        section: "saved",
        records: [game(indices[i])],
      }),
    ]);
    const sha256 = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
      ),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
    frames.push({
      ordinal: i + 1,
      section: "saved",
      offset: size,
      bytes: blob.size,
      records: 1,
      sha256,
    });
    blobs.push(blob);
    size += blob.size;
    totalBytes += blob.size;
    if (i % 2 === 1 || i === indices.length - 1) {
      const original = new Blob(blobs);
      const name = volumeName(id, volumes.length + 1);
      const slice = original.slice.bind(original);
      original.slice = (start, end, type) => {
        slices++;
        const f = slice(start, end, type);
        maxRead = Math.max(maxRead, f.size);
        return f;
      };
      original.arrayBuffer = async () => {
        wholeReads++;
        throw Error("whole-volume read");
      };
      volumes.push({ ordinal: volumes.length + 1, name, bytes: size, frames });
      parts.push({ name, blob: original });
      frames = [];
      blobs = [];
      size = 0;
    }
  }
  const manifest: SavedPartsManifest = {
    format: "chesslens-saved-parts-prototype-1",
    version: 1,
    id,
    createdAt: date,
    volumes,
    totalBytes,
    counts: { saved: indices.length },
    included: ["saved"],
    excluded: sections.filter((s) => s !== "saved"),
    consistency: {
      captureStartedAt: date,
      captureEndedAt: date,
      sources: [{ section: "saved", observedRevision: "a".repeat(32) }],
    },
  };
  return { manifest, parts, stats: () => ({ maxRead, wholeReads, slices }) };
}
const json = (value: unknown) => new Blob([JSON.stringify(value)]);
it("admits files in any selection order; reads only exact hashed frame slices", async () => {
  const f = await fixture();
  const m = encodeSavedPartsManifest(f.manifest);
  const result = await preflightSavedParts(m, [...f.parts].reverse());
  expect(result).toEqual({
    manifest: f.manifest,
    recordsRead: 3,
    frames: 3,
    maxReadBytes: f.stats().maxRead,
  });
  expect(f.stats()).toMatchObject({ wholeReads: 0, slices: 3 });
  expect(f.stats().maxRead).toBeLessThan(f.parts[0].blob.size);
});
it("rejects descriptor/part admission failures before any frame read", async () => {
  const f = await fixture();
  const valid = encodeSavedPartsManifest(f.manifest);
  for (const parts of [
    f.parts.slice(0, 1),
    [...f.parts, f.parts[0]],
    [f.parts[0], f.parts[0]],
    [f.parts[0], { name: "foreign.clbpart", blob: f.parts[1].blob }],
    [f.parts[0], { name: f.parts[1].name, blob: new Blob(["wrong size"]) }],
  ])
    await expect(preflightSavedParts(valid, parts)).rejects.toThrow();
  const variants = [
    { ...f.manifest, format: "chesslens-backup-parts", version: 2 },
    { ...f.manifest, version: 2 },
    {
      ...f.manifest,
      included: ["play"],
      excluded: sections.filter((s) => s !== "play"),
      counts: { play: 3 },
      consistency: {
        ...f.manifest.consistency,
        sources: [{ section: "play", observedRevision: "a".repeat(32) }],
      },
      volumes: f.manifest.volumes.map((v) => ({
        ...v,
        frames: v.frames.map((d) => ({ ...d, section: "play" })),
      })),
    },
    { ...f.manifest, createdAt: "2026-12-26T00:00:00.000Z" },
    { ...f.manifest, unknown: true },
    { ...f.manifest, counts: { saved: 2 } },
    { ...f.manifest, totalBytes: f.manifest.totalBytes + 1 },
    {
      ...f.manifest,
      consistency: {
        ...f.manifest.consistency,
        sources: [
          { section: "saved", observedRevision: "not-a-real-revision" },
        ],
      },
    },
    { ...f.manifest, volumes: [...f.manifest.volumes].reverse() },
    {
      ...f.manifest,
      volumes: [
        { ...f.manifest.volumes[0], name: "../escape.clbpart" },
        f.manifest.volumes[1],
      ],
    },
    {
      ...f.manifest,
      volumes: [
        {
          ...f.manifest.volumes[0],
          frames: [
            { ...f.manifest.volumes[0].frames[0], offset: 1 },
            f.manifest.volumes[0].frames[1],
          ],
        },
        f.manifest.volumes[1],
      ],
    },
  ];
  for (const m of variants)
    await expect(preflightSavedParts(json(m), f.parts)).rejects.toThrow();
  const text = await valid.text();
  await expect(
    preflightSavedParts(
      new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), valid]),
      f.parts,
    ),
  ).rejects.toThrow("manifest BOM");
  await expect(
    preflightSavedParts(new Blob([new Uint8Array([0xff])]), f.parts),
  ).rejects.toThrow("manifest UTF-8 or JSON");
  await expect(
    preflightSavedParts(
      new Blob([text.replace('"version":1', '"version":1,"version":1')]),
      f.parts,
    ),
  ).rejects.toThrow("noncanonical manifest");
  await expect(
    preflightSavedParts(valid, f.parts, {
      limits: { total: f.manifest.totalBytes - 1 },
    }),
  ).rejects.toThrow();
  await expect(
    preflightSavedParts(valid, f.parts, { limits: { frame: 1 } }),
  ).rejects.toThrow();
  await expect(
    preflightSavedParts(valid, f.parts, { limits: { volume: 1 } }),
  ).rejects.toThrow();
  await expect(
    preflightSavedParts(valid, f.parts, {
      limits: { manifest: valid.size - 1 },
    }),
  ).rejects.toThrow("manifest byte limit");
  expect(f.stats()).toMatchObject({ wholeReads: 0, slices: 0 });
});
it("rejects wrong-sized, rehashed identity and reordered records across parts", async () => {
  const f = await fixture([0, 1, 0]);
  await expect(
    preflightSavedParts(encodeSavedPartsManifest(f.manifest), f.parts),
  ).rejects.toThrow("order or duplicate");
  const reversed = await fixture([0, 2, 1]);
  await expect(
    preflightSavedParts(
      encodeSavedPartsManifest(reversed.manifest),
      reversed.parts,
    ),
  ).rejects.toThrow("order or duplicate");
  const valid = await fixture();
  const bad = new Blob(["x".repeat(valid.parts[1].blob.size)]);
  await expect(
    preflightSavedParts(encodeSavedPartsManifest(valid.manifest), [
      valid.parts[0],
      { name: valid.parts[1].name, blob: bad },
    ]),
  ).rejects.toThrow("frame digest");
});
it("cancellation stops processing and never reads another frame", async () => {
  const f = await fixture();
  const controller = new AbortController();
  const slice = f.parts[0].blob.slice.bind(f.parts[0].blob);
  f.parts[0].blob.slice = (a, b, c) => {
    const frame = slice(a, b, c);
    const read = frame.arrayBuffer.bind(frame);
    frame.arrayBuffer = async () => {
      const data = await read();
      controller.abort(Error("fixture cancelled"));
      return data;
    };
    return frame;
  };
  await expect(
    preflightSavedParts(encodeSavedPartsManifest(f.manifest), f.parts, {
      signal: controller.signal,
    }),
  ).rejects.toThrow("fixture cancelled");
  expect(f.stats()).toMatchObject({ slices: 1, wholeReads: 0 });
});
