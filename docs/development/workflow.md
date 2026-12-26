# Parallel development and Git

[Operating rules](../../AGENTS.md) · [Backlog](../MASTER-TODO.md) · [Open work](https://github.com/lifehacker1/chesslens/issues?q=is%3Aopen) · [PR queue](https://github.com/lifehacker1/chesslens/pulls) · [Templates](templates.md)

## 1. Identify and claim a task

Use the [context and activation rules](agent-roles.md#activation-and-context-budget). On continuation, start with the latest handoff and the delta. Leave historical investigations closed unless the task requires a specific lookup.

At the start of work and on “continue”, give the agent a unique, readable name. Include a short suffix if several agents have the same role. State the agent name, actual model, task ID, expected paths and branch in the work record. Keep Git author and authentication unchanged.

Use **type/agent/model/ID-short-description**. Lowercase agent and model slugs retain digits and hyphens. Model slugs may also contain dots. Use the exact model label available to the runtime in the issue or PR and normalize unsupported characters to hyphens in Git. If only a family is known, record that limitation. If the runtime hides the model use `unknown` and explain why. Never infer the model from the editor or the account. A human-only PR can use their handle and `human`. The metadata is self-reported.

| Change | Example |
| --- | --- |
| Feature | `feature/coach-one/gpt-6/CT09-adaptive-drills` |
| Fix or urgent recovery | `fix/mobile-two/unknown/NG04-clock-start` or `hotfix/release-one/unknown/IF11-recover-deploy` |
| Performance | `perf/library-one/gpt-6/PERF-02-index-page` |
| Internal work | `refactor`, `docs`, `test`, `chore` and `experiment` follow the same pattern |

The examples are illustrative. Check [active issues](https://github.com/lifehacker1/chesslens/issues) and [open PRs](https://github.com/lifehacker1/chesslens/pulls) before claiming. One issue per outcome is the live ownership record. A draft PR can serve for small changes. When publishing is unavailable, use the local branch description and note that remote ownership is unconfirmed. Do not mark someone else’s task abandoned based on age. Agree on a handoff first. The master register tracks deliverables. The [team board](../chesslens-team-board.md) preserves historical context.

## 2. Isolate before editing

Inspect the current workspace. Do not switch its branch, clear its index, stash other changes or stop another agent’s processes.

```sh
git status --short --branch
git diff --cached --stat
git stash list
git fetch origin
git log -5 --oneline origin/main
git branch -avv
node scripts/agent-worktree.mjs status
```

Claim the scope before starting. Example for a future approved task, from the primary checkout:

```sh
node scripts/agent-worktree.mjs start perf/library-one/gpt-6/PERF-02-index-page "GA11 metadata query and tests only"
cd ../chesslens-PERF-02
git status --short --branch
```

The [helper](../../scripts/agent-worktree.mjs) uses the primary folder name and task ID to create a sibling worktree from the fetched main SHA. It records local ownership in the branch description. It refuses matching local or fetched origin task IDs and existing destinations. A stale remote reference may require confirmation with the owner. The helper cannot reserve across independent clones. Publish the issue or draft PR early and check for races. If the branch already exists, inspect the owning checkout or choose a distinct agreed subtask. Never use `--force` to bypass worktree ownership.

Use separate dependencies, browser profiles, database fixtures, dev and preview ports, dist, coverage and test output. Run `npm ci` inside the worktree for app changes. The workflow helper needs only Git and Node 22.12+. Coordinate CPU-heavy engine, benchmark and full catalogue verification runs, even between folders. Use a unique `CHESSLENS_TEST_PORT` and avoid a shared server. Worktrees share refs, Git configuration and stashes, including across agents.

## 3. Agree on boundaries

- The feature owner defines expected behaviour, non-goals, paths, dependencies, migration and rollback. Use one coherent work item per PR.
- The integration owner coordinates shared boundaries such as app root, shared CSS, IndexedDB schema, workers, service worker, workflow files and aggregate status counts. Agree on an interface and merge order before concurrent edits. Parallelize independent fixtures, callers and docs after that agreement.
- The reviewer checks the diff, user experience, data safety, evidence and recovery plan. The release owner verifies the merged SHA on Pages. Record when only self-review was available.
- When the owner or model changes, preserve prior commits. Finish and integrate the existing slice or explicitly hand off to a separately identified follow-up task off the integrated base. Record predecessor, outstanding files, model, tests and remaining risks. Do not rewrite attribution or silently adopt an active branch.

## 4. Commit a reviewable change

Use `type(ID): imperative action and concrete outcome` within 100 characters. Allowed commit types are feat, fix, perf, refactor, docs, test, chore, build and ci. Explain the reason and any compatibility or migration consequences. Add one trailer each for Agent, Model, Task and Tests. Tests must describe actual results or a reason for missing coverage. Avoid generic subjects like “changes” or “continue”.

```text
perf(PERF-02): Read one metadata page when Saved opens

Keep full PGNs and analysis out of the list query. Fall back to the old reader during backfill.

Agent: library-one
Model: gpt-6
Task: PERF-02
Tests: Example only, replace with executed checks and results
```

Generate a message from the current branch. The helper never stages, commits or pushes. In PowerShell, store the text in a variable to preserve line breaks.

```powershell
$message = node scripts/agent-worktree.mjs message "Read one metadata page when Saved opens" "Limit initial reads during backfill." "Replace with verified results" | Out-String
git add -- <owned-paths>
git diff --cached --check
git diff --cached
git commit -m $message -- <owned-paths>
node scripts/agent-worktree.mjs check
git diff --stat origin/main...HEAD
git push -u origin HEAD
```

Replace all placeholders. Inspect new files too. Before pushing, check the remote topic tip and active PRs again. The check fetches origin, reports paths also changed on main, rejects a dirty checkout, a stale base, whitespace errors and mismatched first-parent non-merge commits. If main advances, merge origin/main into the clean owned branch, inspect conflicts, rerun affected checks and recheck. If the remote topic diverges, coordinate with its owner. Do not force-push. A clean automatic merge still needs semantic review.

## 5. Validate, integrate and release

Run `node --test scripts/agent-worktree.test.mjs` and `node scripts/check-register.mjs` for workflow changes. For application changes run unit, production build and applicable browser checks against the same revision. Run mobile first, retain desktop coverage, test offline on a production preview and follow [UI gates](../ui-design/migration-checklist.md). No weakened assertions, blanket snapshot updates or new skips to conceal failures.

Use a PR to main for agents. Direct pushes are reserved for an explicitly authorized isolated low-risk exception. Do not use an exception for concurrent development, migration, shared UI, caching, engine, service-worker or workflow edits. Include the [PR checklist](../../.github/pull_request_template.md), base and tested SHA, actual model label, evidence and rollback. Keep the final squash subject and trailers or preserve the original commits in a merge. After review and green applicable checks, the authorized integration owner merges. Verify main’s build, Pages run and public behaviour separately. Only remove a clean, owned worktree after integration and handoff. Never delete an unmerged branch or another agent’s worktree.

PR automation validates the naming and trailer convention. It cannot establish the real model, sole ownership, code quality, GitHub branch protections or deployment. IF11 tracks repository controls. Recommended settings after observing real checks are required PRs, passing workflow and app gates, updated branches, one independent approval when available, and disabled force pushes. Review bypasses and single-maintainer recovery before enabling enforcement.
