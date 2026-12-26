---
name: chesslens-storage-migration
description: Plan or verify ChessLens IndexedDB, personal library, backup, cache or offline data migrations with reversible recovery.
---

# Storage Migration

Identify version, source ownership and recovery boundaries using docs/architecture/scaling.md and the affected storage module. Keep user data, derived indexes, engine caches and verified public packs distinct. Do not use real account records for test fixtures.

Define a reference oracle for counts, game and analysis identity, selected ply, membership, ordering and progress. Test legacy reads, checkpoint restart, concurrent tabs, duplicate accounts, delete and rename, correct failure at quota, stale writes, offline recovery, old backups and corrupt input. Preserve legacy data until parity and restore are verified.

Return migration order, fallback trigger, rollback, evidence and gaps. Never delete user data, perform destructive cutover or upload personal files under the authority of a planning or audit request.
