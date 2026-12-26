import assert from "node:assert/strict";
import { test } from "node:test";
import {
  readFileSync,
  writeFileSync,
  mkdtempSync,
  cpSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

function invoke(root, ...args) {
  return spawnSync(
    process.execPath,
    [join(root, "scripts/skills.mjs"), ...args],
    { cwd: tmpdir(), encoding: "utf8" },
  );
}

test("the portable reader returns exactly one requested skill from any working directory", () => {
  const root = resolve(".");
  const result = invoke(root, "list");
  assert.equal(result.status, 0, result.stderr);
  const names = result.stdout.trim().split(/\r?\n/);
  assert.equal(names.length, 8);
  for (const name of names) {
    const out = invoke(root, "show", name);
    assert.equal(out.status, 0, out.stderr);
    assert.equal(
      out.stdout.trim().replaceAll("\r", ""),
      readFileSync(join(root, ".agents", "skills", name, "SKILL.md"), "utf8")
        .trim()
        .replaceAll("\r", ""),
    );
  }
  for (const invalid of ["../AGENTS.md", "not-a-skill", ""]) {
    const bad = invoke(root, "show", invalid);
    assert.notEqual(bad.status, 0);
    assert.equal(bad.stdout, "");
  }
});
test("the check rejects loss of the UI opt-in policy or index entries", (t) => {
  const root = mkdtempSync(join(tmpdir(), "chesslens skills "));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of ["scripts/skills.mjs", "SKILLS.md", ".agents/skills"])
    cpSync(path, join(root, path), { recursive: true });
  assert.equal(invoke(root, "check").status, 0);
  const policy = join(
    root,
    ".agents/skills/chesslens-ui-regression/agents/openai.yaml",
  );
  const original = readFileSync(policy, "utf8");
  writeFileSync(
    policy,
    original.replace(
      "allow_implicit_invocation: false",
      "allow_implicit_invocation: true",
    ),
  );
  assert.notEqual(invoke(root, "check").status, 0);
  writeFileSync(policy, original);
  writeFileSync(join(root, "SKILLS.md"), "");
  assert.notEqual(invoke(root, "check").status, 0);
});
