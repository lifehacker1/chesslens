import { build } from "esbuild";
import { expect, test } from "@playwright/test";

let bundle = "";
test.beforeAll(async () => {
  bundle = (
    await build({
      stdin: {
        contents:
          'export * from "./src/playStorage.ts"; export * from "./src/backupPlaySourcePrototype.ts"; export { Chess } from "chess.js";',
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "esm",
      write: false,
    })
  ).outputFiles[0].text;
});
test.beforeEach(async ({ page, context }) => {
  await context.route("**/__play-source.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__play-source.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Isolated raw Play fixture</title>",
    }),
  );
  await page.goto("/__play-source.html");
});

test("bounded raw Play source matches real writer across all lesson kinds, clocks and results", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const a = await import("/__play-source.js");
    const first = await a.savePlaySession({
      ...a.newPlaySession(),
      id: "000-legacy",
    });
    const legacyDb = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play", 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const legacyRejected = await a
      .captureRawPlaySource(legacyDb, async () => {})
      .then(
        () => false,
        (e) => String(e).includes("unsupported database layout"),
      );
    legacyDb.close();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play", 2);
      r.onupgradeneeded = () => r.result.createObjectStore(a.PLAY_HISTORY_META);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(Error("fixture upgrade blocked"));
    });
    const missing = await a
      .captureRawPlaySource(db, async () => {})
      .then(
        () => false,
        () => true,
      );
    const pgn = "1. e4 e5 2. Nf3 Nc6 *";
    const board = new a.Chess();
    board.move("e4");
    board.move("e5");
    const fen = board.fen();
    const sources = [
      {
        kind: "review",
        label: "Review",
        pgn,
        ply: 2,
        branch: fen,
        betterMovesOpen: true,
        alternativeCursor: { best: "g1f3", step: 1 },
      },
      {
        kind: "opening",
        label: "Opening",
        openingId: "italian",
        mode: "drill",
        ply: 2,
        side: "w",
        deviationUci: "g1f3",
        hint: false,
      },
      {
        kind: "coach",
        label: "Coach",
        pgn,
        ply: 2,
        comparing: true,
        line: "engine",
        step: 1,
        fromReview: true,
      },
      { kind: "puzzle", label: "Puzzle", puzzleId: "fixture", fen },
      {
        kind: "master-game",
        label: "Master",
        gameId: "sample",
        pointIdx: 2,
        replayPly: 2,
        origin: "practice",
        solved: true,
        revealed: false,
        hintShown: true,
      },
      {
        kind: "championship",
        label: "Championship",
        packId: "sample",
        checkpointId: "sample",
      },
      { kind: "middlegame", label: "Middle", lessonId: "sample", fen },
      { kind: "endgame", label: "Ending", lessonId: "sample", fen },
    ];
    const count = 65;
    for (let i = 1; i < count; i++) {
      const source = i % 9 === 0 ? undefined : sources[(i - 1) % 8];
      const timed = i % 2 === 0;
      let s = {
        ...a.newPlaySession(
          source ? fen : undefined,
          i % 3 === 0 ? "b" : "w",
          undefined,
          timed ? 180000 : undefined,
          timed ? 2000 : undefined,
          "club",
          source
            ? { practiceSource: source, priorMoves: ["e2e4", "e7e5"] }
            : undefined,
        ),
        id: String(i).padStart(3, "0"),
        title: "Fixture ♟ " + i,
      };
      const t = s.clock?.startedAt ?? s.createdAt;
      s = a.advancePlay(s, source ? "g1f3" : "e2e4", t + 1000);
      if (i % 5 === 0) s = a.resignPlay(s, t + 1500);
      else if (i % 5 === 1) s = a.drawPlay(s, t + 1500);
      else if (i % 5 === 2 && timed)
        s = a.settlePlayTimeout(
          s,
          (s.clock.startedAt ?? t) + s.clock.remaining.b + 1,
        );
      else if (i % 5 === 3)
        s = { ...a.pausePlayClocks(s, t + 1500), status: "abandoned" };
      await a.savePlaySession(s);
    }
    const readRaw = () =>
      new Promise<any[]>((resolve, reject) => {
        const tx = db.transaction("sessions", "readonly"),
          req = tx.objectStore("sessions").getAll();
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = () => reject(tx.error);
      });
    const raw = await readRaw();
    let cursorReads = 0,
      wholeReads = 0,
      wrongMode = 0;
    const cursor = IDBObjectStore.prototype.openCursor,
      all = IDBObjectStore.prototype.getAll;
    IDBObjectStore.prototype.openCursor = function (...args) {
      if (this.name === "sessions") {
        cursorReads++;
        if (
          this.transaction.mode !== "readonly" ||
          !this.transaction.objectStoreNames.contains(a.PLAY_HISTORY_META)
        )
          wrongMode++;
      }
      return cursor.apply(this, args);
    };
    IDBObjectStore.prototype.getAll = function (...args) {
      if (this.name === "sessions") wholeReads++;
      return all.apply(this, args);
    };
    const out: any[] = [];
    let proof;
    try {
      proof = await a.captureRawPlaySource(db, async (g, n) => {
        if (n !== new Blob([JSON.stringify(g)]).size) throw Error("bytes");
        out.push(g);
      });
      await a.verifyRawPlaySourceEnd(db, proof.revision, proof.lastKey);
    } finally {
      IDBObjectStore.prototype.openCursor = cursor;
      IDBObjectStore.prototype.getAll = all;
    }
    // A same-session checkpoint must change the effective clock but not raw proof.
    const effective = await a.getPlaySession(first.id);
    a.checkpointPlayClocks(a.resumePlayClocks(effective, 10000), 12000);
    const changed = await a.getPlaySession(first.id);
    await a.verifyRawPlaySourceEnd(db, proof.revision, proof.lastKey);
    const clockChanged = JSON.stringify(effective) !== JSON.stringify(changed);
    const stillRaw = JSON.stringify(await readRaw()) === JSON.stringify(raw);
    db.close();
    return {
      missing,
      legacyRejected,
      proof,
      cursorReads,
      wholeReads,
      wrongMode,
      exact: JSON.stringify(out) === JSON.stringify(raw),
      clockChanged,
      stillRaw,
      kinds: [
        ...new Set(
          out.flatMap((g) => (g.practiceSource ? [g.practiceSource.kind] : [])),
        ),
      ].sort(),
      statuses: [...new Set(out.map((g) => g.status))].sort(),
    };
  });
  expect(result).toMatchObject({
    missing: true,
    legacyRejected: true,
    proof: { scope: "raw-idb-play", count: 65, lastKey: "064" },
    cursorReads: 67,
    wholeReads: 0,
    wrongMode: 0,
    exact: true,
    clockChanged: true,
    stillRaw: true,
    kinds: [
      "championship",
      "coach",
      "endgame",
      "master-game",
      "middlegame",
      "opening",
      "puzzle",
      "review",
    ],
    statuses: ["abandoned", "completed", "in-progress"],
  });
  expect(result.proof.totalBytes).toBeGreaterThan(0);
  console.log("raw Play proof", result.proof);
});

test("raw Play source rejects mutation, malformed rows, cancellation, sinks, and unsupported layout", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const a = await import("/__play-source.js");
    await a.savePlaySession({ ...a.newPlaySession(), id: "a" });
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play", 2);
      r.onupgradeneeded = () => r.result.createObjectStore(a.PLAY_HISTORY_META);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    let second = await a.savePlaySession({ ...a.newPlaySession(), id: "b" });
    const fails = async (f: () => Promise<unknown>, match: string) =>
      f().then(
        () => false,
        (e) => String(e).includes(match),
      );
    const sink = async () => {};
    const rename = await fails(
      () =>
        a.captureRawPlaySource(db, async () => {
          await a.renamePlaySession("a", "Renamed");
        }),
      "changed revision",
    );
    const save = await fails(
      () =>
        a.captureRawPlaySource(db, async () => {
          second = await a.savePlaySession(a.advancePlay(second, "e2e4"));
        }),
      "changed revision",
    );
    const deletion = await fails(
      () =>
        a.captureRawPlaySource(db, async () => {
          await a.deletePlaySession("b");
        }),
      "changed revision",
    );
    // Last consumer mutation also invalidates EOF, even when remaining count is zero.
    const last = await fails(
      () =>
        a.captureRawPlaySource(db, async () => {
          await a.renamePlaySession("a", "Last");
        }),
      "changed revision",
    );
    const finalProof = await a.captureRawPlaySource(db, sink);
    await a.savePlaySession({ ...a.newPlaySession(), id: "0" }); // insertion before last key
    const late = await fails(
      () =>
        a.verifyRawPlaySourceEnd(db, finalProof.revision, finalProof.lastKey),
      "changed revision",
    );
    const controller = new AbortController();
    let consumed = 0;
    const cancel = await fails(
      () =>
        a.captureRawPlaySource(
          db,
          async () => {
            consumed++;
            controller.abort(Error("cancelled"));
          },
          { signal: controller.signal },
        ),
      "cancelled",
    );
    const sinkFailure = await fails(
      () =>
        a.captureRawPlaySource(db, async () => {
          throw Error("recipient failed");
        }),
      "recipient failed",
    );
    const recordCap = await fails(
      () => a.captureRawPlaySource(db, sink, { recordLimit: 1 }),
      "record count limit",
    );
    const byteCap = await fails(
      () => a.captureRawPlaySource(db, sink, { limit: 80 }),
      "record byte limit",
    );
    const sourceCap = await fails(
      () => a.captureRawPlaySource(db, sink, { sourceLimit: 80 }),
      "source byte limit",
    );
    // Inject only synthetic corruption through nonparticipating fixture writer.
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(a.PLAY_HISTORY_META, "readwrite");
      tx.objectStore(a.PLAY_HISTORY_META).put(
        { kind: a.PLAY_HISTORY_REVISION, token: "invalid" },
        a.PLAY_HISTORY_REVISION,
      );
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    const badMarker = await fails(
      () => a.captureRawPlaySource(db, sink),
      "missing or changed revision",
    );
    await a.renamePlaySession("a", "Regenerated fixture marker");
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("sessions", "readwrite");
      tx.objectStore("sessions").put({ ...a.newPlaySession(), id: 123 });
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    const numericKey = await fails(
      () => a.captureRawPlaySource(db, sink),
      "invalid cursor key",
    );
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("sessions", "readwrite");
      tx.objectStore("sessions").delete(123);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("sessions", "readwrite");
      tx.objectStore("sessions").put({
        ...a.newPlaySession(),
        id: "malformed",
        moves: ["e2e5"],
      });
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    const malformed = await a.captureRawPlaySource(db, sink).then(
      () => false,
      () => true,
    );
    await a.deletePlaySession("malformed");
    await a.deletePlaySession("a");
    await a.deletePlaySession("0");
    const empty = await a.captureRawPlaySource(db, sink);
    await a.verifyRawPlaySourceEnd(db, empty.revision, empty.lastKey);
    db.close();
    const closed = await a.captureRawPlaySource(db, sink).then(
      () => false,
      () => true,
    );
    const other = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("wrong-play-db", 2);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("sessions", { keyPath: "id" });
        r.result.createObjectStore(a.PLAY_HISTORY_META);
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const layout = await fails(
      () => a.captureRawPlaySource(other, sink),
      "unsupported database layout",
    );
    other.close();
    return {
      rename,
      save,
      deletion,
      last,
      late,
      cancel,
      consumed,
      sinkFailure,
      recordCap,
      byteCap,
      sourceCap,
      malformed,
      badMarker,
      numericKey,
      empty: empty.count,
      closed,
      layout,
    };
  });
  expect(result).toEqual({
    rename: true,
    save: true,
    deletion: true,
    last: true,
    late: true,
    cancel: true,
    consumed: 1,
    sinkFailure: true,
    recordCap: true,
    byteCap: true,
    sourceCap: true,
    malformed: true,
    badMarker: true,
    numericKey: true,
    empty: 0,
    closed: true,
    layout: true,
  });
});

test("raw Play source scans 1,000 committed short games in canonical order with bounded rows", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const a = await import("/__play-source.js");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("chesslens-play", 2);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("sessions", { keyPath: "id" });
        r.result.createObjectStore(a.PLAY_HISTORY_META);
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const hashes = new Map<string, string>();
    const hash = async (s: unknown) =>
      Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(JSON.stringify(s)),
          ),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
    // Reverse insertion makes cursor order meaningful. Real writer, short games.
    for (let i = 999; i >= 0; i--) {
      const timed = i % 2 === 0;
      let s = {
        ...a.newPlaySession(
          undefined,
          "w",
          undefined,
          timed ? 180000 : undefined,
          timed ? 2000 : undefined,
        ),
        id: "fixture-" + String(i).padStart(4, "0"),
      };
      const start = s.clock?.startedAt ?? s.createdAt;
      for (const [j, m] of ["e2e4", "e7e5", "g1f3", "b8c6"].entries())
        s = a.advancePlay(s, m, start + (j + 1) * 250);
      s = a.pausePlayClocks(s, start + 1500);
      const saved = await a.savePlaySession(s);
      hashes.set(saved.id, await hash(saved));
    }
    let delivered = 0,
      wholeReads = 0,
      cursorReads = 0,
      wrongMode = 0;
    const all = IDBObjectStore.prototype.getAll,
      cur = IDBObjectStore.prototype.openCursor;
    IDBObjectStore.prototype.getAll = function (...args) {
      if (this.name === "sessions") wholeReads++;
      return all.apply(this, args);
    };
    IDBObjectStore.prototype.openCursor = function (...args) {
      if (this.name === "sessions") {
        cursorReads++;
        if (
          this.transaction.mode !== "readonly" ||
          !this.transaction.objectStoreNames.contains(a.PLAY_HISTORY_META)
        )
          wrongMode++;
      }
      return cur.apply(this, args);
    };
    const start = performance.now();
    try {
      const proof = await a.captureRawPlaySource(db, async (g) => {
        const key = "fixture-" + String(delivered).padStart(4, "0");
        if (g.id !== key || (await hash(g)) !== hashes.get(key))
          throw Error("Raw source mismatch");
        delivered++;
      });
      return {
        proof,
        delivered,
        cursorReads,
        wholeReads,
        wrongMode,
        ms: Math.round(performance.now() - start),
      };
    } finally {
      IDBObjectStore.prototype.getAll = all;
      IDBObjectStore.prototype.openCursor = cur;
      db.close();
    }
  });
  expect(result).toMatchObject({
    proof: { scope: "raw-idb-play", count: 1000, lastKey: "fixture-0999" },
    delivered: 1000,
    cursorReads: 1001,
    wholeReads: 0,
    wrongMode: 0,
  });
  console.log("1,000 short Play history records", result);
});
