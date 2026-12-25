# Technical debt and measurement plan

[Task register](MASTER-TODO.md) · [User-visible defects](KNOWN-ISSUES.md)

## Evidence and next measurements

| Area | Finding | How to test the remedy |
| --- | --- | --- |
| Calendar · GA06 | [Aggregation](../src/chesscomActivity.ts) uses one flag for source completeness and known dates. [Scheduling](../src/calendarActivity.ts) checks sources independently. | Use separate transport, invalid-record and undated counts. Assert that known zero, missing data and lower bounds produce distinct labels. Preserve the current store unless a migration is necessary. |
| History · GA07 / GA10 | The [activity index](../src/calendarActivityStore.ts) holds compact URL/time records per account. [Game cache](../src/gameCache.ts) also serializes bounded request data. The stores have different lifetimes. | Measure first open and select-month latency, bytes and peak memory with 100, 1,000 and 10,000 fixture games. Verify no PGN payload in the activity index. Exercise quota failure and interrupted or stale account writes. |
| Bundle · IF05 | At `76f341e` Vite reported 1,861.54 kB minified for the main script, 384.20 kB gzip and 1,126.42 kB minified for the Patterns worker. These sizes do not establish a cause of lag. | Profile cold and warm starts, first move and first Patterns visit. Compare time, transfer, parse cost and long tasks. Only split a route if measurements improve and offline first use still works. |
| Resource use · EN05 | [CPU budgets](../src/cpuBudget.ts) and background jobs coexist with engine play. Counting cached entries alone cannot identify CPU contention. | Repeat the same position and search budget with no analysis, one job, and background jobs. Record worker count, peak memory, p50/p95 reply, UI latency, cancellations and flags. Keep the board responsive and avoid a second style search. |
| State ownership · IF06 | [LearningHub](../src/LearningHub.tsx), [app root](../src/main.tsx) and [GamesWorkspace](../src/GamesWorkspace.tsx) combine navigation, storage and rendering. | Isolate one concern at a time. Compare transaction count, focus, scroll restoration, pending job cancellation and review position across the boundary. |
| Theme and layout · IF04 | [Portrait overrides](../src/workspace-layout.css) and [calendar CSS](../src/archive-calendar.css) use specific selectors. Some styles depend on accessible names. | Test translated or changed labels and use component classes for appearance. Check contrast on composed backgrounds and 200% text before signing off. |
| Data versions · GM11 | [Coverage CLI](../scripts/audit-grandmaster-coverage.mjs) pins v4. Its valid historical totals are unsafe to present as the latest edition. | Require explicit edition in generated reports. Confirm v4 still yields 10,142 and v6 yields 10,729. Prevent double-counting overlapping editions. |
| Build and test · IF01 / IF10 | The production build validates every corpus edition on a cache miss. Development mode omits service worker registration. | Use [verified build reuse](verified-corpus-cache.md), avoid parallel cold replays in the same output directory, test the production preview and confirm artifact identity. Keep a cold replay gate on changed inputs. |

## Distribution and operational boundaries

- The repository identifies the application as MIT and describes engine distribution in [third-party notices](../THIRD_PARTY_NOTICES.md). [Preparation](../scripts/prepare-engine.mjs) and the [Lozza notice](../vendor/lozza-12.1/LICENSE.txt) are engineering evidence. IF07 requires checking actual published source downloads, checksums, build instructions and credits per engine. No legal certification is implied.
- Preserve [opening attribution](../vendor/openings/SOURCE.md), [v6 broadcast notice](../data/masters-pilot/NOTICE-v6-supplement.txt), source URLs and prior edition notices. Keep private games, downloaded personal activity and Drive credentials outside public packs, tests and training.
- [Push deployment](../.github/workflows/deploy.yml) and [pull-request validation](../.github/workflows/test.yml) run mobile before desktop. [UI regression](../.github/workflows/ui-regression.yml) also supports manual runs. Workflow presence does not establish branch protection. Record enforcement separately under IF11.
