// Reuse only the exact public corpus bytes from an independently replayed release.
// A cache hit or cache-provided manifest is never proof of verification.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const sourceTrees = [
  "public/data/masters",
  "data/masters-pilot",
  "node_modules/chess.js",
];
const generators = [
  "scripts/prepare-master-packs.mjs",
  "scripts/prepare-expanded-master-pack.mjs",
  "scripts/prepare-partitioned-master-pack.mjs",
];
const sourceFiles = [
  ...generators,
  "scripts/prepare-verified-master-packs.mjs",
  "scripts/verify-masters-corpus.mjs",
  "scripts/verify-partitioned-master-pack.mjs",
  "scripts/partition-masters-corpus.mjs",
  "scripts/merge-masters-corpora.mjs",
  "scripts/derive-profile-insights.mjs",
  "scripts/corpusUtils.mjs",
  "src/openings.json",
  "package.json",
  "package-lock.json",
];
const pinPath = "data/verified-master-pack-pin.json";
const outputPath = "public/data/master-packs";
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const digestEntries = (entries) =>
  sha(JSON.stringify(entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))));

function regularFile(path) {
  const info = lstatSync(path);
  if (!info.isFile() || info.isSymbolicLink() || info.nlink !== 1)
    throw Error("Unexpected non-regular or linked file: " + path);
  return readFileSync(path);
}
// Reject symlinks and unexpected entry types without following them; paths and
// empty directories are checked so restored data cannot add unpinned content.
export function walkFiles(root, relative = "") {
  const dir = join(root, relative);
  if (!lstatSync(dir).isDirectory())
    throw Error("Not a regular directory: " + dir);
  const entries = readdirSync(dir).sort();
  if (!entries.length) throw Error("Unexpected empty directory: " + dir);
  const files = [];
  for (const name of entries) {
    const path = relative ? relative + "/" + name : name;
    if (!/^[A-Za-z0-9._@+/-]+$/.test(path))
      throw Error("Unexpected path: " + path);
    const absolute = join(root, path);
    const info = lstatSync(absolute);
    if (info.isDirectory()) files.push(...walkFiles(root, path));
    else {
      const bytes = regularFile(absolute);
      files.push([path, sha(bytes), bytes.length]);
    }
  }
  return files;
}
export function inputFingerprint(root) {
  const files = sourceFiles.map((path) => {
    const bytes = regularFile(join(root, path));
    return [path, sha(bytes), bytes.length];
  });
  for (const dir of sourceTrees) {
    for (const [path, hash, bytes] of walkFiles(join(root, dir)))
      files.push([dir + "/" + path, hash, bytes]);
  }
  return digestEntries(files);
}
export function outputFingerprint(root) {
  const files = walkFiles(root);
  return {
    fileCount: files.length,
    bytes: files.reduce((total, [, , bytes]) => total + bytes, 0),
    // Match trusted, independently produced SHA256 manifest (relative path + hash).
    sha256: digestEntries(files.map(([path, hash]) => [path, hash])),
  };
}
export function matchesOutput(root, expected) {
  try {
    const actual = outputFingerprint(root);
    return (
      actual.fileCount === expected.fileCount &&
      actual.bytes === expected.bytes &&
      actual.sha256 === expected.sha256
    );
  } catch {
    return false;
  }
}
function readPin(root) {
  const pin = JSON.parse(regularFile(join(root, pinPath)).toString("utf8"));
  if (
    pin.schemaVersion !== 1 ||
    !/^[a-f0-9]{64}$/.test(pin.inputSha256) ||
    !/^[a-f0-9]{64}$/.test(pin.output?.sha256) ||
    !Number.isSafeInteger(pin.output.fileCount) ||
    pin.output.fileCount <= 0 ||
    !Number.isSafeInteger(pin.output.bytes) ||
    pin.output.bytes <= 0 ||
    !Array.isArray(pin.nodeMajors) ||
    !pin.nodeMajors.every((n) => Number.isInteger(n))
  )
    throw Error("Invalid reviewed corpus pin");
  return pin;
}
export function applicablePin(root) {
  const pin = readPin(root);
  if (!pin.nodeMajors.includes(Number(process.versions.node.split(".")[0])))
    return null;
  return inputFingerprint(root) === pin.inputSha256 ? pin : null;
}
// No cache-derived trust and no automatic pin updates. On unknown changed inputs,
// run every original generator/verifier. If reviewed inputs regenerate different
// bytes, fail the build instead of silently advancing the release.
function prepare(root, forceReplay) {
  const pin = applicablePin(root);
  const output = join(root, outputPath);
  if (!forceReplay && pin && matchesOutput(output, pin.output)) {
    console.log(
      "Verified immutable corpus reused:",
      pin.output.fileCount,
      "files",
      pin.output.sha256,
    );
    return;
  }
  console.log(
    pin
      ? "Reviewed corpus absent or invalid; replaying all editions."
      : "Corpus inputs changed; replaying all editions.",
  );
  rmSync(output, { recursive: true, force: true });
  for (const generator of generators)
    execFileSync(process.execPath, [generator], {
      cwd: root,
      stdio: "inherit",
    });
  if (pin && !matchesOutput(output, pin.output))
    throw Error("Rebuilt corpus differs from reviewed artifact");
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
) {
  const root = resolve(".");
  const flag = process.argv[2];
  if (flag === "--cache-key") {
    const pin = applicablePin(root);
    if (pin)
      console.log(
        "verified-master-packs-v1-" +
          process.platform +
          "-node" +
          process.versions.node.split(".")[0] +
          "-" +
          pin.inputSha256 +
          "-" +
          pin.output.sha256,
      );
  } else if (flag === "--input-fingerprint")
    console.log(inputFingerprint(root));
  else if (flag === "--output-fingerprint")
    console.log(JSON.stringify(outputFingerprint(join(root, outputPath))));
  else if (!flag || flag === "--force-replay")
    prepare(root, flag === "--force-replay");
  else throw Error("Unknown corpus preparation option");
}
