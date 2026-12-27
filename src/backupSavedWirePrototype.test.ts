import { expect, it } from "vitest";
import { defaultOptions } from "./engine";
import { canonicalPgn } from "./reviewStorage";
import { validateSavedSourceRecord } from "./backupSavedSourcePrototype";
import { decodeSavedWireFrame } from "./backupSavedWirePrototype";

const id = "ea10f610-bcc9-4df5-9a06-88d9d4d90148";
function game(i = 0) {
  const pgn = '[White "Synthetic ' + i + '"]\n[Black "Opponent"]\n\n1. e4 e5 *';
  const key = canonicalPgn(pgn);
  return validateSavedSourceRecord(key, {
    id: key,
    name: "అనంద్ ♞",
    collections: ["a"],
    downloadOnly: true,
    session: {
      version: 1,
      pgn,
      ply: 2,
      flipped: true,
      view: "review",
      source: "pgn",
      options: { ...defaultOptions, cpuMode: "single" },
      evaluations: { 0: { cp: 7, depth: 12, best: "e2e4", pv: ["e2e4"] } },
      running: false,
      updatedAt: 123,
      branch: null,
      branchMove: null,
      branchCaptures: null,
      betterMovesOpen: false,
      filters: { speed: "all", result: "all", search: "" },
    },
  }).game;
}
const envelope = (records: unknown[]) =>
  JSON.stringify({
    schema: "chesslens-saved-wire-prototype-1",
    id,
    ordinal: 1,
    section: "saved",
    records,
  });
async function decode(
  text: string | Uint8Array<ArrayBuffer>,
  records = 1,
  previous: string | null = null,
  overrides = {},
) {
  const frame = new Blob([text]);
  const sha256 = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await frame.arrayBuffer()),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  return decodeSavedWireFrame(
    frame,
    { ordinal: 1, bytes: frame.size, records, sha256, ...overrides },
    id,
    1,
    previous,
  );
}
it("round trips actual normalized Saved data and full canonical PGN identities", async () => {
  const games = [game(0), game(1)].sort((a, b) => (a.id < b.id ? -1 : 1));
  expect(await decode(envelope(games), 2)).toEqual({
    games: JSON.parse(JSON.stringify(games)),
    lastKey: games[1].id,
  });
  expect(await decode(envelope([games[1]]), 1, games[0].id)).toMatchObject({
    lastKey: games[1].id,
  });
});
it("rejects rehashed duplicate and descending full identities, including across frames", async () => {
  const games = [game(0), game(1)].sort((a, b) => (a.id < b.id ? -1 : 1));
  await expect(decode(envelope([games[0], games[0]]), 2)).rejects.toThrow(
    "order or duplicate",
  );
  await expect(decode(envelope([...games].reverse()), 2)).rejects.toThrow(
    "order or duplicate",
  );
  await expect(decode(envelope([games[0]]), 1, games[0].id)).rejects.toThrow(
    "order or duplicate",
  );
});
it.each([
  [
    "running",
    (g: ReturnType<typeof game>) => {
      g.session.running = true;
    },
  ],
  [
    "missing default",
    (g: ReturnType<typeof game>) => {
      delete g.collections;
    },
  ],
  [
    "wrong identity",
    (g: ReturnType<typeof game>) => {
      g.id = "forged";
    },
  ],
  [
    "clamped ply",
    (g: ReturnType<typeof game>) => {
      g.session.ply = 999;
    },
  ],
] as const)(
  "does not silently normalize a wire record: %s",
  async (_label, mutate) => {
    const g = game();
    mutate(g);
    await expect(decode(envelope([g]))).rejects.toThrow();
  },
);
it("rejects synthetic or foreign envelopes, altered spelling and duplicate fields even with valid hashes", async () => {
  const text = envelope([game()]);
  for (const bad of [
    text.replace("chesslens-saved-wire-prototype-1", "fixture"),
    text.replace('"section":"saved"', '"section":"play"'),
    text.replace(id, "776851ef-9c9c-467a-98d9-9939d94948d4"),
    text.replace('"ordinal":1', '"ordinal":1,"ordinal":1'),
    text.replace('"ply":2', '"ply":2,"ply":2'),
    text.replace('"ordinal":1', '"ordinal":1.0'),
    text + " ",
  ])
    await expect(decode(bad)).rejects.toThrow();
});
it("checks descriptor length, count, exact bytes and digest before acceptance", async () => {
  const text = envelope([game()]);
  await expect(decode(text, 1, null, { bytes: 1 })).rejects.toThrow(
    "descriptor",
  );
  await expect(
    decode(text, 1, null, { sha256: "0".repeat(64) }),
  ).rejects.toThrow("frame digest");
  await expect(decode(text, 2)).rejects.toThrow("frame records");
  await expect(
    decode(
      new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode(text)]),
    ),
  ).rejects.toThrow("BOM");
  await expect(decode(new Uint8Array([0xff]))).rejects.toThrow("UTF-8 or JSON");
});
it("checks the exact UTF-8 envelope limit before reading and aborts without a read", async () => {
  const frame = new Blob([envelope([game()])]);
  const sha256 = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await frame.arrayBuffer()),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  const d = { ordinal: 1, bytes: frame.size, records: 1, sha256 };
  let reads = 0;
  const original = frame.arrayBuffer.bind(frame);
  frame.arrayBuffer = () => {
    reads++;
    return original();
  };
  await expect(
    decodeSavedWireFrame(frame, d, id, 1, null, { frameBytes: frame.size - 1 }),
  ).rejects.toThrow("descriptor");
  const controller = new AbortController();
  controller.abort(Error("fixture abort"));
  await expect(
    decodeSavedWireFrame(frame, d, id, 1, null, { signal: controller.signal }),
  ).rejects.toThrow("fixture abort");
  expect(reads).toBe(0);
  await expect(
    decodeSavedWireFrame(frame, d, id, 1, null, { frameBytes: frame.size }),
  ).resolves.toMatchObject({ lastKey: game().id });
  expect(reads).toBe(1);
});
