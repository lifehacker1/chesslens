# Reusable development records

Use the [feature issue](../../.github/ISSUE_TEMPLATE/feature.md), [bug issue](../../.github/ISSUE_TEMPLATE/bug.md) and [PR checklist](../../.github/pull_request_template.md). Small tasks can stay in a single PR description. No second status spreadsheet is required.

## Ownership and handoff

| Field | Record |
| --- | --- |
| Task and stage | ID, current state, issue and PR links, updated UTC |
| Identity | Unique agent, runtime model label, model slug, owner, reviewer and integration owner |
| Isolation | Branch, base SHA, worktree basename, reserved ports and owned paths |
| Coordination | Dependencies, shared contracts, collision risks and agreed merge order |
| Handoff | Tested SHA, completed work, unfinished work, blockers, next check, rollback |

Use the sequence Backlog → Design → Ready → Claimed → Implementing → Self-review → PR → Integration → Merged → Deployed → Verified. These are issue and PR milestones. Use existing master backlog statuses for scoped outcomes. A completed implementation can still await deployment.

### Current handoff · replace on update

Task and owner / verified SHA / last decision / evidence links / changed assumptions / remaining risk / next action and owner. Record the reason if older evidence must be reopened. Keep historical findings linked, not duplicated.

## Architecture decision

Record ID, date, author, status and affected features. Describe the problem and constraints, alternatives with measured tradeoffs, decision, data compatibility, failure modes, reversal, observability, validation gates and revisit criteria. Put substantial decisions in `docs/architecture/` and link them from the owning task.

## Release verification

Record PR, tested revision, integrated SHA, build run, mobile and desktop results including skips, artifact identity, migration checks, known limitations, public URL, independent smoke test, verifier and UTC. State whether the feature is implemented, merged, deployed and independently verified. Document recovery or rollback and link follow-ups. Do not use a successful build alone to claim public availability.
