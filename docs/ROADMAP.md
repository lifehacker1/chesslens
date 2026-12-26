# Delivery sequence

[Task register](MASTER-TODO.md) · [Health](PROJECT-STATUS.md) · [Ranked improvements](IMPROVEMENTS.md)

The task register owns status. The sequence below defines when to advance. If a reproducible data-loss or release blocker emerges, pause the affected rollout and handle it as P0.

## 1. Make game history and recovery trustworthy

**GA06** is [live and publicly verified](ui-design/calendar-undated-coverage.md): source retrieval is separate from date completeness, with account-scoped storage and unknown-date semantics preserved.

- Follow with GA07 and NG04. Test account change, partial sources, offline return, first move and clock recovery. Preserve the GA02 fix.
- Start IF03 on the Edge 50 and arrange ST03 only with consent. Document unavailable prerequisites without treating mocks as live validation.
- Exit when the mixed-date fixture passes, real failures still retry, Review returns to the same filtered position and recovery reports have a verified result or explicit blocker.

## 2. Finish portrait consistency and measure cost

- GA08, LE12, GM07 and IF04 share one portrait matrix. Keep the calendar and the GM date browser on their own date semantics. Preserve the shared board, touch targets, headings and Back behaviour. Defer IF09.
- [GA11](personal-library-capacity.md): measure current large saved libraries, then design an indexed metadata sidecar and bounded backup/analysis storage before promising 10,000 games per user. [IF12](architecture/lazy-learn-rollout.md) shipped the first lazy Learn/Patterns route; remaining route activation and LE13 usage-aware cache are pending. PERF-06 freezes legacy parity before PERF-02 indexed queries.
- Profile IF05 and EN05 before considering IF06. Check IF07 and revalidate [IF11](development/protection.md) alongside release work. OPS03 covers live client checks for the [shared skills](../SKILLS.md). Consider IF08 as a maintenance proposal. Use the IF10 register check when changing tasks.
- Exit with matched before/after captures, a phone performance baseline, accessible controls, tested offline launch, working source links and recorded device limitations.

## 3. Improve teaching and validate player models

- [Coordinate training](coordinate-training.md) starts with CT01–08 and CT13. Next, evaluate targeted practice and scorecard trends (CT09–10) before adding board vision and audio (CT11–12). Keep speed records independent of adaptive drills.

- RV04, LE06, LE08, LE09 and LE11 need transparent evidence. MP03 measures transfer on fresh positions. RV06, MP04, NG05, GA10 and ST05 are proposed refinements, not committed milestones.
- Continue approved public-source work independently. GM03, GM05, GM06, GM08 and GM10 cover delivery, review and breadth. Consider GM11 before comparing editions. Keep raw games, approved lessons and eligible training positions separate.
- EN04 and EN08 concern playing strength. GM09 and EN05 gate EN06. Defer EN07 until a named pilot passes legal, quality, uncertainty and device checks. Keep coaching available independently.
- Exit when a reviewer can inspect the position, actual move, verified alternative, lesson and evidence. Publish no rating equivalence or named style claim without independent validation.

## Working agreement

1. Follow [AGENTS](../AGENTS.md) and the [attributed branch and worktree workflow](development/workflow.md). Check current assignments, base revisions and shared paths. The [scaling plan](architecture/scaling.md) maps phases, dependencies and review responsibilities.
2. Preserve others’ edits. Fast-forward a clean branch, recheck before staging and pushing, review the exact diff and commit only owned paths. Stop on unresolved overlap. Never force-push shared main.
3. Set In progress only for actual active work. Keep stable IDs. Record decisions, dependencies, tests, limitations and evidence beside the change. Derive counts from the register. Leave reusable release checklists reusable.
4. Preserve existing functionality. Follow [migration checks](ui-design/migration-checklist.md) for UI work. Run unit, build and relevant browser checks on the same revision. Run mobile first in the release workflow, retain desktop checks and investigate failures without weakening assertions.
5. Update [history](CHANGELOG.md) and [status](PROJECT-STATUS.md) with the tested SHA, deployment run and independent live check where available. Do not turn a local green build into a deployment claim.
