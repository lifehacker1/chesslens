// No dependencies. Never changes another worktree, stages files, pushes or merges.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, basename, join } from "node:path";

const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  }).trimEnd();
const [action, ...args] = process.argv.slice(2);
const usage =
  'Use status, start <type/agent/model/ID-description> "<scope>", message "<summary>" "<why>" "<checks>", check or ci';
const splitPaths = (raw) => raw.split("\0").filter(Boolean);
function identity(branch) {
  const match =
    /^(feature|fix|perf|refactor|docs|experiment|hotfix|test|chore)\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\/([a-z0-9]+(?:[.-][a-z0-9]+)*)\/([A-Z]{2,8}-?\d+)-[a-z0-9]+(?:-[a-z0-9]+)*$/.exec(
      branch ?? "",
    );
  if (!match) throw Error(usage);
  const [, kind, agent, model, id] = match;
  return { kind, agent, model, id };
}
function validate(branch, base, head) {
  const { agent, model, id } = identity(branch);
  const commits = git(
    "rev-list",
    "--first-parent",
    "--no-merges",
    base + ".." + head,
  )
    .split("\n")
    .filter(Boolean);
  if (!commits.length) throw Error("No owned commits to verify.");
  for (const sha of commits) {
    const title = git("show", "-s", "--format=%s", sha);
    if (
      !new RegExp(
        "^(feat|fix|perf|refactor|docs|test|chore|build|ci)\\(" +
          id +
          "\\): \\S.{7,}$",
      ).test(title) ||
      title.length > 100
    )
      throw Error("Use type(" + id + "): concise action and outcome in " + sha);
    for (const [key, value] of Object.entries({
      Agent: agent,
      Model: model,
      Task: id,
      Tests: null,
    })) {
      const actual = git(
        "show",
        "-s",
        "--format=%(trailers:key=" + key + ",valueonly)",
        sha,
      );
      if (!actual || actual.includes("\n") || (value && actual !== value))
        throw Error(sha + ": missing or mismatched " + key + " trailer");
    }
  }
  console.log("Verified", commits.length, "commits for", agent, model, id);
}
function run() {
  if (action === "ci") {
    const { GITHUB_HEAD_REF, BASE_SHA, HEAD_SHA } = process.env;
    if (![BASE_SHA, HEAD_SHA].every((s) => /^[a-f0-9]{40}$/.test(s)))
      throw Error("Missing PR revisions");
    validate(GITHUB_HEAD_REF, BASE_SHA, HEAD_SHA);
    return;
  }
  if (action === "message") {
    const { kind, agent, model, id } = identity(
      git("branch", "--show-current"),
    );
    if (
      args.length !== 3 ||
      args.some((x) => !x.trim() || /[\x00-\x1f]/.test(x))
    )
      throw Error(usage);
    const type =
      { feature: "feat", experiment: "chore", hotfix: "fix" }[kind] ?? kind;
    const title = type + "(" + id + "): " + args[0];
    if (title.length > 100 || args[0].trim().length < 8)
      throw Error(
        "Use a clear subject of 100 characters or fewer including prefix.",
      );
    console.log(
      title +
        "\n\n" +
        args[1] +
        "\n\nAgent: " +
        agent +
        "\nModel: " +
        model +
        "\nTask: " +
        id +
        "\nTests: " +
        args[2],
    );
    return;
  }
  if (!["status", "start", "check"].includes(action)) throw Error(usage);
  console.log(git("worktree", "list", "--porcelain"));
  console.log(git("status", "--short", "--branch"));
  const descriptions = spawnSync(
    "git",
    ["config", "--local", "--get-regexp", "^branch\\..*\\.description$"],
    { encoding: "utf8" },
  );
  if (descriptions.stdout) console.log(descriptions.stdout.trimEnd());
  if (action === "status") return;
  const [branch, scope] = args;
  if (action === "start") {
    const { id, agent, model } = identity(branch);
    if (!scope?.trim() || args.length !== 2 || /[\x00-\x1f]/.test(scope))
      throw Error(usage);
    git("fetch", "origin");
    const refs = git(
      "for-each-ref",
      "--format=%(refname:short)",
      "refs/heads",
      "refs/remotes/origin",
    ).split("\n");
    const occupied = refs.filter((ref) =>
      ref.toUpperCase().includes("/" + id + "-"),
    );
    if (occupied.length)
      throw Error(
        "Existing task branch. Inspect before resuming or choosing a new slice: " +
          occupied.join(", "),
      );
    const common = git(
      "rev-parse",
      "--path-format=absolute",
      "--git-common-dir",
    );
    const primary = dirname(common);
    const target = join(dirname(primary), basename(primary) + "-" + id);
    if (existsSync(target)) throw Error("Path already exists: " + target);
    const sha = git("rev-parse", "origin/main");
    git("worktree", "add", "--no-track", "-b", branch, target, sha);
    git(
      "config",
      "--local",
      "branch." + branch + ".description",
      agent + " | " + model + " | " + scope + " | base " + sha,
    );
    console.log("Created", target, "on", branch, "at", sha);
    console.log(
      "Enter this folder. Record ownership and affected files in the shared issue or draft PR.",
    );
    return;
  }
  const head = git("branch", "--show-current");
  identity(head);
  git("fetch", "origin");
  const base = "origin/main";
  const fork = git("merge-base", "HEAD", base);
  const changed = (...args) =>
    splitPaths(git("diff", "--no-renames", "--name-only", "-z", ...args));
  const ours = new Set([
    ...changed(fork, "HEAD"),
    ...changed("HEAD"),
    ...splitPaths(git("ls-files", "--others", "--exclude-standard", "-z")),
  ]);
  const theirs = changed(fork, base);
  console.log(
    "Branch",
    head,
    "base",
    fork,
    "origin/main",
    git("rev-parse", base),
  );
  console.log("Local scope", [...ours]);
  console.log(
    "Upstream overlaps",
    theirs.filter((path) => ours.has(path)),
  );
  git("diff", "--check", fork, "HEAD");
  git("diff", "--cached", "--check");
  git("diff", "--check");
  if (git("status", "--porcelain"))
    throw Error("Uncommitted work. Review owned paths before publishing.");
  if (git("rev-parse", base) !== fork)
    throw Error(
      "Update your own branch with origin/main and rerun affected checks.",
    );
  validate(head, base, "HEAD");
  console.log(
    "Clean and current with origin/main. Check other active work and review the diff before pushing.",
  );
}
try {
  run();
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
