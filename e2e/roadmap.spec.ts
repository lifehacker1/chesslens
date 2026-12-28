import { test, expect } from "@playwright/test";
import { build } from "esbuild";
import { explainReviewMove, openMobileTab } from "./mobile-helpers";
let bundle = "";
test.beforeAll(async () => {
  const result = await build({
    stdin: {
      contents:
        'export * from "./src/reviewStorage.ts"; export * from "./src/archiveLibrary.ts"; export * from "./src/engine.ts"; export * from "./src/learningStorage.ts"; export * from "./src/jobs.ts";',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "esm",
    write: false,
  });
  bundle = result.outputFiles[0].text;
});
test.beforeEach(async ({ context }) => {
  await context.route("**/__roadmap.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: bundle }),
  );
  await context.route("**/__roadmap.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Roadmap tests</title>",
    }),
  );
});
async function seed(page: import("@playwright/test").Page) {
  await page.goto("/__roadmap.html");
  await page.evaluate(async () => {
    const api = await import("/__roadmap.js");
    localStorage.setItem("chesslens-auto-sync-v1", "false");
    const options = {
      ...api.defaultOptions,
      depth: 4,
      movetime: 30,
      hash: 16,
      multiPV: 1,
    };
    const session = api.newSession(
      '[White "Alice"]\n[Black "Bob"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1',
      options,
    );
    session.evaluations = {
      0: { cp: 0, depth: 4, best: "e2e4" },
      1: { cp: 0, depth: 4, best: "e7e5" },
      2: { cp: 0, depth: 4, best: "g2g3" },
      3: { cp: -10000, mate: -1, depth: 4, best: "d8h4", pv: ["d8h4"] },
      4: { cp: -10000, mate: -0, depth: 4, best: "(none)" },
    };
    await api.saveGame(session, "Learning test");
    await api.persistReview(session);
    for (const depth of [5, 6, 7])
      await api.cacheGameAnalysis({
        ...session,
        options: { ...options, depth },
      });
  });
}
test("storage retention keeps saved games, active review and preferences", async ({
  page,
}) => {
  await seed(page);
  await page.goto("/");
  await openMobileTab(page, "Settings");
  const storage = page.getByRole("region", { name: "Storage management" });
  await expect(storage).toContainText("1 saved game record");
  await page.getByLabel("Analysis cache retention").selectOption("0");
  await storage
    .getByRole("button", { name: "Trim recent analysis cache" })
    .click();
  await expect(storage).toContainText("Recent analysis cache trimmed");
  const counts = await page.evaluate(async () => {
    const api = await import("/__roadmap.js");
    return {
      games: (await api.listSavedGames()).length,
      cache: (await api.listAnalysisBackups()).length,
    };
  });
  expect(counts.games).toBe(1);
  expect(counts.cache).toBe(1);
  await page.reload();
  // The browser restores the scrolled Settings page, where the auto-hide
  // dock may be off-screen. First verify actual recovery; then scroll up
  // as a phone user would before navigating via the dock again.
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "settings",
  );
  await expect(page.getByLabel("Analysis cache retention")).toHaveValue("0");
  await expect(storage).toContainText("1 saved game record");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  const nav = page.getByRole("navigation", { name: "App navigation" });
  await expect(nav).not.toHaveAttribute("data-dock-hidden", "true");
  await expect(
    nav.getByRole("button", { name: "More", exact: true }),
  ).toBeInViewport();
  await openMobileTab(page, "Settings");
  await expect(page.getByLabel("Analysis cache retention")).toHaveValue("0");
});
test("opening outcomes, tactical evidence, practice sets and deeper analysis work together", async ({
  page,
}) => {
  await seed(page);
  await page.goto("/");
  await openMobileTab(page, "My Patterns");
  await page.getByLabel("Dashboard player").selectOption("Alice");
  const openings = page.getByRole("region", {
    name: "Personal opening results",
  });
  await expect(openings).toContainText("0 / 0 / 1");
  const tactics = page.getByRole("region", { name: "Tactical evidence" });
  await tactics.getByText(/Allows mate in one  - /).click();
  await expect(tactics).toContainText("Qh4# is legal checkmate");
  await tactics
    .getByRole("button", { name: "Practise allows mate in one" })
    .click();
  await expect(tactics).toContainText("Practice set saved");
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "1 drill due" }),
  ).toBeVisible();
  await page.locator(".practice-list article > button").first().click();
  await page
    .getByRole("button", { name: "Reveal solution", exact: true })
    .click();
  await page.getByRole("button", { name: "Back to practice list" }).click();
  await page.getByText("Practice progress", { exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Practice progress" }),
  ).toContainText("1 recorded reviews");
  await explainReviewMove(page);
  await page.getByText("Deeper analysis", { exact: true }).click();
  await page
    .getByRole("button", { name: "Deepen critical positions", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Adaptive critical analysis" }),
  ).toContainText("Deeper critical positions saved", { timeout: 60000 });
  await openMobileTab(page, "Settings");
  await expect(page.getByRole("region", { name: "Job manager" })).toContainText(
    "Deepen critical positions",
  );
  await expect(page.getByRole("region", { name: "Job manager" })).toContainText(
    "completed",
  );
  await page.reload();
  await openMobileTab(page, "Learn");
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await page.getByText("Practice progress", { exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Practice progress" }),
  ).toContainText("1 recorded reviews");
});
test("practice edits from competing tabs preserve attempts and new puzzles", async ({
  page,
  context,
}) => {
  await seed(page);
  const other = await context.newPage();
  await other.goto("/__roadmap.html");
  const base = await page.evaluate(async () => {
    const api = await import("/__roadmap.js");
    const s = (await api.listSavedGames())[0].session;
    const puzzle = {
      id: "position",
      fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      pgn: s.pgn,
      ply: 1,
      title: "position",
      before: s.evaluations[0],
      attempts: 0,
      streak: 0,
      due: 0,
    };
    const base = { version: 1, puzzles: [puzzle], completed: [] };
    await api.saveLearning(base);
    return base;
  });
  await Promise.all(
    [page, other].map((tab, i) =>
      tab.evaluate(
        async ({ base, i }) => {
          const api = await import("/__roadmap.js");
          await api.editLearning(
            {
              ...base,
              puzzles: [
                {
                  ...base.puzzles[0],
                  attempts: 1,
                  history: [{ at: 100 + i, assisted: false }],
                },
                { ...base.puzzles[0], id: "new" + i },
              ],
            },
            base,
          );
        },
        { base, i },
      ),
    ),
  );
  const result = await page.evaluate(async () => {
    const api = await import("/__roadmap.js");
    return api.loadLearning();
  });
  expect(result.puzzles).toHaveLength(3);
  expect(result.puzzles.find((p: any) => p.id === "position").attempts).toBe(2);
});
test("job controls pause, resume and cancel active sync from Settings", async ({
  page,
}) => {
  await seed(page);
  await page.evaluate(() =>
    localStorage.setItem("chesslens_cc_user", "queueuser"),
  );
  let release = () => {};
  await page.route(
    "https://api.chess.com/pub/player/queueuser/games/archives",
    async (r) => {
      await new Promise<void>((resolve) => (release = resolve));
      await r.fulfill({ json: { archives: [] } }).catch(() => {});
    },
  );
  await page.goto("/");
  await openMobileTab(page, "Settings");
  await page
    .getByRole("region", { name: "Latest game sync settings" })
    .getByRole("button", { name: "Check again", exact: true })
    .click();
  const row = page
    .getByRole("region", { name: "Job manager" })
    .locator(".job-row")
    .filter({ hasText: "Latest game: queueuser" });
  await expect(row).toContainText("running");
  await row.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(row).toContainText("paused");
  await row.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(row).toContainText("running");
  await row.getByRole("button", { name: "Cancel", exact: true }).click();
  release();
  await expect(row).toContainText("cancelled");
});

test("Learn mobile stacks long labels and keeps Practice queue metadata readable", async ({
  page,
}) => {
  await seed(page);
  const title = "NorthwindPawnsAndFriends vs CoffeeRookChessClub · move 43";
  await page.evaluate(async (title) => {
    const api = await import("/__roadmap.js");
    const session = (await api.listSavedGames())[0].session;
    await api.saveLearning({
      version: 1,
      completed: [],
      puzzles: [
        {
          id: "long-title",
          fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
          pgn: session.pgn,
          ply: 1,
          title,
          before: session.evaluations[0],
          attempts: 10,
          streak: 0,
          due: 0,
        },
      ],
    });
  }, title);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await page.addStyleTag({
    content:
      "#root .learn-home-row-copy, #root .practice-list { font-size: 125%; }",
  });
  await openMobileTab(page, "Learn");
  const home = page.getByRole("navigation", { name: "Learning activities" });
  const score = home.getByRole("button", {
    name: "Training scorecard",
    exact: true,
  });
  const heading = await score.locator("strong").boundingBox();
  const subtitle = await score.locator("small").boundingBox();
  expect(heading && subtitle && subtitle.y >= heading.y + heading.height).toBe(
    true,
  );
  await home.getByRole("button", { name: "Practice", exact: true }).click();
  const queue = page.getByRole("region", { name: "Practice from your games" });
  const row = queue.locator("article").filter({ hasText: title });
  await expect(
    row.getByRole("button", { name: title, exact: true }),
  ).toBeVisible();
  await expect(row.getByText("10 attempts · Due now")).toBeVisible();
  const start = await row
    .getByRole("button", { name: title, exact: true })
    .boundingBox();
  const meta = await row.locator("small").boundingBox();
  const remove = await row
    .getByRole("button", { name: `Delete ${title}` })
    .boundingBox();
  expect(
    start &&
      meta &&
      remove &&
      meta.y >= start.y + start.height &&
      meta.x + meta.width <= remove.x &&
      meta.width > 128 &&
      remove.width >= 44 &&
      remove.height >= 44,
  ).toBe(true);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByText("Practice progress", { exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Practice progress" }),
  ).toBeVisible();
});

test("Storage Settings counts 10,000 saved game records without scanning the library", async ({
  page,
  context,
}) => {
  // Independent synthetic oracle, separate page and uninstrumented database
  // access. Store 9,000 short raw games, 1,000 distinct 80-ply analysed games,
  // and one intentionally unreadable record. No real account or game data.
  const fixture = await context.newPage();
  await fixture.goto("/__roadmap.html");
  const fixtureOperation = async (mode: "seed" | "add" | "verify") =>
    fixture.evaluate(async (mode) => {
      const api = await import("/__roadmap.js");
      const short = '[Event "Synthetic TOKEN"]\n\n1. e4 e5 2. Nf3 Nc6 *';
      const long =
        '[Event "Synthetic TOKEN"]\n\n' +
        Array.from(
          { length: 20 },
          (_, i) => `${2 * i + 1}. Nf3 Nf6 ${2 * i + 2}. Ng1 Ng8`,
        ).join(" ") +
        " *";
      const ids = [api.canonicalPgn(short), api.canonicalPgn(long)];
      const evaluations = Object.fromEntries(
        Array.from({ length: 81 }, (_, i) => [
          i,
          {
            cp: i - 40,
            depth: 12,
            best: ["g1f3", "g8f6", "f3g1", "f6g8"][i % 4],
          },
        ]),
      );
      const records = (i: number) => {
        const analysed = i >= 9000;
        return {
          id: ids[+analysed].replace("TOKEN", String(i)),
          name: `Fixture ${i}`,
          collections: ["fixture"],
          downloadOnly: !analysed,
          session: {
            version: 1,
            pgn: (analysed ? long : short).replace("TOKEN", String(i)),
            ply: 2,
            flipped: !!(i % 2),
            view: "review",
            source: "pgn",
            options: api.defaultOptions,
            evaluations: analysed ? evaluations : {},
            running: false,
            updatedAt: i + 1,
            branch: null,
            branchMove: null,
            branchCaptures: null,
            betterMovesOpen: false,
          },
        };
      };
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("chesslens-reviews");
        r.onupgradeneeded = () => {
          r.result.createObjectStore("sessions");
          r.result.createObjectStore("games", { keyPath: "id" });
        };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      try {
        return await new Promise<number>((resolve, reject) => {
          const tx = db.transaction(
            "games",
            mode === "verify" ? "readonly" : "readwrite",
          );
          const store = tx.objectStore("games");
          let count = 0;
          if (mode === "seed") {
            for (let i = 0; i < 10000; i++) store.put(records(i));
            store.put({ id: "unreadable", name: "Unreadable record" });
          } else if (mode === "add") {
            store.put({ id: "unreadable-2", name: "Unreadable record" });
          } else {
            const cursor = store.openCursor();
            cursor.onsuccess = () => {
              try {
                const c = cursor.result;
                if (!c) return;
                const v = c.value;
                const expected = /^Fixture (\d+)$/.exec(v.name);
                const i = expected ? Number(expected[1]) : -1;
                if (
                  JSON.stringify(v) !==
                    JSON.stringify(
                      i >= 0 && i < 10000
                        ? records(i)
                        : { id: c.key, name: "Unreadable record" },
                    ) ||
                  (i < 0 &&
                    !["unreadable", "unreadable-2"].includes(c.key as string))
                )
                  throw Error("Stored record changed: " + c.key);
                count++;
                c.continue();
              } catch (e) {
                reject(e);
                tx.abort();
              }
            };
          }
          tx.oncomplete = () => resolve(count);
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        });
      } finally {
        db.close();
      }
    }, mode);
  await fixtureOperation("seed");

  await page.addInitScript(() => {
    const proto = IDBObjectStore.prototype;
    const count = proto.count;
    const probe = {
      counts: 0,
      scans: 0,
      pointReads: 0,
      fixtureReads: 0,
      writes: 0,
      fail: false,
    };
    Object.assign(window, { storageCountProbe: probe });
    proto.count = function (...args) {
      if (
        this.name === "games" &&
        this.transaction.db.name === "chesslens-reviews"
      ) {
        probe.counts++;
        if (probe.fail) {
          probe.fail = false;
          throw new DOMException("Synthetic count failure", "UnknownError");
        }
      }
      return count.apply(this, args);
    };
    for (const name of [
      "get",
      "getAll",
      "getKey",
      "getAllKeys",
      "openCursor",
      "openKeyCursor",
    ] as const) {
      const original = proto[name] as (...args: any[]) => IDBRequest;
      (proto as any)[name] = function (...args: any[]) {
        if (
          this.name === "games" &&
          this.transaction.db.name === "chesslens-reviews"
        ) {
          if (name === "get" || name === "getKey") {
            // Active Review performs its existing point reads of the demo.
            // Never let the count path retrieve a synthetic library record.
            probe.pointReads++;
            if (
              String(args[0]).includes("Synthetic") ||
              String(args[0]).startsWith("unreadable")
            ) {
              probe.fixtureReads++;
              throw Error("Fixture record read during Storage Settings");
            }
          } else {
            probe.scans++;
            throw Error("Whole-library scan during Storage Settings");
          }
        }
        return original.apply(this, args);
      };
    }
    for (const name of ["add", "put", "delete", "clear"] as const) {
      const original = proto[name] as (...args: any[]) => IDBRequest;
      (proto as any)[name] = function (...args: any[]) {
        if (
          this.name === "games" &&
          this.transaction.db.name === "chesslens-reviews"
        ) {
          probe.writes++;
          throw Error("Saved game write during Storage Settings");
        }
        return original.apply(this, args);
      };
    }
  });
  await page.goto("/");
  const start = Date.now();
  await openMobileTab(page, "Settings");
  const storage = page.getByRole("region", { name: "Storage management" });
  const label = async (n: number) =>
    page.evaluate((n) => n.toLocaleString() + " saved game records", n);
  await expect(storage).toContainText(await label(10001));
  await expect(storage).toContainText("may include unreadable records");
  const openedMs = Date.now() - start;
  const probe = () => page.evaluate(() => (window as any).storageCountProbe);
  expect(await probe()).toMatchObject({
    counts: 1,
    scans: 0,
    fixtureReads: 0,
    writes: 0,
  });

  await fixtureOperation("add");
  const refresh = storage.getByRole("button", {
    name: "Refresh storage usage",
  });
  await context.setOffline(true);
  try {
    await refresh.click();
    await expect(storage).toContainText(await label(10002));
    await page.evaluate(() => ((window as any).storageCountProbe.fail = true));
    await refresh.click();
    await expect(storage).toContainText("Saved game record count unavailable");
    await expect(storage.getByRole("status")).toHaveText(
      "Storage information is unavailable in this browser.",
    );
    await refresh.click();
    await expect(storage).toContainText(await label(10002));
    await expect(storage.getByRole("status")).toHaveCount(0);
    expect(await probe()).toMatchObject({
      counts: 4,
      scans: 0,
      fixtureReads: 0,
      writes: 0,
    });
  } finally {
    await context.setOffline(false);
  }
  await page.reload();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-mobile-view",
    "settings",
  );
  await expect(storage).toContainText(await label(10002));
  expect(await probe()).toMatchObject({
    counts: 1,
    scans: 0,
    fixtureReads: 0,
    writes: 0,
  });
  expect(await fixtureOperation("verify")).toBe(10002);
  console.log("Storage count fixture", {
    records: 10002,
    openedMs,
    ...(await probe()),
  });
  await fixture.close();
});
