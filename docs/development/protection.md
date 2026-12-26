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
