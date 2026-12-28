import { build } from "esbuild";
import { expect, test } from "@playwright/test";

let bundle = "";
test.beforeAll(async () => {
  bundle = (
    await build({
      stdin: {
        contents:
          'export * from "./src/playStorage.ts"; export * from "./src/backupPlayEffectiveSourcePrototype.ts";',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});
test.beforeEach(async ({ page, context }) => {
  await context.route("**/__play-effective.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__play-effective.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Isolated effective Play fixture</title>",
    }),
  );
  await page.goto("/__play-effective.html");
});

test("effective Play observations match the live timed and untimed reader without writing", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const a = await import("/__play-effective.js");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play", 2);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("sessions", { keyPath: "id" });
        r.result.createObjectStore(a.PLAY_HISTORY_META);
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const timed = await a.savePlaySession({
      ...a.newPlaySession(undefined, "w", undefined, 180000, 2000),
      id: "a-timed",
    });
    const elapsed = await a.savePlaySession({
      ...a.newPlaySession(),
      id: "b-elapsed",
    });
    let stale = await a.savePlaySession({
      ...a.newPlaySession(),
      id: "c-stale",
    });
    await a.savePlaySession({ ...a.newPlaySession(), id: "d-absent" });
    const done = await a.savePlaySession({
      ...a.resignPlay(a.newPlaySession()),
      id: "e-finished",
    });
    const revision = await a.readPlayHistoryRevision();
    a.checkpointPlayClocks(timed, timed.clock.startedAt + 5000);
    const before = JSON.parse(
      localStorage.getItem(a.clockCheckpointKey(timed.id))!,
    );
    a.checkpointPlayClocks(timed, timed.clock.startedAt + 5000);
    const after = JSON.parse(
      localStorage.getItem(a.clockCheckpointKey(timed.id))!,
    );
    a.checkpointPlayClocks(elapsed, elapsed.createdAt + 8000);
    a.checkpointPlayClocks(stale, stale.createdAt + 2000);
    const sameRevision = revision === (await a.readPlayHistoryRevision());
    stale = await a.savePlaySession(
      a.advancePlay(stale, "e2e4", stale.createdAt + 2500),
    );
    // Completed games ignore even a malformed checkpoint, matching live reader.
    localStorage.setItem(a.clockCheckpointKey(done.id), "not valid json");
    const rawCheckpoint = localStorage.getItem(a.clockCheckpointKey(timed.id));
    const beforeRevision = await a.readPlayHistoryRevision();
    const oracle = await a.listPlaySessions();
    const matches = new Map(oracle.map((g) => [g.id, g]));
    const out: any[] = [];
    let reads = 0,
      writes = 0,
      wholeReads = 0;
    const get = Storage.prototype.getItem,
      set = Storage.prototype.setItem,
      all = IDBObjectStore.prototype.getAll;
    Storage.prototype.getItem = function (...args) {
      if (String(args[0]).startsWith("chesslens-play-clock-v1:")) reads++;
      return get.apply(this, args);
    };
    Storage.prototype.setItem = function (...args) {
      writes++;
      return set.apply(this, args);
    };
    IDBObjectStore.prototype.getAll = function (...args) {
      if (this.name === "sessions") wholeReads++;
      return all.apply(this, args);
    };
    let proof;
    try {
      proof = await a.observeEffectivePlaySource(
        db,
        localStorage,
        async (g, n) => {
          if (n !== new Blob([JSON.stringify(g)]).size)
            throw Error("effective bytes");
          out.push(g);
        },
      );
    } finally {
      Storage.prototype.getItem = get;
      Storage.prototype.setItem = set;
      IDBObjectStore.prototype.getAll = all;
    }
    const exact = out.every(
      (g) => JSON.stringify(g) === JSON.stringify(matches.get(g.id)),
    );
    // JSON property ordering is not semantic, but both live paths use same projection.
    const unchanged =
      rawCheckpoint === localStorage.getItem(a.clockCheckpointKey(timed.id)) &&
      beforeRevision === (await a.readPlayHistoryRevision());
    db.close();
    return {
      proof,
      reads,
      writes,
      wholeReads,
      exact,
      unchanged,
      sameRevision,
      tokenChanged:
        before.token !== after.token && /^[0-9a-f]{32}$/.test(after.token),
      sameClock: JSON.stringify(before.clock) === JSON.stringify(after.clock),
      timed: out[0].clock,
      elapsed: out[1].elapsedClock,
    };
  });
  expect(result).toMatchObject({
    proof: {
      scope: "effective-play-observation",
      portable: false,
      rawProof: { count: 5 },
      counts: { finished: 1, absent: 1, applied: 2, stale: 1 },
      checkpointReads: 8,
    },
    reads: 8,
    writes: 0,
    wholeReads: 0,
    exact: true,
    unchanged: true,
    sameRevision: true,
    tokenChanged: true,
    sameClock: true,
    timed: {
      initialMs: 180000,
      incrementMs: 2000,
      remaining: { w: 175000, b: 180000 },
      startedAt: null,
    },
    elapsed: { spent: { w: 8000, b: 0 }, startedAt: null },
  });
  console.log("effective clock observation", result.proof);
});

test("effective Play observation fails closed for legacy, invalid, inaccessible and changed checkpoints", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const a = await import("/__play-effective.js");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play", 2);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("sessions", { keyPath: "id" });
        r.result.createObjectStore(a.PLAY_HISTORY_META);
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const s = await a.savePlaySession({
      ...a.newPlaySession(undefined, "w", undefined, 180000, 2000),
      id: "timed",
    });
    const key = a.clockCheckpointKey(s.id),
      t = s.clock.startedAt;
    a.checkpointPlayClocks(s, t + 5000);
    const good = localStorage.getItem(key)!;
    const old = JSON.parse(good);
    delete old.token;
    localStorage.setItem(key, JSON.stringify(old));
    const sink = async () => {};
    const fails = async (f: () => Promise<unknown>, match: string) =>
      f().then(
        () => false,
        (e) => String(e).includes(match),
      );
    const capture = () => a.observeEffectivePlaySource(db, localStorage, sink);
    const legacy = await fails(capture, "unknown checkpoint");
    const legacyStillRead =
      (await a.getPlaySession(s.id)).clock.remaining.w === 175000;
    // Matched but increases remaining time beyond stored time: legacy reader
    // ignores it; observation must explicitly reject, not advertise a backup.
    const bad = JSON.parse(good);
    bad.clock.remaining.w = 180001;
    localStorage.setItem(key, JSON.stringify(bad));
    const invalid = await fails(capture, "matching checkpoint rejected");
    localStorage.setItem(key, "x".repeat(4097));
    const oversized = await fails(capture, "checkpoint size limit");
    localStorage.setItem(key, good);
    const inaccessible = await fails(
      () =>
        a.observeEffectivePlaySource(
          db,
          {
            getItem: () => {
              throw new DOMException("blocked", "SecurityError");
            },
          },
          sink,
        ),
      "SecurityError",
    );
    const quota = await fails(
      () =>
        a.observeEffectivePlaySource(db, localStorage, sink, {
          observationLimit: 1,
        }),
      "observation byte limit",
    );
    const byteCap = await fails(
      () =>
        a.observeEffectivePlaySource(db, localStorage, sink, {
          effectiveLimit: 1,
        }),
      "effective source byte limit",
    );
    const changed = await fails(
      () =>
        a.observeEffectivePlaySource(db, localStorage, async () => {
          a.checkpointPlayClocks(s, t + 6000);
        }),
      "checkpoint changed",
    );
    const late = await fails(
      () =>
        a.observeEffectivePlaySource(db, localStorage, sink, {
          flush: async () => {
            a.checkpointPlayClocks(s, t + 7000);
          },
        }),
      "checkpoint changed",
    );
    // Same token, changed bytes from nonparticipating fixture writer also reject.
    const sameToken = await fails(
      () =>
        a.observeEffectivePlaySource(db, localStorage, sink, {
          flush: async () => {
            const v = JSON.parse(localStorage.getItem(key)!);
            v.clock.remaining.w--;
            localStorage.setItem(key, JSON.stringify(v));
          },
        }),
      "checkpoint changed",
    );
    const removed = await fails(
      () =>
        a.observeEffectivePlaySource(db, localStorage, sink, {
          flush: async () => localStorage.removeItem(key),
        }),
      "checkpoint changed",
    );
    const absentChanged = await fails(
      () =>
        a.observeEffectivePlaySource(db, localStorage, sink, {
          flush: async () => a.checkpointPlayClocks(s, t + 8000),
        }),
      "checkpoint changed",
    );
    const rawChanged = await fails(
      () =>
        a.observeEffectivePlaySource(db, localStorage, sink, {
          flush: async () => a.renamePlaySession(s.id, "changed"),
        }),
      "changed revision",
    );
    const controller = new AbortController();
    const cancelled = await fails(
      () =>
        a.observeEffectivePlaySource(
          db,
          localStorage,
          async () => controller.abort(Error("cancelled")),
          { signal: controller.signal },
        ),
      "cancelled",
    );
    const sinkFailed = await fails(
      () =>
        a.observeEffectivePlaySource(db, localStorage, async () => {
          throw Error("sink failure");
        }),
      "sink failure",
    );
    db.close();
    return {
      legacy,
      legacyStillRead,
      invalid,
      oversized,
      inaccessible,
      quota,
      byteCap,
      changed,
      late,
      sameToken,
      absentChanged,
      removed,
      rawChanged,
      cancelled,
      sinkFailed,
    };
  });
  expect(result).toEqual({
    legacy: true,
    legacyStillRead: true,
    invalid: true,
    oversized: true,
    inaccessible: true,
    quota: true,
    byteCap: true,
    changed: true,
    late: true,
    sameToken: true,
    absentChanged: true,
    removed: true,
    rawChanged: true,
    cancelled: true,
    sinkFailed: true,
  });
});

test("another tab's same-revision clock-only checkpoint invalidates an observation before final scan", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await other.goto("/__play-effective.html");
  const seed = await page.evaluate(async () => {
    const a = await import("/__play-effective.js");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play", 2);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("sessions", { keyPath: "id" });
        r.result.createObjectStore(a.PLAY_HISTORY_META);
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const s = await a.savePlaySession({
      ...a.newPlaySession(undefined, "w", undefined, 180000, 2000),
      id: "cross-tab",
    });
    a.checkpointPlayClocks(s, s.clock.startedAt + 1000);
    const token = JSON.parse(
      localStorage.getItem(a.clockCheckpointKey(s.id))!,
    ).token;
    const revision = await a.readPlayHistoryRevision();
    (window as any).sourceDb = db;
    return { token, revision };
  });
  const pending = page.evaluate(async () => {
    const a = await import("/__play-effective.js");
    try {
      await a.observeEffectivePlaySource(
        (window as any).sourceDb,
        localStorage,
        async () => {},
        {
          flush: () =>
            new Promise<void>((resolve) => {
              (window as any).releaseObservation = resolve;
            }),
        },
      );
      return false;
    } catch (e) {
      return String(e).includes("checkpoint changed");
    } finally {
      (window as any).sourceDb.close();
    }
  });
  await page.waitForFunction(
    () => typeof (window as any).releaseObservation === "function",
  );
  const changed = await other.evaluate(async () => {
    const a = await import("/__play-effective.js");
    const s = await a.getPlaySession("cross-tab");
    a.checkpointPlayClocks(a.resumePlayClocks(s, 10000), 12000);
    return {
      token: JSON.parse(localStorage.getItem(a.clockCheckpointKey(s.id))!)
        .token,
      revision: await a.readPlayHistoryRevision(),
      time: (await a.getPlaySession(s.id)).clock.remaining.w,
    };
  });
  await page.evaluate(() => (window as any).releaseObservation());
  expect(await pending).toBe(true);
  expect(changed.revision).toBe(seed.revision);
  expect(changed.token).not.toBe(seed.token);
  expect(changed.time).toBe(177000);
  await other.close();
});
