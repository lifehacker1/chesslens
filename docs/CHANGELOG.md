# ChessLens change and release record

[Current health](PROJECT-STATUS.md) · [Master register](MASTER-TODO.md)

This is a curated release history. A checkmark in a feature brief is not proof of deployment. Keep the tested commit, deployment run and public verification separate.

## OPS02 and IF11 · skills and main protection

- [Eight portable skills](../SKILLS.md) cover feature planning, implementation, Git, requested UI regression, performance, storage, releases and documentation. [Discovery evidence](development/skills-verification.md) distinguishes verified Codex discovery from additional client checks tracked by OPS03.
- [Protected main](development/protection.md) requires current PRs, three GitHub Actions checks and resolved conversations. Administrators are included. No mandatory independent approval count was introduced.
- The GitHub settings are live independently of the role files. No application, training data or deployment artifact changes are intended.

## OPS01 · workflow and planning

[Contributor workflow](development/workflow.md) introduces isolated agent worktrees, model-aware commit checks and issue/PR templates. The [capacity plan](architecture/scaling.md) maps existing PERF requirements to scoped work. No application migration or production release is part of this change.

### Investigation and handoff

- **Owner** — codex-ops, GPT-6 family, task OPS01, base `19925a7`. Scope covers process docs, templates, Git helpers, workflow checks and the scaling plan. No app or storage migration.
- **Finding** — The main-only rule left concurrent editors sharing an index and build outputs. A branch switch in the same folder would still affect neighbouring agents. The local inventory had one primary worktree and an unrelated stash. The initial remote search returned no open issues or PRs. Neither observation proves sole ownership.
- **Decision** — Use sibling worktrees for isolation, PR metadata for cross-machine coordination and compact handoffs for continuity. Keep Node commands dependency-free. Editing package.json just for aliases would invalidate the public corpus input fingerprint.
- **Evidence** — Temporary repository tests preserved staged work, detected upstream overlap, rejected duplicate task claims and rejected the wrong model. Sandbox Git transport failed on Windows. The same isolated tests passed with local Git transport available. Synthetic register fixtures rejected duplicate IDs, missing dependencies, cycles, missing linked files and incorrect counts.
- **Integration** — [PR #5](https://github.com/lifehacker1/chesslens/pull/5) passed provenance, UI regression and [full validation](https://github.com/lifehacker1/chesslens/actions/runs/51913777482) at `f4010aa` and merged as `1e71523` under [IF11](development/protection.md). The UI agent has no scheduled invocation. The regular release gates are unchanged.

## Coordinate training · deployed at 9460e41

- [CT01–08 and CT13](coordinate-training.md) add Learn → Coordinates, two exercises, timed and unlimited practice, paused recovery, records and a side-specific accuracy map. Full backups carry completed rounds and personal bests. The unfinished round stays local.
- A [Learn regression](../e2e/learning.spec.ts) exposed a development-mode return bug on both viewports. Review the fourth ply of Fool’s Mate, step back to the third in Explain move, open Stockfish setup and return. Coach previously reopened the fourth ply. Separating the coach restore effect from the one-time practice handler keeps the third ply selected during React effect replay.
- Integrated the parallel [calendar rollover](ui-design/calendar-rollover.md) and [master achievements](grandmasters-achievements-v1.md) work through `8fcba95`. The calendar completion fix and trainer were integrated at `0951d3e`. [Pages 51830314985](https://github.com/lifehacker1/chesslens/actions/runs/51830314985) passed after the short-phone correction. See [verification](coordinate-training.md#published-verification).

## 26 December 2026

| Revision | Scope | Verified evidence |
| --- | --- | --- |
| `6fec6b8` | First lazy Learn/Patterns split, with compatible offline release assets. | [PR #8](https://github.com/lifehacker1/chesslens/pull/8) and [Pages 51927590912](https://github.com/lifehacker1/chesslens/actions/runs/51927590912): 288 unit, 198 mobile-first, 195 desktop; [exact public evidence](architecture/lazy-learn-rollout.md#verified-release). |
| `3503ea2` | Restore exact selected calendar row location after Review; preserve day, search, filters and page. | [Pages run 51897752830](https://github.com/lifehacker1/chesslens/actions/runs/51897752830): 288 unit, 195 mobile-first, 192 desktop; [public evidence](ui-design/calendar-review-return.md#hosted-and-public-verification). |
| `308d7f4` | Calendar cancellation, account isolation and offline timezone reload regression tests; no runtime change. | [Pages run 51891424935](https://github.com/lifehacker1/chesslens/actions/runs/51891424935): 288 unit, 194 mobile-first, 191 desktop; [public evidence](ui-design/calendar-interruption-recovery.md#hosted-and-public-verification). |

## 25 December 2026 · newest application work first

| Revision | Scope | Verified evidence |
| --- | --- | --- |
| `12de8c2` | Distinguish fetched archive coverage from missing finish dates, retaining offline and retry behavior. | [Pages run 51820887308](https://github.com/lifehacker1/chesslens/actions/runs/51820887308): 283 unit, 187 mobile-first, 184 desktop; [public verification](ui-design/calendar-undated-coverage.md#hosted-and-public-verification). |
| `8fcba95` | First ten GM profiles, 32 dated FIDE-sourced achievements. | [Pages run 51813391001](https://github.com/lifehacker1/chesslens/actions/runs/51813391001): 282 unit, 186 mobile-first, 183 desktop; exact live asset and catalogue verification in [release notes](grandmasters-achievements-v1.md). |
| `34b626b` | Refresh latest discovers new archives and retains saved activity across failures. | [Pages run 51804354144](https://github.com/lifehacker1/chesslens/actions/runs/51804354144): 281 unit, 185 mobile-first, 182 desktop; [public verification](ui-design/calendar-rollover.md#hosted-and-public-verification). |
| `76f341e` / `445bb6e` | New reserve edition and verified pin. 461 scores added to v5. | [V6 cold replay and prior-version checks](grandmasters-reserve-coverage-v6.md). [Pages run 51797900733](https://github.com/lifehacker1/chesslens/actions/runs/51797900733) passed with 184 mobile and 181 desktop passes, three desktop skips. [Live Pages](https://lifehacker1.github.io/chesslens/) returned HTTP 200. JS `B5fTLXiH`, CSS `B4qAwg_F` and the [Expanded pointer](https://lifehacker1.github.io/chesslens/data/master-packs/pilot.json) `ef4be555…25e58b0` matched the local build. |
| `5126821` | Two connected Anand passed-pawn decisions with historical and stronger continuations. | [Successful Pages run](https://github.com/lifehacker1/chesslens/actions/runs/51782960182) and [public verification](anand-passed-pawn-coaching-2026.md). |
| `fc92188` | Persistent Chess.com activity, generation, resume, and reuse of archive downloads. | [Successful Pages run](https://github.com/lifehacker1/chesslens/actions/runs/51776503899) and [production evidence](ui-design/calendar-persistence.md). |
| `3994a17` / `0ca1ad0` | V5 expanded to 10,268 games while retaining v4 pins. | [Release evidence](grandmasters-editorial-coverage-v5.md) and [Pages](https://github.com/lifehacker1/chesslens/actions/runs/51766560225). |
| `5fa9fa5` | Preserve collection filters when reopening Saved after portrait reload. | [Successful replacement](https://github.com/lifehacker1/chesslens/actions/runs/51756656784) with 178 mobile and 175 desktop passes, three desktop skips. Audit reran 271 unit and 16 Games checks plus production build at this revision. |
| `d93d842` | Calendar drill-down, shared ordinals, Windows module and fixture fixes. | [Failed deployment](https://github.com/lifehacker1/chesslens/actions/runs/51753640918) on archive-library and library-progress mobile checks. The replacement above includes the fixes. |
| `49b903a` / `9724ba3` | Source ledger, frozen editorial roster, provisional Anand batch and Beginner validation. | [Pages](https://github.com/lifehacker1/chesslens/actions/runs/51745192165) and [benchmark](https://github.com/lifehacker1/chesslens/actions/runs/51745192146) passed at 49b903a. No named bot release. |

## Earlier milestones

- [Delivery phases](delivery-roadmap.md), [reliability](reliability-release.md), [backup and sync](backup-sync-release.md), [library](games-library-release.md) and [workflow release](roadmap-completion-release.md) preserve the original October–November scope.
- [Review scoring foundation](review-scoring-v2.md) preceded [v4 evidence](ui-design/next-wave-review.md). [Master Openings](master-openings.md) and [separate position practice](learn-position-practice.md) introduced reusable board handoffs.
- [UI history](ui-design/progress.md), [portrait changes](ui-design/audits/cross-tab-2026-12-24/portrait.md) and [calendar captures](ui-design/audits/games-calendar/README.md) retain prior visual decisions. Use newer calendar persistence records for storage behaviour.
