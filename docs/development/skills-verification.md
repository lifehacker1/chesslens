# Shared skills verification

**OPS02 · codex-skills · GPT-6 family · 26 December 2026**. The role names in [SKILLS.md](../../SKILLS.md) map to eight repository skills. No account-wide changes or paid schedules were created. The dependent worktree was prepared from the exact [PR 5](https://github.com/lifehacker1/chesslens/pull/5) head `f4010aa` while its application checks ran. The primary checkout and existing stash were left intact.

## Evidence and limits

| Surface | Evidence | Remaining boundary |
| --- | --- | --- |
| Codex | The bundled skill creator validator accepted all eight SKILL.md files. Codex CLI 0.180.0-alpha.5.1 app-server [skills/list](https://developers.openai.com/codex/app-server/) with the worktree cwd and forceReload returned all eight enabled with repo scope. | Metadata discovery only. No model task or UI agent was started. |
| Antigravity | Installed CLI 1.5.27. The files follow the documented [workspace convention](https://antigravity.google/docs/skills/). The CLI help exposed no standalone skills inventory command. | OPS03 requires an actual workspace picker or read-only selection. Codex policy files may be ignored. |
| Dot | [Connected computer file access](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot) supports a file-based handoff when access is granted. The Node reader returns the exact selected instructions from a checkout. | OPS03 requires a connected Dot session. Native automatic discovery is unverified. |
| Portable reader | [Tests](../../scripts/skills.test.mjs) exercise all eight names outside the checkout cwd, reject invalid names, and fail if the UI opt-in setting or index entries disappear. | Reading a file does not guarantee a particular model's decisions. |

The Antigravity and Dot checks deliberately use a read-only role. In a fresh client with the current repository, ask for the feature manager skill to report the current GA11 status and next dependency without editing, prompting other agents or running a UI review. Record client version, workspace SHA, selected file, actual answer and whether selection was native or explicit. Compare with the [task register](../MASTER-TODO.md). If discovery is unavailable, verify a single-file handoff and record the limitation.

Local verification passed all five Node tests, the eight-skill policy check, the register check across 91 tasks and 416 local references, and formatting checks on the changed scripts and workflow. These checks do not replace GitHub's required PR checks.

## Repeatable checks

Run from the repository root on Node 22.12 or newer.

```sh
node scripts/check-register.mjs
node scripts/skills.mjs check
node --test scripts/skills.test.mjs scripts/agent-worktree.test.mjs
node scripts/skills.mjs show chesslens-feature-manager
```

For Codex refresh the skill picker from the intended worktree. Use the bundled skill creator validator when editing manifests. Role files carry the actual procedures. The portable reader prints one file and never invokes a model. The UI role requires a direct request or approved schedule. Routine CI browser tests remain separate.

## Handoff

The [protection record](protection.md) documents IF11. Recheck the tested PR head and active controls before integration. Keep the attribution and register checks intact. A rollback of role content does not roll back the GitHub branch settings. Coordinate any workflow job rename separately to avoid leaving a required context missing.
