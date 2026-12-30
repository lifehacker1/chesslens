import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { buildChampionshipPack, championshipPacks } from "./championshipPack";
import {
  beginRehearsal,
  commitRehearsalDecision,
  emptyRehearsal,
  isRehearsalPack,
  isRehearsalProgress,
  loadRehearsal,
  mergeRehearsalForRestore,
  rehearsalPositions,
  rehearsalProgressKey,
  rehearsalSummary,
  saveRehearsal,
  startRehearsalDecision,
  type RehearsalRecord,
} from "./championshipRehearsalModel";

const pack = "havana-1921-game-10-v1";
const tal = "moscow-1960-game-6-v1";
function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}
function completed() {
  let record = beginRehearsal(emptyRehearsal(), 90_000);
  for (const [i, point] of rehearsalPositions(pack).entries()) {
    const now = i * 200_000;
    record = startRehearsalDecision(record, now);
    const uci =
      i === 1
        ? new Chess(point.fen)
            .moves({ verbose: true })
            .find((m) => m.lan !== point.uci)!.lan
        : point.uci;
    record = commitRehearsalDecision(
      pack,
      record,
      now + (i === 2 ? 90_000 : 1500),
      uci,
    );
  }
  return record;
}

describe("Connected championship rehearsal", () => {
  it("uses exact chronological checkpoint FEN and moves of both complete phase packs only", () => {
    const supported = championshipPacks.filter((p) => isRehearsalPack(p.id));
    expect(supported.map((p) => p.id)).toEqual([pack, tal]);
    for (const p of supported) {
      if (!isRehearsalPack(p.id)) throw Error();
      const checkpoints = buildChampionshipPack(p.id).checkpoints;
      expect(rehearsalPositions(p.id)).toEqual(
        checkpoints.map(({ id, fen, uci }) => ({ id, fen, uci })),
      );
      expect([...new Set(checkpoints.map((c) => c.phase))]).toEqual([
        "Opening",
        "Middlegame",
        "Endgame",
      ]);
    }
  });

  it("commits one legal move, treats expiry as timeout, and never starts the next clock", () => {
    let record = beginRehearsal(emptyRehearsal(), 90_000);
    expect(record.active?.startedAt).toBeNull();
    expect(() => commitRehearsalDecision(pack, record, 1, "c7c5")).toThrow();
    record = startRehearsalDecision(record, 100);
    expect(() => startRehearsalDecision(record, 200)).toThrow();
    expect(() => commitRehearsalDecision(pack, record, 101, "a1a8")).toThrow();
    expect(() => commitRehearsalDecision(pack, record, 101, null)).toThrow();
    expect(() => commitRehearsalDecision(pack, record, 99, "c7c5")).toThrow();
    record = commitRehearsalDecision(pack, record, 90_100, "c7c5");
    expect(record.active).toEqual({
      duration: 90_000,
      startedAt: null,
      answers: [
        {
          checkpointId: "the-pawn-break",
          startedAt: 100,
          elapsedMs: 90_000,
          uci: null,
        },
      ],
    });
    expect(() => startRehearsalDecision(record, 90_099)).toThrow();
    expect(() => rehearsalSummary(pack, record.active!)).toThrow();
  });

  it("separates recorded matches, different legal moves, and timeouts only after completion", () => {
    const record = completed();
    expect(record.active).toBeNull();
    expect(isRehearsalProgress({ [pack]: record })).toBe(true);
    expect(rehearsalSummary(pack, record.last!)).toMatchObject({
      matches: 4,
      different: 1,
      timeouts: 1,
    });
    const restart = beginRehearsal(record, 180_000);
    expect(restart.last).toEqual(record.last);
    expect(() => startRehearsalDecision(restart, 1)).toThrow();
    expect(() => beginRehearsal(restart, 90_000)).toThrow();
  });

  it("rejects malformed records without reading them as an empty history", () => {
    const record = completed();
    const invalid = [
      { bogus: record },
      { [pack]: { ...record, extra: "unexpected" } },
      {
        [pack]: {
          ...record,
          last: { ...record.last, answers: record.last!.answers.slice(0, 5) },
        },
      },
      {
        [pack]: {
          ...record,
          last: {
            ...record.last,
            answers: record.last!.answers.map((a, i) =>
              i === 0 ? { ...a, uci: "a1a8" } : a,
            ),
          },
        },
      },
      {
        [pack]: {
          ...record,
          last: {
            ...record.last,
            answers: record.last!.answers.map((a, i) =>
              i === 1 ? { ...a, startedAt: 0 } : a,
            ),
          },
        },
      },
      {
        [pack]: {
          ...record,
          last: {
            ...record.last,
            answers: record.last!.answers.map((a, i) =>
              i === 2 ? { ...a, elapsedMs: 89999 } : a,
            ),
          },
        },
      },
      { [pack]: { ...record, last: { ...record.last, duration: 120_000 } } },
    ];
    for (const value of invalid) expect(isRehearsalProgress(value)).toBe(false);
    const storage = memoryStorage();
    storage.setItem(rehearsalProgressKey, JSON.stringify(invalid[0]));
    expect(() => loadRehearsal(storage, pack)).toThrow();
    expect(() =>
      saveRehearsal(storage, pack, emptyRehearsal(), record),
    ).toThrow();
    expect(storage.getItem(rehearsalProgressKey)).toEqual(
      JSON.stringify(invalid[0]),
    );
  });

  it("preserves previous complete results and detects observed same-pack changes", () => {
    const storage = memoryStorage();
    const record = completed(),
      empty = emptyRehearsal();
    saveRehearsal(storage, pack, empty, record);
    const other = startRehearsalDecision(beginRehearsal(empty, 180_000), 300);
    saveRehearsal(storage, tal, empty, other);
    expect(loadRehearsal(storage, pack)).toEqual(record);
    expect(() => saveRehearsal(storage, pack, empty, empty)).toThrow();
    const restart = beginRehearsal(record, 90_000);
    saveRehearsal(storage, pack, record, restart);
    expect(loadRehearsal(storage, pack).last).toEqual(record.last);
    expect(loadRehearsal(storage, tal)).toEqual(other);
    const before = storage.getItem(rehearsalProgressKey);
    const failed = {
      ...storage,
      setItem() {
        throw Error("quota");
      },
    };
    expect(() =>
      saveRehearsal(failed, pack, restart, { ...restart, active: null }),
    ).toThrow("quota");
    expect(storage.getItem(rehearsalProgressKey)).toEqual(before);
  });

  it("restores missing packs without replacing local active or completed evidence", () => {
    const storage = memoryStorage();
    const record = completed(),
      empty = emptyRehearsal();
    const local = beginRehearsal(record, 180_000);
    saveRehearsal(storage, pack, empty, local);
    const other: RehearsalRecord = beginRehearsal(empty, 90_000);
    mergeRehearsalForRestore(
      storage,
      JSON.stringify({ [pack]: record, [tal]: other }),
    );
    expect(loadRehearsal(storage, pack)).toEqual(local);
    expect(loadRehearsal(storage, tal)).toEqual(other);
    expect(() => mergeRehearsalForRestore(storage, '{"unknown":{}}')).toThrow();
  });
});
