# Beginner probe v2 — preregistered development-only
A lower-depth candidate v1 beat current Casual instead of being easier,
so test a distinct beginner policy with the same depth4/250ms Lite
search as Casual, 16 MultiPV instead of 8, selecting the largest strictly
positive same-depth legal non-mate estimated loss <=750cp (Casual's bound
is 400cp), with the same preserve-root-mate/ordinary best fallback. Tie by
engine rank then UCI, no random seed. Fresh hash16 per search, same
single-thread engine, exact production Casual chooses its own moves.
This is intentionally a weaker-choice policy, not a human/Elo claim.

Freeze 12 fresh August CC0 human development starts before any match:
two per phase × side, eligible absolute finite Full reference CP <=100,
no root mate, exclude whole unstable rows with any regret < -100.
Rank smallest absolute root CP then source ordinal and ply. These are
not the original GM starts used for v1. No November holdout evaluations.
Both color assignments on each start (24 games), 3+2 simulated search
elapsed clocks, 140-ply cap, actual termination only. Gate for promising
candidate: Casual wins >=14 games, candidate at least one nonloss, <=6
unresolved caps, no flagged candidate, no illegal moves, actual
cloud reply p95 <=150ms. Report all cap/flags/draws separately; never
count an unresolved cap as a win/draw. No production change whether
pass or fail; any promising result must be validated on fresh held-out
full-game starts and actual novice/Android experience. Freeze all
thresholds before running; do not retune on this set.
The production policy bundle, source, lockfile, and actual Lite/Full
Stockfish 19.0.1 binaries must match the existing human baseline pin,
checked before the first match. Start sample: 12 distinct August
positions, CP magnitudes 0–57. No November FENs used.
