import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync, spawnSync } from "node:child_process";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "chesslens agent test "));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const main = join(root, "sample");
  mkdirSync(main);
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: main,
      encoding: "utf8",
      stdio: "pipe",
    }).trim();
  git("init", "-b", "main");
  git("config", "user.email", "test@example.invalid");
  git("config", "user.name", "Test");
  git("config", "commit.gpgSign", "false");
  git("init", "--bare", join(root, "remote.git"));
  git("remote", "add", "origin", join(root, "remote.git"));
  writeFileSync(join(main, "shared.txt"), "original\n");
  git("add", "shared.txt");
  git("commit", "-m", "initial");
  git("push", "origin", "main");
  const run = (cwd, ...args) =>
    spawnSync(
      process.execPath,
      [resolve("scripts/agent-worktree.mjs"), ...args],
      { cwd, encoding: "utf8" },
    );
  return { main, git, run, root };
}
test("a separate branch preserves staged work and detects conflicting main edits", (t) => {
  const { main, git, run, root } = fixture(t);
  const file = join(main, "shared.txt");
  writeFileSync(file, "other agent\n");
  git("add", "shared.txt");
  const staged = git("diff", "--cached");
  const result = run(
    main,
    "start",
    "perf/ada/gpt-6/GA11-index",
    "metadata only",
  );
  assert.equal(result.status, 0, result.stderr);
  const topic = join(root, "sample-GA11");
  assert.match(run(topic, "status").stdout, /ada \| gpt-6/);
  assert.equal(
    readFileSync(join(topic, "shared.txt"), "utf8").trim(),
    "original",
  );
  assert.equal(git("diff", "--cached"), staged);
  assert.equal(git("branch", "--show-current"), "main");
  const msg = run(
    topic,
    "message",
    "Read one metadata page",
    "Limit work on startup",
    "unit tests passed",
  );
  assert.equal(msg.status, 0, msg.stderr);
  assert.match(msg.stdout, /perf\(GA11\): Read one metadata page/);
  git("-C", topic, "commit", "--allow-empty", "-m", msg.stdout);
  const good = run(topic, "check");
  assert.equal(good.status, 0, good.stderr);
  git(
    "-C",
    topic,
    "commit",
    "--allow-empty",
    "-m",
    msg.stdout.replace("Model: gpt-6", "Model: other"),
  );
  assert.match(run(topic, "check").stderr, /mismatched Model/);
  assert.notEqual(
    run(main, "start", "fix/bob/unknown/GA11-duplicate", "duplicate").status,
    0,
  );
  writeFileSync(join(topic, "shared.txt"), "feature\n");
  assert.notEqual(run(topic, "check").status, 0);
  git("commit", "-m", "parallel");
  git("push", "origin", "main");
  const check = run(topic, "check");
  assert.notEqual(check.status, 0);
  assert.match(check.stdout, /Upstream overlaps.*shared.txt/);
  assert.equal(readFileSync(file, "utf8").trim(), "other agent");
});
test("refuses unsafe branch names and existing target directories", (t) => {
  const { main, run, root } = fixture(t);
  for (const branch of ["main", "perf/../../bad", "feat/no-id", "--force"])
    assert.notEqual(run(main, "start", branch, "scope").status, 0);
  mkdirSync(join(root, "sample-IF12"));
  assert.notEqual(
    run(main, "start", "perf/ada/gpt-6/IF12-split", "route").status,
    0,
  );
});

test("register rejects duplicate IDs, cycles, missing files and wrong totals", (t) => {
  const root = mkdtempSync(join(tmpdir(), "chesslens register "));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const files = [
    "docs/MASTER-TODO.md",
    "docs/PROJECT-STATUS.md",
    "AGENTS.md",
    "CONTRIBUTING.md",
    "docs/ROADMAP.md",
    "docs/personal-library-capacity.md",
    "docs/architecture/scaling.md",
    "docs/development/workflow.md",
    "docs/development/templates.md",
    "docs/development/agent-roles.md",
    "docs/development/protection.md",
    "docs/development/skills-verification.md",
    "SKILLS.md",
  ];
  for (const f of files) {
    mkdirSync(resolve(root, f, ".."), { recursive: true });
    writeFileSync(join(root, f), "");
  }
  const row = "| XX01 | Completed | P1 · S | - | Scope | Test |";
  const run = (text, all = 1) => {
    writeFileSync(join(root, files[0]), "## Sample\n" + text);
    writeFileSync(
      join(root, files[1]),
      "| Workspace | Total | Completed |\n| Sample | 1 | 1 |\n| All | " +
        all +
        " | 1 |",
    );
    return spawnSync(
      process.execPath,
      [resolve("scripts/check-register.mjs")],
      { cwd: root, encoding: "utf8" },
    );
  };
  assert.equal(run(row).status, 0);
  assert.match(run(row + "\n" + row).stderr, /Duplicate XX01/);
  assert.match(run(row.replace(" - ", " XX01 ")).stderr, /Cycle/);
  assert.match(run(row.replace(" - ", " XX99 ")).stderr, /Unknown dependency/);
  assert.match(run(row + "\n[missing](missing.md)").stderr, /missing file/);
  assert.notEqual(run(row, 2).status, 0);
});
