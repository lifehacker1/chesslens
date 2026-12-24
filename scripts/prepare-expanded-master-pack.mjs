// The reviewed normalized pilot is stored compactly in Git, never in the JS
// bundle. Expand only into a temporary directory, replay/verify with the shared
// pack builder, install immutable files, and publish a separate pointer last.
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  readdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { gunzipSync } from "node:zlib";

const corpus = "data/masters-pilot/november-2026.v1.json.gz";
const expected =
  "02e592fa1c73d1649ec3fff74369851c3923a1d6affb52386a591a036dd3179f";
const archive = readFileSync(corpus);
if (createHash("sha256").update(archive).digest("hex") !== expected)
  throw Error("Expanded corpus checksum mismatch");
const data = JSON.parse(
  gunzipSync(archive, { maxOutputLength: 5 * 1024 * 1024 }).toString("utf8"),
);
if (
  data.schemaVersion !== 1 ||
  !data.files ||
  Array.isArray(data.files) ||
  typeof data.files !== "object" ||
  Object.keys(data.files).length !== 50 ||
  data.files["NOTICE.txt"] !==
    readFileSync("data/masters-pilot/NOTICE.txt", "utf8").replaceAll(
      "\r\n",
      "\n",
    )
)
  throw Error("Expanded corpus schema/notice mismatch");
const temp = mkdtempSync(join(tmpdir(), "chesslens-expanded-"));
try {
  const src = join(temp, "source"),
    out = join(temp, "pack");
  for (const [path, content] of Object.entries(data.files)) {
    if (
      !(
        path === "index.json" ||
        path === "NOTICE.txt" ||
        /^events\/[a-z0-9-]+\.json$/i.test(path)
      ) ||
      typeof content !== "string"
    )
      throw Error("Unexpected expanded corpus entry");
    const file = join(src, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content, { flag: "wx" });
  }
  execFileSync(
    process.execPath,
    ["scripts/prepare-master-packs.mjs", "--source=" + src, "--output=" + out],
    { stdio: "inherit" },
  );
  const pointerBytes = readFileSync(join(out, "latest.json"));
  const pointer = JSON.parse(pointerBytes.toString("utf8"));
  if (
    pointer.version !==
    "cd8a0f9798e9f8bd57f38b0f64c8bf5d8417b13478fc3b6809039e3c86c82645"
  )
    throw Error("Expanded release differs from independently verified version");
  const generated = join(out, "versions", pointer.version);
  const published = resolve("public/data/master-packs");
  const immutableRoot = join(published, "versions", pointer.version);
  function install(from, to) {
    mkdirSync(to, { recursive: true });
    for (const entry of readdirSync(from, { withFileTypes: true })) {
      const source = join(from, entry.name),
        dest = join(to, entry.name);
      if (entry.isDirectory()) install(source, dest);
      else if (entry.isFile()) {
        const bytes = readFileSync(source);
        if (existsSync(dest)) {
          if (!readFileSync(dest).equals(bytes))
            throw Error("Immutable expanded pack conflict");
        } else writeFileSync(dest, bytes, { flag: "wx" });
      } else throw Error("Unexpected generated release entry");
    }
  }
  install(generated, immutableRoot);
  const pending = join(published, ".pilot-" + randomUUID());
  writeFileSync(pending, pointerBytes, { flag: "wx" });
  renameSync(pending, join(published, "pilot.json"));
  console.log(
    "Expanded pilot ready: 1,150 games, 67 GMs; starter pointer unchanged.",
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
