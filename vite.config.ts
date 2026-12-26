import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Vite's hashed lazy modules are not referenced by index.html. Include them
// in the installed offline shell without importing/evaluating them at startup.
function offlineReleaseAssets(): Plugin {
  return {
    name: "chesslens-offline-release-assets",
    apply: "build",
    writeBundle(options, bundle) {
      const assets = Object.keys(bundle)
        .filter(
          (name) =>
            /^assets\/.*\.(?:js|css)$/.test(name) && !/\.worker-/.test(name),
        )
        .sort()
        .map((name) => "./" + name);
      const template = readFileSync("public/sw.js", "utf8");
      const release = createHash("sha256")
        .update(template)
        .update(JSON.stringify(assets))
        .update(readFileSync("index.html"))
        .digest("hex")
        .slice(0, 16);
      if (
        !template.includes("/* RELEASE_ASSETS */ []") ||
        !template.includes('/* RELEASE_ID */ "development"')
      )
        throw new Error("Missing offline release assets placeholders");
      const worker = template
        .replace("/* RELEASE_ASSETS */ []", JSON.stringify(assets))
        .replace('/* RELEASE_ID */ "development"', JSON.stringify(release));
      writeFileSync(resolve(options.dir || "dist", "sw.js"), worker);
    },
  };
}

export default defineConfig({
  plugins: [react(), offlineReleaseAssets()],
  base: "./",
  resolve: { preserveSymlinks: true },
});
