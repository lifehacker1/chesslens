# Anand check-evasion coaching pilot (25 December 2026 IST)

Reuses the existing Learn → Grand Masters → Players → Viswanathan Anand
challenge, shared Review-style controls and normal Stockfish position practice.
No new board, dock layout, engine policy or imitation model. The shared master-game prompt now precedes the board at all viewport sizes; at 360×640 it was previously below the timer and behind the dock, leaving a visible board without a visible question. Prompt remains stable after a move; the same board/menu/timer and dock are retained. A mobile-emulation 360×640 audit of the twelve longest title/prompt combinations found unchanged 270px board width and zero board overlap with the dock, with the longest board bottom at 549px versus the usual dock top at 558px. The new short prompts also leave the board and its menu visible in the first screen. The two
development exercises complement the existing 2013 calculation lesson with
different outcomes and opposite colours. This is recorded-game coaching, not
the player personally coaching or a claim that a bot plays like Anand.

| Study | Recorded position | Actual move | Teaching target |
|---|---|---|---|
| [Anand–Nie, World Team Blitz, 20 June 2026](https://lichess.org/broadcast/fide-world-team-rapid-blitz-chess-championships-2026-blitz-pool-a/round-10/AxRMXJHd/X48w7T7e) | White 22, zero-based ply 42, 3+2, White win | Bxc3 | Identify check plus knight fork; compare bishop, pawn and queen captures before moving. |
| [Erigaisi–Anand, Tata Steel India Blitz, 6 January 2026](https://lichess.org/broadcast/tata-steel-india-rapid--blitz-2026--blitz-men/round-13/29N34WKw/zLHj5psC) | Black 16, zero-based ply 31, 3+2, Black loss | Bxd6 | Choose the least damaging check evasion while already worse; never describe it as a saved draw. |

Both are middlegame positions (12 non-pawn, non-king pieces), not endgame
examples. All ten legal replies were searched separately with fresh hash,
Stockfish 19.0.1 Full single, 1,000,000 nodes, 16 MB hash, White centipawn
perspective. All source moves, alternative PV moves and actual continuations
are independently legally replayed. For the first position Bxc3 +144 vs
Kc1 −152, Ka1 −153, bxc3 −197, Qxc3 −717. Actual 22.Bxc3 bxc3 23.Qxc3 Qf4.
For the second, Bxd6 +328 vs Kd7 +653, Kd8 +664, Qxd6 +818, Ke7 +1085;
actual 16…Bxd6 17.Bxd6 e5. Fixed-budget estimates are not proof of theoretical
best play nor a tablebase, but within this evidence the recorded move is
decisively preferred. See [recorded checks](../data/master-coaching/anand-defense-2026-evidence.json)
for all alternatives, exact FEN and depths; alternative lines are not
presented as recorded continuations.

Source: normalized [Lichess broadcasts](https://database.lichess.org/#broadcasts)
([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)), exact canonical
records X48w7T7e and zLHj5psC from verified v4 corpus
`b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12`.
Both small scores are embedded verbatim in the offline core lesson bundle
(they are already counted in the 10,142-game corpus; do not count them again).
No raw PGN archive, proprietary analysis or private player data.
The runtime source and license links use existing game record action row.
New original explanatory material is distinct from the recorded game score.

Learning gate: find a move, receive specific feedback, optionally ask for hint
or reveal, replay or open exact position in Game Review, practise against
regular Stockfish. Exercise score is existing hint-free-correct behavior,
not first-attempt accuracy or proof of improvement. These development games
must be excluded from any future independent named-style holdout. A later
matched fresh-position test should measure transfer on unseen check evasions
and distinguish first attempts from hint/reveal/retries.

Release targets: independent exact source bytes/IDs/FIDE side/clock/result,
all legal check responses and PV replay, UI tests on mobile portrait
360×640, 390×844, 407×904 and landscape, before desktop; existing Aronian
lesson and common dock behavior preserved. Physical Android acceptance is
separate.

## Fresh assessment follow-on

See the separately versioned [check-evasion scorecard](check-evasion-scorecard-v1.md) and its own release gates.

A separate 600-game sample excluded all Anand games, the 4,350 selected
curation candidate game IDs and the 72 frozen engine calibration events.
25 knight-fork check-evasion candidates were screened, ten rechecked at
1,000,000 nodes per legal reply. Three provisional before/after pairs from
six distinct events have complete legal move evidence and mutually
distinct positions even under board symmetry and colour swap. Neither
form reuses the two new coached games. Matching side, legal-reply count,
material and engine gap is an approximation, not evidence of equal human
difficulty. Scorecard follow-on requires first-attempt capture, no
hint/reveal, persistence and a fresh form; three per form is an initial
transfer pilot, not a rating or causal improvement claim. Do not publish
the assessment answers in Learn before both checks complete.

Local acceptance: 227 unit tests across 52 files, 18 archive browser checks
on mobile first and 18 desktop, plus the existing master-game Play bridge
on mobile and desktop. Production build independently replayed all old and
current corpus editions and reproduced the exact 4,211-file SHA-256 manifest
of the tested preview. Source/license and exact Review plies passed; [Hosted Pages run 51708130533](https://github.com/lifehacker1/chesslens/actions/runs/51708130533) passed 227 unit tests, 170 mobile-first, 167 desktop and 3 expected skips; the exact tested artifact comparison and deployment passed. Actual public JS/CSS bytes match the validated local artifact, including both coaching records.
