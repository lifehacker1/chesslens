---
name: chesslens-release-verification
description: Verify ChessLens GitHub Pages deployment, artifact identity and published behavior for a specific integrated revision.
---

# Release Verification

Identify the integrated SHA and its Pages workflow. Keep PR checks, main build, deployment and public verification separate. Check job conclusions, skipped coverage and tested artifact identity. For a failed deployment identify the last verified release and the first actionable failure.

Use a fresh browser context or uncached public response. Compare release assets and any affected catalogue pointer with the tested artifact. Smoke-test only the requested behavior with synthetic state. Investigate service-worker staleness separately from missing commits. Do not start the optional visual review or disrupt user sessions.

Record SHA, run URL, evidence, verified behavior, time, exceptions and rollback recommendation in the release handoff. Never trigger redeployment, rollback or unrelated publishing without authority.
