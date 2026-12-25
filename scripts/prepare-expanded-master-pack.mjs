// Reviewed normalized sources are stored compactly in Git, never in JS.
// Install each immutable edition before advancing the expanded latest pointer.
// Older saved versions remain available on the public host.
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

const editions = [
  {
    corpus: "data/masters-pilot/november-2026.v1.json.gz",
    expected:
      "02e592fa1c73d1649ec3fff74369851c3923a1d6affb52386a591a036dd3179f",
    maxBytes: 5 * 1024 * 1024,
    files: 50,
    notice: "data/masters-pilot/NOTICE.txt",
    version: "cd8a0f9798e9f8bd57f38b0f64c8bf5d8417b13478fc3b6809039e3c86c82645",
    historicalPointer: "pilot-v1.json",
  },
  {
    corpus: "data/masters-pilot/august-november-2026.v2.json.gz",
    expected:
      "cbef8589e728c1f0503ab0f06a81f8cb7d04dea13033c091a3d984ddbd24212f",
    maxBytes: 9 * 1024 * 1024,
    files: 121,
    notice: "data/masters-pilot/NOTICE-v2.txt",
    version: "6c5af8d507dbf11049b92d660574072fe35dc459a6556d3deed9091fe6b56b45",
  },
];
const published = resolve("public/data/master-packs");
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
function build(edition) {
  const archive = readFileSync(edition.corpus);
  if (createHash("sha256").update(archive).digest("hex") !== edition.expected)
    throw Error("Expanded corpus checksum mismatch: " + edition.corpus);
  const data = JSON.parse(
    gunzipSync(archive, { maxOutputLength: edition.maxBytes }).toString("utf8"),
  );
  if (
    data.schemaVersion !== 1 ||
    !data.files ||
    Array.isArray(data.files) ||
    typeof data.files !== "object" ||
    Object.keys(data.files).length !== edition.files ||
    data.files["NOTICE.txt"] !==
      readFileSync(edition.notice, "utf8").replaceAll("\r\n", "\n")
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
      [
        "scripts/prepare-master-packs.mjs",
        "--source=" + src,
        "--output=" + out,
      ],
      { stdio: "inherit" },
    );
    const pointerBytes = readFileSync(join(out, "latest.json"));
    const pointer = JSON.parse(pointerBytes.toString("utf8"));
    if (pointer.version !== edition.version)
      throw Error(
        "Expanded release differs from independently verified version",
      );
    install(
      join(out, "versions", pointer.version),
      join(published, "versions", pointer.version),
    );
    return pointerBytes;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
function writePointer(name, bytes) {
  const pending = join(published, "." + name + "-" + randomUUID());
  writeFileSync(pending, bytes, { flag: "wx" });
  renameSync(pending, join(published, name));
}
const pointers = editions.map((edition) => ({
  edition,
  bytes: build(edition),
}));
// Only after all verified immutable versions are present do we publish pointers.
for (const { edition, bytes } of pointers)
  if (edition.historicalPointer) writePointer(edition.historicalPointer, bytes);
writePointer("pilot.json", pointers.at(-1).bytes);
console.log(
  "Expanded corpus updated: 3,350 games, 174 GMs; prior edition and Starter retained.",
);
