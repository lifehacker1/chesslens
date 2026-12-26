# ChessLens skill index

Use one role at a time. Start with [AGENTS.md](AGENTS.md), the assigned task row and the latest handoff. Read just the selected skill body and relevant changes. These files are instructions. They do not launch agents, spend a model call by themselves, grant access or authorize a merge.

| Need | Skill |
| --- | --- |
| Prioritize, check ownership, plan a feature | [chesslens-feature-manager](.agents/skills/chesslens-feature-manager/SKILL.md) |
| Implement a scoped fix or feature | [chesslens-implementation](.agents/skills/chesslens-implementation/SKILL.md) |
| Review a PR, conflicts or protection settings | [chesslens-git-integration](.agents/skills/chesslens-git-integration/SKILL.md) |
| Review visuals on direct request or approved schedule only | [chesslens-ui-regression](.agents/skills/chesslens-ui-regression/SKILL.md) |
| Measure latency, memory or engine cost | [chesslens-performance-audit](.agents/skills/chesslens-performance-audit/SKILL.md) |
| Verify schema, migration or backup safety | [chesslens-storage-migration](.agents/skills/chesslens-storage-migration/SKILL.md) |
| Verify a merged release on Pages | [chesslens-release-verification](.agents/skills/chesslens-release-verification/SKILL.md) |
| Update evidence, backlog or handoff | [chesslens-documentation](.agents/skills/chesslens-documentation/SKILL.md) |

## Use from a project checkout

**Codex.** Open the updated repository or worktree in a fresh session. Use `$chesslens-feature-manager Plan GA11 using the latest handoff.` The UI reviewer has implicit invocation disabled in its Codex policy. Verify discovery through the skill picker or [skills/list](https://developers.openai.com/codex/app-server/) with the active worktree as cwd. Check for a same-name user skill if the wrong revision appears.

**Antigravity.** Open the folder containing this file as the workspace. Request the skill by name, for example “Use chesslens-git-integration to review the current PR without merging.” The [workspace skill path](https://antigravity.google/docs/skills/) is shared with Codex. Confirm that the selected skill comes from this checkout. The explicit-only UI rule is also in the instructions because a client may ignore Codex metadata.

**Dot or another file-capable assistant.** Give the client repository access through an approved connected computer or checkout. Use this prompt:

> Read AGENTS.md and SKILLS.md in ChessLens. Select chesslens-feature-manager. Read only its SKILL.md, current task and latest handoff. Report the next unclaimed task and dependencies without changing files or launching agents.

If hidden paths are unavailable, run `node scripts/skills.mjs list` and `node scripts/skills.mjs show chesslens-feature-manager` in the repo. This prints the instructions for one role. If the client has no filesystem or shell access, provide that single output and the task handoff. No native Dot discovery or automatic scheduling is assumed.

## Maintenance

Each folder contains one short SKILL.md and Codex interface metadata. Keep shared policies in [the workflow](docs/development/workflow.md), [roles](docs/development/agent-roles.md) and [protection record](docs/development/protection.md). Run `node scripts/skills.mjs check` after edits. The check covers the index, folder/name agreement, explicit prompts and the UI invocation policy. It does not demonstrate native runtime selection. Never start a UI review just to test installation. No UI agent schedule is configured.
