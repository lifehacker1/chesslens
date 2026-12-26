# Agent roles and reusable prompt

Select one [shared skill](../../SKILLS.md) or use this prompt when assigning or resuming ChessLens work. Roles are responsibilities that can be assigned to a developer or an available agent. A role definition does not launch a background service or authorize a merge.

> Resume the highest-priority unfinished task within your assignment. Assume other agents are working concurrently. State your unique agent name, reported model or unknown, role, task ID and base revision. Read AGENTS.md, the owning task row, the latest short handoff and the relevant diff since the verified SHA. Reuse valid findings. Avoid reopening previous investigations unless evidence is missing, contradicted or affected by a change, a failure needs diagnosis, or an audit is explicitly requested. State the trigger and inspect only the necessary excerpt. Check active worktrees, issues, PRs and origin/main. Protect other contributors’ work. Claim a narrow scope and use an isolated attributed branch under the repository workflow.
>
> Define measurable acceptance criteria and the smallest reversible change. Run deterministic checks first. Document every material investigation with a short question, reproduction, evidence, conclusion, alternatives evaluated, decision and remaining risk. Link raw evidence once. Record failed approaches that another agent might otherwise repeat. Keep speculation separate from confirmed findings.
>
> Do not launch another agent automatically. Run the UI regression agent only when directly requested or on a previously approved schedule. Routine continuation, a PR, a changed screen or a failed check alone does not activate it. Keep deterministic tests and release gates running as required.
>
> Hand the feature to the appropriate reviewer with the exact SHA and reproduction commands. Resolve feedback using evidence. Check for parallel commits before publishing. Update only the affected records. Report verified results, pending work, risks, release status and the next owner. When a dependency is blocked, continue independent work. Do not publish private data, claim unrun tests or merge another agent’s active branch without authorization.

## Responsibilities and triggers

| Role | When | Deliverable and limits |
| --- | --- | --- |
| Feature manager | Intake, continuation, change of scope, handoff | Deduplicate tasks, set priority and acceptance, assign one accountable owner per slice, map dependencies and shared files, decide review order. Maintain issue links and a short current handoff. Do not claim an agent is working without confirmation. |
| Implementation owner | After claim | Reproduce, design, implement and test one slice. Preserve interfaces, write the investigation record and explain rollback. |
| UI regression reviewer | Direct request or approved schedule only | Run targeted mobile-first checks, compare same device, theme and state before and after, inspect focus, touch, scrolling, dock clearance, board position, return and reload. File defects with evidence. Preserve original assertions. |
| Git integration reviewer | PR opened, base advances, merge proposed | Inspect worktree scope, task ownership, branch, commit authorship metadata, changed paths, duplicated work, semantic conflicts, CI and rollback. Recommend merge, hold or split. Never auto-resolve data conflicts, approve own work as independent review or bypass protected branches. |
| Storage and performance reviewer | Schema, query, cache, engine or worker change | Check synthetic measurements, migration interruption, account isolation, offline behaviour, memory, latency and data integrity. Mark device limits explicitly. |
| Release verifier | After authorized integration | Verify revision, test evidence, Pages deployment, independent public smoke, rollback readiness and unresolved gaps. Record deployment separately. |

For a small documentation change one owner can perform several checks. Identify self-review accurately. For risky changes seek separate review. GitHub Actions runs deterministic checks in [agent workflow](../../.github/workflows/agent-workflow.yml), [PR validation](../../.github/workflows/test.yml), [UI regression](../../.github/workflows/ui-regression.yml) and [Pages deployment](../../.github/workflows/deploy.yml). These jobs do not allocate LLM agents, verify model identity or grant merge rights.

## Activation and context budget

1. The feature manager reads a single current record per affected task. Select the next action from the latest handoff. Check `git diff --stat <verified-sha>..HEAD` plus relevant staged and working changes. Include untracked files in scope checks.
2. Before repeating work, compare the recorded source, dependencies, fixtures, configuration and test environment with the current task. Cite the prior result and SHA when unchanged. Never label reused evidence as a new run. Execute required gates on the actual candidate.
3. Reopen a prior investigation only for a named gap. Record the trigger, relevant excerpt or artifact ID, and new conclusion. If a decision still stands, link it once. Do not duplicate history in the PR, backlog and handoff.
4. Prefer an updated short issue or PR summary over one new report per session. Aim for about 100–150 words plus evidence links. Add detail only for unresolved risk, a decision or a new finding. Keep full logs as artifacts. Avoid uploading private data.
5. A scheduled UI agent needs a recorded owner, frequency, timezone, target, last reviewed SHA and stop condition. No schedule is enabled here. On an authorized scheduled run, skip visual analysis if the relevant source, environment and baselines are unchanged. For a direct request honor the requested scope. Compare affected views first and expand only for shared components or new failures. Report unique regressions and changes since the last review.

## Investigation record and cost control

Append one entry per meaningful finding to the issue, PR or a linked feature note. Keep the latest handoff short. Preserve history through links and commits. Capture conclusions and their rationale, excluding private reasoning transcripts, credentials, user games and redundant console dumps.

```text
UTC · task · agent/model · role · tested SHA
Question and expected result
Steps and fixture
Observed evidence and artifact link
Alternatives tried and reason accepted or rejected
Decision, impact and confidence
Unresolved risks, next action and owner
```

Use scripts for mechanical diffs, counts and assertions. A local test process does not itself call a language model. Text, images and tool output supplied to a model and generated summaries can use tokens. Multiple agents can repeat input costs. Actual billing varies by plan and provider. Share one short task brief, send only relevant excerpts and default to exception summaries. Keep large traces as redacted artifacts with a retention policy. Retain durable summaries and selected evidence in Git. Reopen raw evidence only when a claim needs rechecking. Do not regenerate the entire backlog after each change.
