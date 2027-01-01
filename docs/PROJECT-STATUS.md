# ChessLens project health

**Audit baseline** — [76f341e](https://github.com/lifehacker1/chesslens/commit/76f341ea619533e8f9fac315193b8040cbe9888b) on main, 25 December 2026. The original audit covers that revision. Counts below also include the [coordinate trainer](coordinate-training.md) follow-up and calendar work through `3503ea2`. Later deployments belong in the [release log](CHANGELOG.md).

**Development** — [OPS01](development/workflow.md) introduces agent and model attribution, isolated worktrees, an [investigation record](development/agent-roles.md) and [planned scaling phases](architecture/scaling.md). [IF11](development/protection.md) records live main protection. [OPS02](../SKILLS.md) packages eight roles. OPS03 tracks live Antigravity and Dot checks.

**Next decision** — [GA06](ui-design/calendar-undated-coverage.md) is live and publicly verified. GA07 [cancellation, account isolation and offline timezone reload](ui-design/calendar-interruption-recovery.md) passed hosted and public verification. [Review return](ui-design/calendar-review-return.md) repaired the filtered second-page scroll jump and passed hosted/public verification. [GA11](personal-library-capacity.md) measured personal-library scale before any indexed storage migration; [IF12](architecture/lazy-learn-rollout.md) shipped the first lazy Learn/Patterns split; broader route/data activation and [LE13 usage-aware caching](architecture/learn-metadata-cache.md) remain open beyond the first Expanded catalogue metadata slice, alongside GA07 filter/physical-device cases. No active P0 was reproduced. Android, credentialed Drive recovery and player-model validation remain open.

[Master backlog](MASTER-TODO.md) · [Roadmap](ROADMAP.md) · [Issues](KNOWN-ISSUES.md) · [Top ten](IMPROVEMENTS.md) · [Debt](TECHNICAL-DEBT.md) · [History](CHANGELOG.md)

## Delivery dashboard

| Workspace | Total | Completed | Partial | In progress | Pending | Blocked | Proposed | Deferred | Obsolete |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Review | 6 | 4 | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| Games | 11 | 6 | 3 | 0 | 0 | 0 | 1 | 0 | 1 |
| New Game | 7 | 5 | 0 | 0 | 1 | 0 | 1 | 0 | 0 |
| Learn | 36 | 26 | 6 | 0 | 4 | 0 | 0 | 0 | 0 |
| My Patterns | 4 | 2 | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| Settings | 5 | 3 | 0 | 0 | 0 | 1 | 1 | 0 | 0 |
| Engine and bots | 8 | 3 | 0 | 0 | 2 | 2 | 0 | 1 | 0 |
| Grandmasters | 11 | 4 | 4 | 0 | 2 | 0 | 1 | 0 | 0 |
| Infrastructure | 15 | 6 | 3 | 0 | 3 | 0 | 2 | 1 | 0 |
| All | 103 | 59 | 18 | 0 | 12 | 3 | 8 | 2 | 1 |

These are counts of scoped outcomes, not a product completion percentage. The total includes ideas, deferred work and one superseded navigation task. **30 items have remaining planned implementation or validation work** across Partial and Pending, plus three blocked gates. In progress requires evidence of a specific active task. A parallel contributor and a running release do not establish ownership of a particular next feature.

## Workspace review

| Area | Verified capability | Boundary and next check |
| --- | --- | --- |
| Review | Board replay, move icons, autoplay, tactical arrows, alternative lines and summary/timeline under Insights. Expected-score v4 has negative tests. | RV04 needs four annotated comparisons. RV06 would explain changed verdicts. Never present model estimates as proprietary service ratings. |
| Games | Three sources, current review highlight, 30-row pages, saved collections, draft recovery, filtered analysis and PGN export. Portrait Recent and Saved are distinct. The [persistent calendar](ui-design/calendar-persistence.md) supersedes the session-only prototype. | GA06 is live and publicly verified. GA07 covers interrupted operations. GA08 still needs long labels and very large ordinals. GA11 measures large-library capacity; indexed/lazy loading and backup migration are not yet shipped. Year overview counts unfiltered activity while the day view follows list filters. |
| New Game | Direct setup, side and engine choice, time categories, two elapsed clocks when untimed, promotion picker, history, Hint, Undo and deferred play. NG07 corrects new flag-fall draws against the bare king after NG06 reader compatibility. | Confirm first launch and pause behaviour on a real device under NG04. Retain legal-input and active-session guards. |
| Learn | [Coordinate drills and accuracy heatmaps](coordinate-training.md), dedicated Practice, [38 opening lines](opening-coverage-v1.md), separate Middlegames, [30 audited endgames](endgame-correctness-v1.md) plus [winning triangulation](winning-triangulation-v1.md), championship decisions, [connected timed rehearsals](championship-rehearsal-v1.md), full-game sparring, [verified promotion tactics](underpromotion-tactics.md), [playable alternative defences](tactic-defence-practice-v1.md), model replay, position-practice recovery, a shared assessment overview and [four-stage training pathway](progressive-training-pathway-v1.md). | CT09–12 cover adaptive practice, scorecard integration, memory and audio. LE06–09 and LE11–12 retain exact coverage, explanations, full-game training and layout work. Candidate moves and short drills do not establish mastery. |
| My Patterns | Historical dates, recurring positions, opening outcomes, tactical groups and personal practice. Learn includes first-decision scorecards, a seven-day check, timed conversion and timed rook defence. | MP03 needs larger independently verified samples and real-device validation. MP04 would show coverage and missing data. |
| Settings | Theme and piece independence, engine downloads, local persistence, storage controls, job manager, backup preview and optional Drive workflow. | ST03 requires a real deployment-origin round trip. Keep backup conflict handling distinct from account sync. |
| Engines | Stockfish 19 Lite and Full, two Lozza variants, CPU profiles, compatible analysis reuse and an independently tested Beginner experiment. | Beginner v2 is experimental. Named GM bots and equivalent Elo labels are unvalidated. EN04–06 and EN08 gate changes. |
| Grandmasters | [V6](grandmasters-reserve-coverage-v6.md) holds **10,729 unique games and 399 GM profiles**. 103 players have 50+ scores, 59 have 75+, 13 have 100+. Targeted pools include Anand 90, Carlsen 100 and Gukesh 75. | The first [ten-player queue](grandmasters-editorial-roster-v1.md) is frozen against v4. Ten Anand games have provisional reviews, zero approved in that batch. Do not sum editions, treat collected games as best games or use highlights as a training split. |
| Infrastructure | Worker-based play, offline assets, integrity checks, mobile-first browser gates, artifact comparison and Pages. | IF03–07 and IF11 cover actual device checks, cost, attribution and enforcement. Full release details are revision-specific. |

## Checklist corrections

| Older claim or task | Reconciliation |
| --- | --- |
| Opening and endgame expansions appeared both checked and unchecked | Counts are verified by [opening](../src/masterOpenings.test.ts) and [endgame](../src/learning.test.ts) tests. The detailed promises remain partial. [LE18](opening-coverage-v1.md) fills the 12 documented ECO gaps (C57, C25, C30, B70, C02, B12, D53, D58, E20, D85, E15, A57) with exact source tags and recorded moves. D53 is a related QGD branch, not a relabelled D63 line. [LE21](endgame-correctness-v1.md) repairs initial illegal positions, losing taught moves and full Lucena conversion; [LE22](winning-triangulation-v1.md) adds genuine winning triangulation; non-tablebase resistance and deeper alternatives remain partial. |
| The v4 classifier and Advanced Tactics appeared wholly pending | [Classifier code](../src/review.ts), [declined-offer tests](../src/review.test.ts) and [exercise tests](../src/advancedTactics.test.ts) exist. The full historical adjudication and per-line defence audit remain open. |
| Max board and Rounded Classic appeared absent | [Board controls](../src/LearnBoardActions.tsx) and [piece definitions](../src/pieces.ts) exist. Screen parity and physical acceptance remain independent. |
| Calendar, numbered lists and Drive were checked off | Core flows exist. Undated completion, large text and live OAuth are still outstanding. Reusable migration templates remain open by design. |
| Master data described as a 100-game pilot or v4 baseline | Those counts refer to Starter and an earlier edition. V6 growth does not approve editorial picks. Preserve earlier checksum and attribution records. |
| Beginner v1 rejection looked like the latest result | The [v2 evaluation](beginner-calibration-v2.md) supersedes that decision for its own frozen candidate only. Its paired results are not a beginner usability test. |
| Deployment was still listed as pending for the initial Games redesign | The successor passed after a targeted regression repair. See the [run history](CHANGELOG.md). |

## Design system review

The [design system](ui-design/design-system.md), [behaviour contract](ui-design/behavior-contract.md), [Stitch references](ui-design/stitch/README.md), [Learn references](ui-design/references/README.md) and [cross-tab evidence](ui-design/audits/cross-tab-2026-12-24/portrait.md) define the baseline. Prototypes are design inputs. This audit reviewed records and code, sampled rendered behaviour and did not pixel-compare every image or certify physical hardware.

| Destination | Keep | Verify or change |
| --- | --- | --- |
| Review and Insights | Board-first layout, icon actions, move strip and contextual tools | Measure badge contrast, long variations, focus return and overlay stacking at 200% text. |
| Games | Single source strip, calendar beside bookmark, row numbers and compact actions | Resolve conflicting calendar labels. Check 44px controls, narrow names, dock clearance and selection at scale. |
| New Game | Direct setup, grouped action menu and persistent clocks | Check focus, timing labels and legal destinations while the engine replies. |
| Learn and masters | One heading and Back, numbered lesson rows, hidden solutions, Max board and shared controls | Check Compare, populated Practice, scorecards and replay tools. [GM07](ui-design/audits/master-filters-2026-12-29/README.md) uses direct result choices and a scoped year/month picker without changing civil PGN dates; physical Android acceptance is separate. |
| More, Patterns and Settings | Independent preferences and focus restoration | Test empty/large samples, accessible descriptions, text scaling, theme switches and error recovery. |

Use [migration checks](ui-design/migration-checklist.md) per screen. Compare font family, weight and line height, spacing, corner radii, pressed/focus/disabled states and safe-area clearance at 360×640, 390×844 and 407×904. Keep desktop and landscape redesign deferred.

## Verification at 76f341e

The cold production build replayed all editions and passed with a [large bundle warning](TECHNICAL-DEBT.md). All 281 unit tests in 67 files passed. The production preview passed 20 of 20 Games checks across mobile and desktop, including both service-worker cases that timed out under Vite development. The original GA06 fixture was separate from those passing tests. The later [GA06 local acceptance](ui-design/calendar-undated-coverage.md) includes mixed/all-undated records and 22 mobile-first plus 22 desktop checks.

To repeat, run `npm test`, then `npm run build`. Set `CHESSLENS_TEST_PREBUILT=1` and choose an unused `CHESSLENS_TEST_PORT`. Run `npm run test:e2e -- e2e/archive-library.spec.ts e2e/library-progress.spec.ts e2e/recent-games.spec.ts --workers=2`. See the [release record](CHANGELOG.md) for hosted checks.

## Audit method and limits

- Inspected branch ancestry, recent diffs, workflow jobs, source, tests and prior release evidence. Five other local heads and four remote feature/fix heads were ancestors of main at the inventory check. No missing unmerged tip was found. Ancestry does not prove every historical behaviour was preserved.
- Reviewed the 76-document Markdown inventory, original [free-form requests](ui-design/to%20do%20.txt), checklist items, design references and relevant code paths. [Source reconciliation](MASTER-TODO.md#source-reconciliation) maps the original line ranges. The unit and browser evidence verifies specific behaviour, not every combination of device, data or account.
- Before publication, count the rows of [MASTER-TODO](MASTER-TODO.md) by heading and status. Verify each dependency and linked file. Update this table when statuses change. Track release evidence separately.
