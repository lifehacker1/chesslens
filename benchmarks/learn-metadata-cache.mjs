// Opt-in synthetic public catalogue benchmark. Run only against an isolated
// production build; no user data, network account or external API is needed.
// node benchmarks/learn-metadata-cache.mjs <build-dir> [samples] [label] [remount]
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { resolve, extname, sep } from "node:path";
import { chromium, expect } from "@playwright/test";

const root = resolve(process.argv[2] ?? "dist");
const samples = Number(process.argv[3] ?? 3);
const label = process.argv[4] ?? "candidate";
const remount = process.argv[5] === "remount";
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".txt": "text/plain",
};
let responses = [];
const server = createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  const file = resolve(
    root,
    "." + (pathname === "/" ? "/index.html" : pathname),
  );
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    const stat = statSync(file);
    if (!stat.isFile()) throw Error("Not file");
    res.writeHead(200, {
      "Content-Type": mime[extname(file)] ?? "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": "no-cache",
      "Last-Modified": stat.mtime.toUTCString(),
    });
    if (req.method === "GET")
      responses.push({
        path: pathname,
        bytes: stat.size,
        time: performance.now(),
      });
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404).end();
  }
});
const counts = (paths) =>
  paths.reduce((map, path) => {
    map[path] = (map[path] ?? 0) + 1;
    return map;
  }, {});
const now = () => performance.now();
const ms = (start, end = now()) => Math.round(end - start);

async function measure(browser, origin, sample) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "allow",
  });
  const requests = [];
  context.on("request", (request) => {
    if (request.url().startsWith(origin))
      requests.push({
        path: new URL(request.url()).pathname,
        worker: !!request.serviceWorker(),
        time: now(),
      });
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem("chesslens-auto-sync-v1", "false");
    window.__masterReads = [];
    const match = Cache.prototype.match;
    Cache.prototype.match = function (request, options) {
      const url = typeof request === "string" ? request : request.url;
      if (url.includes("/data/master-packs/"))
        window.__masterReads.push(new URL(url, location.href).pathname);
      return match.call(this, request, options);
    };
  });
  const summary = (from, to) => {
    const a = responses.filter((x) => x.time >= from && x.time < to);
    const b = requests.filter((x) => x.time >= from && x.time < to);
    const packs = a.filter((x) => x.path.includes("/data/master-packs/"));
    return {
      localDeclaredBytes: a.reduce((sum, x) => sum + x.bytes, 0),
      responses: a.length,
      masterDeclaredBytes: packs.reduce((sum, x) => sum + x.bytes, 0),
      masterResponses: counts(packs.map((x) => x.path)),
      documentRequests: counts(b.filter((x) => !x.worker).map((x) => x.path)),
      workerRequests: counts(b.filter((x) => x.worker).map((x) => x.path)),
    };
  };
  const readCount = () => page.evaluate(() => window.__masterReads.length);
  const readsSince = (n) =>
    page.evaluate((n) => window.__masterReads.slice(n), n);
  const button = (name) => page.getByRole("button", { name, exact: true });
  try {
    const start = now();
    await page.goto(origin);
    await button("Next move").click();
    await expect(page.locator(".app")).toHaveAttribute("data-current-ply", "1");
    const reviewReady = ms(start);
    await page.evaluate(() =>
      Promise.race([
        navigator.serviceWorker.ready.then(() => true),
        new Promise((_, reject) =>
          setTimeout(() => reject(Error("Worker not ready")), 30_000),
        ),
      ]),
    );
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    const startupEnd = now();
    const preLearnMasterCacheMatches = await readCount();
    const dock = page.getByRole("navigation", { name: "App navigation" });
    if ((await dock.getAttribute("data-dock-hidden")) === "true") {
      await page.evaluate(() =>
        window.scrollBy({ top: -60, behavior: "instant" }),
      );
      await expect(dock).not.toHaveAttribute("data-dock-hidden", "true");
    }
    const learnStart = now();
    await dock.getByRole("button", { name: "Learn", exact: true }).click();
    await expect(
      page.getByRole("navigation", { name: "Learning activities" }),
    ).toBeVisible();
    const learnHome = ms(learnStart);
    await button("Grand Masters").click();
    await button("Current players").click();
    await expect(button("Players (20)")).toBeVisible();
    await button("Expanded").click();
    await expect(button("Players (399)")).toBeVisible();
    const catalogueEnd = now();
    await page
      .getByRole("searchbox", { name: "Search current players" })
      .fill("Viswanathan Anand");
    const profile = page.getByRole("button", { name: /Viswanathan Anand/ });
    const rows = page.locator(".master-games-list .master-game-row");
    const download = page.getByRole("region", {
      name: "Player offline download",
    });
    async function open() {
      await profile.click();
      await expect(rows).toHaveCount(30);
      await expect(download).toContainText("All dates");
    }
    const coldCacheStart = await readCount();
    const coldStart = now();
    await open();
    const coldEnd = now();
    const coldCache = counts(await readsSince(coldCacheStart));
    await button("Back to current players").click();
    await expect(profile).toBeVisible();
    const warmCacheStart = await readCount();
    const warmStart = now();
    await open();
    const warmEnd = now();
    const warmCache = counts(await readsSince(warmCacheStart));
    let hot;
    if (remount) {
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
        window.scrollTo({ top: 0, behavior: "instant" });
      });
      await expect(dock).not.toHaveAttribute("data-dock-hidden", "true");
      await dock.getByRole("button", { name: "Review", exact: true }).click();
      await expect(rows).toHaveCount(0);
      await expect(page.locator(".app")).toHaveAttribute(
        "data-current-ply",
        "1",
      );
      const from = now(),
        prior = await readCount();
      await dock.getByRole("button", { name: "Learn", exact: true }).click();
      await button("Grand Masters").click();
      await button("Current players").click();
      await expect(button("Players (20)")).toBeVisible();
      await button("Expanded").click();
      await expect(button("Players (399)")).toBeVisible();
      await page
        .getByRole("searchbox", { name: "Search current players" })
        .fill("Viswanathan Anand");
      const profileStart = now(),
        profilePrior = await readCount();
      await open();
      const end = now();
      hot = {
        totalMs: ms(from, end),
        profileMs: ms(profileStart, end),
        all: summary(from, end),
        profile: summary(profileStart, end),
        allCache: counts(await readsSince(prior)),
        profileCache: counts(await readsSince(profilePrior)),
      };
    }
    return {
      label,
      sample,
      browser: browser.version(),
      viewport: "390x844 touch",
      reviewReady,
      workerControlled: ms(start, startupEnd),
      learnHome,
      coldMs: ms(coldStart, coldEnd),
      warmMs: ms(warmStart, warmEnd),
      preLearnMasterCacheMatches,
      startup: summary(start, startupEnd),
      catalogue: summary(learnStart, catalogueEnd),
      cold: summary(coldStart, coldEnd),
      coldCache,
      warm: summary(warmStart, warmEnd),
      warmCache,
      ...(hot ? { remount: hot } : {}),
    };
  } finally {
    await context.close();
  }
}
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const origin = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHESSLENS_TEST_EXECUTABLE_PATH,
    args: ["--no-sandbox"],
  });
  for (let i = 1; i <= samples; i++) {
    responses = [];
    console.log(JSON.stringify(await measure(browser, origin, i)));
  }
} finally {
  await browser?.close();
  server.close();
}
