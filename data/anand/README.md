# Anand game pool (offline research only)

Source: [Lichess official broadcast exports](https://database.lichess.org/#broadcasts),
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Credit: Lichess
and the tournament sources identified by each game's broadcast link. This
license applies to the derived dataset; it does not relicense ChessLens code.

The importer selects Viswanathan Anand (FIDE 5000017), falls back to a short
list of exact names only when an ID is missing, validates standard positions
and moves, drops comments/variations, and deduplicates exact mainlines with
Anand on the same side. The game rows retain source links and the report
retains archive checksums. Time controls are tagged from the clock header, or
from unambiguous event labels when it is missing. Ambiguous records stay
`unknown`; don't count them as classical. Games without a completed result,
normal starting position, legal moves, or a Lichess broadcast game URL are
not usable for this snapshot. A completed result is not proof that a live
feed preserved every move.

From the repository root, with Python 3.11+, set up the offline tool:

```sh
python3 -m venv /tmp/chesslens-anand
/tmp/chesslens-anand/bin/pip install -r scripts/anand/requirements.txt
/tmp/chesslens-anand/bin/python -m unittest discover -s scripts/anand -v
/tmp/chesslens-anand/bin/python scripts/anand/import-anand-broadcasts.py \
  /path/to/verified-broadcasts/*.pgn.zst --output /tmp/anand-corpus.json
```

Before running the importer, compare the source files with the official
[Lichess checksums](https://database.lichess.org/broadcast/sha256sums.txt).
Keep the raw archives and engine analysis outside Git and outside the web
bundle. This inventory does not train a model. For the first classical
experiment, manually reconcile tournament families and incomplete copies,
then freeze whole unseen tournaments and remove overlapping positions;
compare middlegame choices with plain Stockfish using identical candidates.
Keep rapid and blitz separate.

## Seed snapshot

[`seed.json`](seed.json) contains **55 unique games from 13 verified monthly
archives** (15,401 total broadcast records screened). It is a partial inventory,
not a count of all Anand games available from Lichess:

| Classification | Games |
| --- | ---: |
| Classical | 8 |
| Armageddon | 6 |
| Unclassified | 41 |

The classical games come from a single tournament, 2022 Norway Chess. Its
broadcast mixes regular rounds and tiebreaks; the importer distinguishes them
using the recorded opening clocks and the
[2022 event format](https://www.europechess.org/norway-chess-2022-kicks-off/).
The 41 unclassified games are from two 2020 online events; none counts
toward the classical target. Other archive downloads returned rate limits or
timed out, so they were not included without a verified checksum.
Do not use this snapshot as a style test: 105 non-forced Anand decisions from
moves 12–25 in the classical games are still only eight games at one event.
The next import prioritizes confirmed classical events and requires a
separate tournament-level holdout before fitting.
