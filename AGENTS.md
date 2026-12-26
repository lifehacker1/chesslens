# Repository workflow

Use [the shared skill index](SKILLS.md) to select one role when needed. Clients without native skill discovery can read the selected SKILL.md directly. Do not load all skills or start other agents by default.

Read [the Git workflow](docs/development/workflow.md) and [role and investigation guide](docs/development/agent-roles.md) before starting. These rules apply to every agent and to “continue”.

1. Introduce yourself with a unique agent name, role, reported LLM model and task ID. Use the known family if that is all the runtime discloses, or `unknown` with a reason. Never invent a version. Keep the Git author identity unchanged.
2. Assume concurrent work. Inspect staged and unstaged files, stashes, worktrees, local and remote history, active issues and PRs. Read the [backlog](docs/MASTER-TODO.md), latest handoff and relevant notes. Verify whether the task already landed. Preserve other contributors’ state and do not switch their checkout.
3. Claim one outcome and identify paths, dependencies, worktree, base SHA and collision risks. Use an isolated worktree and `type/agent/model/ID-description` branch off fetched origin/main. Use a PR for every change. [Protected main](docs/development/protection.md) requires a current base, three checks and resolved conversations, including for admins. Never force-push.
4. Document material findings, evidence, alternatives, decisions and remaining risks concisely. Keep personal data out of Git. Do not spawn agents, reuse a claimed task or merge someone else's active work merely because a role exists.
5. Test the affected flow. Review the exact diff and commit only owned paths with a meaningful subject and Agent, Model, Task and Tests trailers. Run the workflow checks, fetch again, reconcile and retest overlaps. Use a PR to main. Record implementation, review, merge, deployment and public verification separately.

## Context and invocation limits

- Start from the current task row, latest short handoff and changes since its verified SHA. Read only the sections needed for the next decision. Do not reread prior investigations by default. Reopen the smallest relevant record when evidence is missing, contradictory, invalidated by a relevant change or needed to explain a failure or explicit audit. Record why and link the result.
- Update the handoff with the verified SHA, decision, outstanding risk, next action and evidence link. Keep logs and repeated screenshots outside agent prompts. Use deterministic scripts before requesting another model pass.
- The UI regression **agent** is opt-in only. Invoke it only on an explicitly approved schedule or a direct request for UI regression. “Continue”, code edits, PR creation and CI failures do not trigger that agent. No schedule is configured by this document. Existing automated CI checks and the implementation owner's required tests remain in force.

## UI consistency guardrails

- Before visual work, read docs/ui-design/README.md and its linked design system, behavior contract and release checklist.
- Use semantic theme tokens; keep app appearance separate from board and piece preferences.
- Preserve chess/engine/storage behavior, accessible names and stable test selectors. Theme switching must not remount games or duplicate searches.
- Prototype code and generated images are design references, not verified gameplay or production screenshots.
- Do not add mockup clocks, ratings or hints as part of styling.
- Run checks appropriate to the change; record limitations honestly. Physical Android acceptance is required before making a new theme the default.
- Read docs/ui-design/migration-gates.md before any theme migration. Run npm run test:ui for affected UI flows and retain the full browser release gate.
- Do not suppress failures with new skips/retries or bulk screenshot updates. Diagnose regressions; keep existing assertions meaningful.
- CI configuration alone is not branch protection. Never claim local checks or a proposed theme test have run unless executed.
- Before revisiting a migrated page, use docs/ui-design/migration-checklist.md and the linked audit records. Capture and document the unchanged page first; verify rendered styles, board-coordinate parity, state preservation and error recovery after fixes.
