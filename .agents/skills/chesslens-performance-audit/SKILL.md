---
name: chesslens-performance-audit
description: Diagnose ChessLens responsiveness, large-library latency, memory or engine contention using controlled measurements.
---

# Performance Audit

Read the affected PERF requirement in docs/personal-library-capacity.md and the relevant budget in docs/architecture/scaling.md. Identify a specific suspected bottleneck and a competing explanation before changing caches or engine settings.

Use an isolated production preview and deterministic synthetic records. Coordinate ports and CPU-heavy jobs. Record build identity, viewport, browser, fixture count, analysis mode and network state. Compare cold and warm reads with jobs idle and active. Separate metadata reads, PGN validation, rendering, long tasks, worker contention, heap and origin storage.

Follow the benchmark stop conditions. Report sample count, median and range, limitations and the smallest next experiment. Never extrapolate a supported device capacity from synthetic results or run stress tests against a personal library.
