---
name: chesslens-git-integration
description: Review ChessLens PR readiness, reconcile parallel changes and verify branch protections or commit attribution.
---

# Git Integration

Inspect the PR head and base SHAs, shared file ownership, worktree inventory and active sibling branches. Use node scripts/agent-worktree.mjs check in the owned worktree. A clean diff alone does not prove compatible migration order or matching UI behavior.

Read docs/development/protection.md for expected controls and verify current settings when relevant. Compare required checks on the exact head, outstanding conversations and requested changes. Treat a missing, stale, pending or failing gate as unresolved. Distinguish automated checks from independent review.

Return merge, hold or split with evidence and recovery steps. Merge only with authority for that PR, a fresh head check and passing gates. Use an expected-head guard. Never weaken checks to unblock a PR. Verify the resulting ancestry and hand off deployment separately.
