import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import {
  applicablePin,
  inputFingerprint,
  matchesOutput,
  outputFingerprint,
} from "../scripts/prepare-verified-master-packs.mjs";

const wrapper = "scripts/prepare-verified-master-packs.mjs";
const output = "public/data/master-packs";
const generators = [
  "prepare-master-packs",
  "prepare-expanded-master-pack",
  "prepare-partitioned-master-pack",
];
let root, expected, pin;
function write(path, content) {
  const target = join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}
function run(...args) {
  return execFileSync(process.execPath, [wrapper, ...args], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}
function setPin(value) {
  write("data/verified-master-pack-pin.json", JSON.stringify(value));
}
function assertReplayed() {
  expect(readFileSync(join(root, "replay.log"), "utf8")).toBe("012");
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "verified-pack-test-"));
  for (const p of [
    "public/data/masters/index.json",
    "data/masters-pilot/input.gz",
    "node_modules/chess.js/package.json",
    "package.json",
    "package-lock.json",
    "src/openings.json",
    ...[
      "verify-masters-corpus",
      "verify-partitioned-master-pack",
      "partition-masters-corpus",
      "merge-masters-corpora",
      "derive-profile-insights",
      "corpusUtils",
    ].map((n) => "scripts/" + n + ".mjs"),
  ])
    write(p, "fixture");
  mkdirSync(join(root, "scripts"), { recursive: true });
  copyFileSync(wrapper, join(root, wrapper));
  for (const [i, generator] of generators.entries()) {
    // Small deterministic generators let tests exercise the actual CLI's
    // replay/failure branches without replaying the real corpus for each mutant.
    write(
      "scripts/" + generator + ".mjs",
      `import {mkdirSync, writeFileSync, appendFileSync} from 'node:fs'; mkdirSync('${output}/versions',{recursive:true});writeFileSync('${output}/versions/${i}.json','value-${i}');appendFileSync('replay.log','${i}');`,
    );
    write(`${output}/versions/${i}.json`, `value-${i}`);
  }
  expected = outputFingerprint(join(root, output));
  pin = {
    schemaVersion: 1,
    inputSha256: inputFingerprint(root),
    output: expected,
    nodeMajors: [Number(process.versions.node.split(".")[0])],
  };
  setPin(pin);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

test("exact reviewed artifact bypasses replay, forced cold replay matches every file", () => {
  expect(run("--cache-key")).toContain(pin.inputSha256);
  expect(run()).toContain("Verified immutable corpus reused");
  expect(existsSync(join(root, "replay.log"))).toBe(false);
  run("--force-replay");
  assertReplayed();
  expect(outputFingerprint(join(root, output))).toEqual(expected);
});

test.each([
  "changed",
  "missing",
  "extra",
  "empty directory",
  "symlink",
  "hardlink",
  "symlink root",
])("rejects %s restored data and independently rebuilds", (kind) => {
  const path = join(root, output, "versions/0.json");
  if (kind === "changed") write(`${output}/versions/0.json`, "value-X");
  if (kind === "missing") rmSync(path);
  if (kind === "extra") write(`${output}/extra.json`, "extra");
  if (kind === "empty directory") mkdirSync(join(root, output, "extra"));
  if (kind === "symlink" && process.platform === "win32") {
    // Junctions need no developer-mode privilege. Keep the expected tree
    // and bytes identical so only the nested link can cause rejection.
    const versions = join(root, output, "versions");
    const external = join(root, "external");
    cpSync(versions, external, { recursive: true });
    rmSync(versions, { recursive: true });
    symlinkSync(external, versions, "junction");
  } else if (kind === "symlink" || kind === "hardlink") {
    rmSync(path);
    write("external.json", "value-0");
    if (kind === "symlink") symlinkSync(join(root, "external.json"), path);
    else linkSync(join(root, "external.json"), path);
  }
  if (kind === "symlink root") {
    rmSync(join(root, output), { recursive: true });
    mkdirSync(join(root, "external"));
    symlinkSync(
      join(root, "external"),
      join(root, output),
      process.platform === "win32" ? "junction" : "dir",
    );
  }
  expect(matchesOutput(join(root, output), expected)).toBe(false);
  expect(run()).toContain("replaying all editions");
  assertReplayed();
  expect(outputFingerprint(join(root, output))).toEqual(expected);
  if (kind === "symlink root")
    expect(outputFingerprint.bind(null, join(root, "external"))).toThrow();
});

test.each([
  "data/masters-pilot/input.gz",
  "public/data/masters/index.json",
  "scripts/verify-masters-corpus.mjs",
  "scripts/partition-masters-corpus.mjs",
  "src/openings.json",
  "package-lock.json",
  "node_modules/chess.js/package.json",
])("changed %s prevents cache reuse even with identical output", (path) => {
  write(path, "changed fixture");
  expect(applicablePin(root)).toBeNull();
  expect(run("--cache-key").trim()).toBe("");
  expect(run()).toContain("Corpus inputs changed");
  assertReplayed();
  expect(outputFingerprint(join(root, output))).toEqual(expected);
});

test("unsupported runtime marker requires replay; inconsistent reviewed output fails closed", () => {
  setPin({ ...pin, nodeMajors: [0] });
  expect(run("--cache-key").trim()).toBe("");
  expect(run()).toContain("Corpus inputs changed");
  assertReplayed();
  setPin({ ...pin, output: { ...expected, sha256: "0".repeat(64) } });
  expect(() => run()).toThrow("Rebuilt corpus differs from reviewed artifact");
});
