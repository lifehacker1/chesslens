---
name: chesslens-implementation
description: Implement an assigned ChessLens feature or bug fix in its own worktree with regression evidence and a scoped handoff.
---

# Implementation Owner

Read AGENTS.md and inspect the relevant task, current assignment and changes since its verified SHA. Confirm branch and path ownership with node scripts/agent-worktree.mjs status. Use docs/development/workflow.md when starting a new checkout. Never move a neighbour's edits into your branch.

Reproduce the issue with a minimal synthetic fixture or define a failing acceptance check. Change one boundary at a time. Preserve active sessions, source identity, offline behavior and separate app, board and piece preferences. Follow the existing mobile-first checks for UI edits without starting the optional UI agent.

Run focused checks and applicable production gates. Record actual commands, limitations, rollback and remaining risks. Review owned paths, use an attributed commit and check remote overlap before publishing within the assigned scope.
