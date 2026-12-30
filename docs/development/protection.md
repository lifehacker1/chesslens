# Main protection · IF11

## Verified configuration

On 26 December 2026 the integration owner checked the public lifehacker1/chesslens repository using the authenticated GitHub API. The initial main branch had no classic protection or listed ruleset. A second check immediately before writing found no intervening protection. GitHub then returned the following [main protection](https://github.com/lifehacker1/chesslens/settings/branches) settings.

| Control | Read-back |
| --- | --- |
| Updates | Pull requests required, including administrators |
| Approval count | 0 required approvals. Two write-capable accounts do not establish independent reviewer availability. Seek independent review for high-risk changes. |
| Required checks | `test`, `ui-regression`, `provenance`, each pinned to GitHub Actions app ID 15368 |
| Base currency | Strict, update against main and rerun when the base advances |
| Review threads | Resolution required |
| Force pushes and deletion | Disabled |
| Exceptions | Administrator enforcement on. No custom bypass list requested. An administrator can still edit repository settings. |

These checks refer to [PR validation](../../.github/workflows/test.yml), [browser UI gate](../../.github/workflows/ui-regression.yml) and [branch attribution](../../.github/workflows/agent-workflow.yml). The UI gate is deterministic CI and does not invoke the optional UI review agent. An attribution check verifies declared strings, not a model’s identity. A successful check cannot certify sole ownership.

## Change control

Verify the [protection endpoint](https://docs.github.com/en/rest/branches/branch-protection#get-branch-protection), applicable rulesets and actual PR check names before relying on a historical snapshot. Review required contexts on the exact PR SHA. Use an isolated owned worktree to merge origin/main when stale. Resolve open conversations and inspect reviews before an authorized merge. Never test protection by trying to overwrite or delete main.

If a check is renamed, keep the old context active while the replacement runs on a real PR. Verify the provider, update protection under repository-owner authorization, read it back and only then retire the old job. If the gate fails, fix the underlying cause and rerun. Preserve existing controls when applying later settings. Record approvals, old values, new values and a rollback plan without credentials. No user account, token, reviewer invitation or local hook is created by these settings.

## Full PR job budget · PERF-36 / IF01 / IF11

[Issue #78](https://github.com/lifehacker1/chesslens/issues/78) · dot-ci-budget / unknown (runtime model undisclosed); base `32066251cad93401e7cfb4e151585c336407b604`.

The full PR job cancelled at its 30-minute job-level limit near the final desktop cases in three successive changes: [#73](https://github.com/lifehacker1/chesslens/pull/73), [#75](https://github.com/lifehacker1/chesslens/pull/75) ([run 52321504369](https://github.com/lifehacker1/chesslens/actions/runs/52321504369)) and [#77](https://github.com/lifehacker1/chesslens/pull/77) ([run 52344220688](https://github.com/lifehacker1/chesslens/actions/runs/52344220688)). The first #77 attempt passed 278 mobile cases and reached desktop case 270 before the exact 30-minute cancellation; the unchanged retry completed 370 unit, 278 mobile, 275 desktop (three existing desktop skips), artifact comparison and all protected checks. #77 Pages run 52354924973 passed all 923 checks and deployed exact merge; actual artifact 18075194888 SHA-256 `cb32f40312b7db045b67d7104958ca4b93c59b6c0a244eb370fc5c4c70f785cb` matched the candidate fingerprint `89c1beb535aeba6b834fc0a97909a11c21882037b3a7637289e4114cc39b7ed9` across 8,742 files; all 8,700 corpus files and CSS matched the previous artifact, and 21 public responses matched the tested ZIP.

**Decision:** raise only the full PR job's maximum elapsed budget from 30 to 45 minutes; a successful job still exits immediately. This allows ordinary host variance without repeatedly consuming an entire run. The separate UI gate has been comfortably within its 25-minute budget; Pages has no explicit 30-minute limit. Keep both unchanged, keep mobile first, desktop second, single tested artifact comparison, identical test settings and assertions, and all existing required check names, permissions and protection settings. No per-test timeout, skip, retry, or runner count changes. A true failing or hung test remains a failure; a longer maximum may consume more runner time if the job genuinely hangs. If needed, revert this one YAML value. Decomposing the full gate could improve turnaround but would require coordinating artifact identity and protection contexts; out of scope for this narrow fix.

Local semantic comparison uses parsed YAML, replacing only the candidate timeout in memory with 30 and asserting complete identity with the exact base workflow. A textual check also requires that single-line delta, plus unchanged UI/deploy/provenance workflows, Playwright configuration and application/test source. Run project register, skill and isolated worktree checks. Hosted full CI and actual deployment verification are required; no local browser rerun is claimed for this workflow-only change.

## UI PR job budget · LE21 / IF01 / IF11

[PR #135](https://github.com/lifehacker1/chesslens/pull/135), candidate `386dd2e70affc623334fb2c3d1364db42322883b`: [full run 52713282287](https://github.com/lifehacker1/chesslens/actions/runs/52713282287) passed 461 unit, 308 mobile and 305 desktop checks (three existing desktop skips) and artifact comparison. The separate [UI run 52713282327](https://github.com/lifehacker1/chesslens/actions/runs/52713282327) passed 461 unit and all 179 mobile UI cases, then cancelled during desktop near its 25-minute job ceiling (08:37:15 checkout, 09:02:21 cancellation UTC), without an assertion failure reported. The earlier PERF-36 assumption that 25 minutes was comfortable no longer holds.

Raise only the UI job maximum elapsed budget from 25 to 45 minutes, matching the full PR job. Keep context names, test commands, mobile-first ordering, workers, existing assertions, per-test timeouts, artifact comparison, permissions and protection unchanged. Successful jobs still finish immediately. Roll back the one YAML value if warranted; no runtime or deployment workflow change. Local workflow check and protected rerun of the exact revised candidate are required.
