const PREFIX = `chesslens-${self.registration.scope}-`;
const RELEASE = /* RELEASE_ID */ "development";
const RELEASE_ASSETS = /* RELEASE_ASSETS */ [];
const CACHE = `${PREFIX}release-${RELEASE}`;
const ENGINES = `${PREFIX}engines-v1`;
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const shell = await fetch("./", { cache: "reload" });
      if (!shell.ok) throw new Error("App shell unavailable");
      const html = await shell.clone().text();
      const assets = [...new Set(html.match(/\.\/assets\/[^"'\s<>]+/g) || [])];
      if (
        RELEASE_ASSETS.length &&
        assets.some(
          (path) =>
            /\.(?:js|css)$/.test(path) && !RELEASE_ASSETS.includes(path),
        )
      )
        throw new Error("App shell belongs to a different release");
      await cache.put("./", shell);
      await cache.addAll([
        "./engine/lozza/LICENSE.txt",
        "./engine/lozza/manifest.json",
        "./manifest.webmanifest",
        "./icon.svg",
        "./icon-192.png",
        "./icon-512.png",
        ...new Set([...assets, ...RELEASE_ASSETS]),
      ]);
      const engines = await caches.open(ENGINES);
      for (const path of [
        "./engine/lozza/lozzaNNUE.js",
        "./engine/lozza/lozzaHCE.js",
      ]) {
        if (!(await engines.match(path, { ignoreVary: true })))
          await engines.add(path);
      }
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(PREFIX) && k !== CACHE && k !== ENGINES)
            // Retain one previous release for a still-open older app tab.
            .slice(0, -1)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.method !== "GET" ||
    !event.request.url.startsWith(self.registration.scope)
  )
    return;
  // The master-pack loader validates bytes before using its dedicated cache.
  // The generic shell cache must not persist unverified pack responses.
  if (new URL(event.request.url).pathname.includes("/data/master-packs/"))
    return;
  event.respondWith(
    (async () => {
      const engineCache = await caches.open(ENGINES);
      const downloaded = await engineCache.match(event.request, {
        ignoreVary: true,
      });
      if (downloaded) return downloaded;
      const isEngine = /\/engine\/.*\.(?:js|wasm|nnue)$/.test(
        new URL(event.request.url).pathname,
      );
      const cache = await caches.open(isEngine ? ENGINES : CACHE);
      if (isEngine) {
        const saved = await cache.match(event.request, { ignoreVary: true });
        if (saved) return saved;
      }
      const asset = new URL(event.request.url);
      const isReleaseAsset = RELEASE_ASSETS.some(
        (path) => new URL(path, self.registration.scope).href === asset.href,
      );
      if (isReleaseAsset) {
        const saved = await cache.match(event.request, { ignoreVary: true });
        if (saved) return saved;
      }
      const immutableAsset =
        /\/assets\/[^/]+-[A-Za-z0-9_-]{8}\.(?:js|css)$/.test(asset.pathname);
      if (immutableAsset) {
        // An older tab may request a lazy module from the previous release.
        const previous = await caches.match(event.request, {
          ignoreVary: true,
        });
        if (previous) return previous;
      }
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          try {
            await cache.put(event.request, response.clone());
            if (isEngine) {
              const clients = await self.clients.matchAll();
              clients.forEach((client) =>
                client.postMessage({ type: "engine-saved" }),
              );
            }
          } catch {
            /* Storage limits must not prevent online analysis. */
          }
        }
        return response;
      } catch {
        return (
          // Static assets may carry Vary: Origin from the preview/static host.
          // Module-script requests add Origin while install-time fetches do not.
          (await cache.match(event.request, { ignoreVary: true })) ||
          (event.request.mode === "navigate"
            ? await cache.match("./")
            : undefined) ||
          Response.error()
        );
      }
    })(),
  );
});
