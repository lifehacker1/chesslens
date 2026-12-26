# Contributing to ChessLens

Select a [shared skill](SKILLS.md) if applicable. Start with [AGENTS.md](AGENTS.md), the [master backlog](docs/MASTER-TODO.md) and the [parallel development guide](docs/development/workflow.md).

1. Check existing work and claim one scoped outcome. Use the [feature](.github/ISSUE_TEMPLATE/feature.md) or [bug](.github/ISSUE_TEMPLATE/bug.md) form.
2. Use a separate worktree and an attributed branch. The branch identifies the kind of change, agent, model and task. Use your real human Git identity for authorship.
3. Review [acceptance and handoff templates](docs/development/templates.md). Run appropriate checks, commit only your paths and submit a [pull request](.github/pull_request_template.md).
4. Keep [implementation](docs/MASTER-TODO.md), [merge and deployment](docs/CHANGELOG.md) and live verification distinct.

See the [architecture plan](docs/architecture/scaling.md) before changing startup, data storage, caching or background jobs. Never attach a personal PGN, private backup, access token or unredacted browser trace.
