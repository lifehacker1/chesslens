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

To add verified exports without downloading the seed archives again, pass
`--extend data/anand/seed.json`. A changed checksum for an existing month
requires a full rebuild rather than replacing games silently.

Before running the importer, compare the source files with the official
[Lichess checksums](https://database.lichess.org/broadcast/sha256sums.txt).
Keep the raw archives and engine analysis outside Git and outside the web
bundle. This inventory does not train a model. For the first classical
experiment, manually reconcile tournament families and incomplete copies,
then freeze whole unseen tournaments and remove overlapping positions;
compare middlegame choices with plain Stockfish using identical candidates.
Keep rapid and blitz separate.

## Seed snapshot

[`seed.json`](seed.json) contains **96 unique games from 15 verified monthly
archives** (39,109 total broadcast records screened). It is a partial inventory,
not a count of all Anand games available from Lichess:

| Classification | Games |
| --- | ---: |
| Classical | 13 |
| Blitz | 9 |
| Armageddon | 6 |
| Unclassified | 68 |

The 13 confirmed classical games are nine from 2022 Norway Chess and four
from the 2023 European Chess Club Cup. Norway mixes classical and tiebreak
games; the importer distinguishes them using recorded opening clocks and
the [event format](https://www.europechess.org/norway-chess-2022-kicks-off/).
The European Chess Union [confirms the Club Cup's classical time control](https://www.europechess.org/european-open-womens-club-cup-2023-official-invitation/).
No unclassified game counts toward the classical target.

Two events are useful for pipeline checks but too few to tune and judge
a player-style policy. The historical [Chess Database on Figshare](https://doi.org/10.6084/m9.figshare.4276523.v1)
is a separate candidate source. [DataCite lists CC BY 4.0 for that exact deposit](https://api.datacite.org/dois/10.6084/m9.figshare.4276523.v1).
Use the original dataset, not a mixed third-party mirror; keep its
attribution and checksums separate from the Lichess data. Verify classical
event formats and freeze a whole-tournament test before fitting.

## Historical championship scores

[`championships.json`](championships.json) adds **55 classical games**:
2008 (11), 2010 (12), 2012 (11), 2013 (10), and 2014 (11). With the
Lichess seed this gives **151 unique games**, **68 confirmed classical**
across seven events. Source: the [English Wikipedia championship articles](https://en.wikipedia.org/wiki/World_Chess_Championship_2008)
and their contributors, with exact article revisions and round anchors
recorded in the dataset. This adaptation uses factual scores only
(converted to UCI), not article annotations. See [Wikimedia's content terms](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content)
and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
The Wikipedia and Lichess files retain separate attribution.

Round colors, dates, results and legal mainlines were checked against the
corresponding [PGN Mentor event files](https://pgnmentor.com/files.html#events);
they are verification inputs, not mirrored or used to fill missing move
scores. The 2012 rapid tiebreaks are excluded. Game 1 of 2012 is also
excluded: both scores reach the same position but disagree on the opening
move order, which matters for a style dataset.

To reproduce, save the Wikipedia HTML at the revisions in the manifest as
`wiki-YYYY.html` and the matching PGN Mentor verification inputs as
`check-YYYY.pgn` in one directory. The snapshot records the verification-file
checksums. Run:

```sh
/tmp/chesslens-anand/bin/python scripts/anand/import-anand-championships.py \
  /path/to/inputs --output /tmp/anand-championships.json
```

The pool is championship-heavy; don't treat it as a representative Anand
profile. Preserve match boundaries, check repeated positions across both
sources, and report results separately for championships and open/team
events. No model was trained and no gameplay assets changed.

## Offline Stockfish shortlist baseline

The [frozen manifest](baseline-split-v1.json) binds the two data files, the
engine bytes and settings, and the event split. Both Carlsen matches and the
European Club Cup are held out as whole events. Sample Anand's decisions
before moves 12, 15, 18, 21 and 24 where he has at least two legal moves.
Use full game history in Stockfish. Remove the published Anand lesson's
positions, duplicate board states, and any holdout position found anywhere
in a development game. The comparison uses position identity including side
to move, castling rights and legal en passant, excluding move counters.

```sh
npm ci
/tmp/chesslens-anand/bin/python -m unittest discover -s scripts/anand -v
/tmp/chesslens-anand/bin/python scripts/anand/stockfish-baseline.py \
  --smoke --output /tmp/anand-baseline-smoke.json
/tmp/chesslens-anand/bin/python scripts/anand/stockfish-baseline.py \
  --output /tmp/anand-baseline-v1.json
```

Stockfish 19 Lite WASM, one thread, 16 MB hash, fresh search per position,
at most five candidate lines, and a requested budget of 24,000 nodes per
position. To avoid mixing scores from different depths when the node
budget interrupts MultiPV, use the last complete ranked iteration. If any
candidate has a forced mate score, retain only the top choice. Otherwise,
the style gate allows candidates within 15 centipawns of that search's top
choice. These scores are shallow search estimates, not a strength guarantee.

`top1` counts exact agreement with that top choice; `shortlist` counts
Anand's move anywhere in the shortlist. `budgetHeadroom` counts **possible**
extra matches (not top choice, but allowed by the gate). Even a perfect
reranker could add only those matches at these exact settings. Real
reranking can also lose matches. Do not tune on the holdout; model evidence
still needs a fixed decision rule and event-level uncertainty.

### Baseline v1 observed results

[Per-event and per-game output](baseline-v1-results.json):

| Split | Games | Positions | Exact top choice | In top five | Possible extra matches within cap |
| --- | ---: | ---: | ---: | ---: | ---: |
| Development | 43 | 203 | 106 | 181 | 56 |
| Holdout | 25 | 119 | 66 | 116 | 33 |

The holdout's 33 possible additions are not predicted gains. They include
31 from the Carlsen matches and just two from the Club Cup, so the held-out
evidence is heavily match-weighted. The historical game scores are not
general samples of what Anand would play against other ratings or in blitz.

## First fitted policy (offline only)

[Protocol](style-experiment-v1.json) and [fixed weights](style-model-v1.json)
define a small conditional-choice model. It gives each candidate a fixed
penalty for evaluation loss plus learned effects for captures, checks,
pawn advances, centralization, the moving piece's mobility and pressure on
the enemy king's ring, and passed pawn advances. No event, player, board
hash, or opening identifier is a feature. It fits only on development
positions where Anand chose one of at least two eligible moves.
The engine's 15-centipawn budget and mate guard are unchanged.

The two commands use the same published engine and split as the baseline.
Run from the repository root after installing the dependencies above:

```sh
/tmp/chesslens-anand/bin/python scripts/anand/stockfish-style-experiment.py train \
  --model /tmp/anand-style-v1.json
sha=$(sha256sum /tmp/anand-style-v1.json | cut -d ' ' -f 1)
/tmp/chesslens-anand/bin/python scripts/anand/stockfish-style-experiment.py evaluate \
  --model /tmp/anand-style-v1.json --model-sha256 "$sha" \
  --output /tmp/anand-style-v1-results.json
```

Fit and evaluation must reproduce the frozen engine agreement and coverage
counts for each game before producing an output. The model checksum is
fixed before the engine visits held-out positions for experimental scoring.

### Held-out result: no lift, do not ship

[Full result](style-v1-results.json): trained on 97 eligible development
decisions, then evaluated once on the 119 locked holdout positions.

| Event | Positions | Stockfish hits | Model hits | Gains | Losses |
| --- | ---: | ---: | ---: | ---: | ---: |
| European Chess Club Cup 2023 | 20 | 14 | 14 | 0 | 0 |
| World Chess Championship 2013 | 46 | 24 | 23 | 2 | 3 |
| World Chess Championship 2014 | 53 | 28 | 27 | 0 | 1 |
| Total | 119 | 66 | 64 | 2 | 4 |

The model changed seven choices. Total shallow evaluation cost was 8
centipawns over all 119 positions (about 0.07 per position, 1.14 per
changed choice). That is an engine estimate, not a playing-strength test.
The two Carlsen matches are kept together in the uncertainty check:
dropping that cluster leaves zero lift; dropping Club Cup leaves
−2/99. With only two clusters, the descriptive two-sided sign-flip
value is 1.0 and this experiment cannot support an uncertainty claim
about Anand's wider style.

Keep ordinary Stockfish in Play. The next evaluation needs more
independent classical events and a new untouched test set. A useful control
is whether a model trained on a different grandmaster (or a pooled set)
matches Anand just as often. Do not adjust v1 on the published holdout.

## Prospective v2: Bundesliga holdout candidate

[Checklist and source roster](bundesliga-v2-sources.json) and
[research snapshot](bundesliga-v2-candidate.json): **15 additional Anand
classical games** over four Bundesliga seasons and **30 same-round control
games**. This gives 83 verified classical Anand scores in the research pool.
Keep the whole Bundesliga together as **one** event family, not four
independent events. The snapshot is separate from v1 and is reserved, not
used for training, tuning, or scoring.

Anand's round, date, side, opponent and result are checked against
[the league’s player record](https://www.schachbundesliga.de/spieler/5000017).
The [organizer’s format](https://www.schachbundesliga.de/die-liga/format)
specifies classical time (90 minutes for 40 moves, 30 minutes thereafter,
with a 30-second increment from move one). The 2021 Anand–Ponomariov score
is excluded because the organizer date and broadcast header date disagree.
Other incomplete or illegal broadcast records are discarded, not repaired.

Moves come only from four checksum-verified
[Lichess broadcast exports](https://database.lichess.org/#broadcasts)
(CC BY-SA 4.0); the 2021-10 archive also contains earlier rounds from that
season. Attribution and the source game link are retained. Results are not
part of control selection: for each Anand game we select up to two separate
games from the same broadcast round and date, same focal color, focal
rating at least 2650 and both players within 125 points of their respective
ratings in the anchor game. Ties use the fixed broadcast URL. There is no
Anand game, shared full game score, or reused control in the comparison cohort.

```sh
/tmp/chesslens-anand/bin/python scripts/anand/import-bundesliga-pilot.py \
  /path/to/verified/{lichess_db_broadcast_2021-10,lichess_db_broadcast_2024-02,lichess_db_broadcast_2025-02,lichess_db_broadcast_2026-04}.pgn.zst \
  --checksums /path/to/verified/sha256sums.txt --output /tmp/bundesliga-candidate.json
```

[Prospective split](style-v2-prospective-split.json) pins this new candidate
cohort. These controls are for evaluation, **not** a training set for the
comparison model. At this checkpoint, another independently organized classical family and a
separate non-Anand training pool are still required. Use the same checks
against repeated positions before generating any scored test input.

## Prospective v2: Wijk test and Candidates comparison development

The [Tata Steel Masters cohort](wijk-v2-candidate.json) adds **13 classical
Anand games and 26 matched controls** from Wijk aan Zee in 2020. Together,
the Bundesliga and Wijk cohorts have **28 new Anand test games and 56
controls**. Total verified classical Anand scores are now 96. Compare the
two event families separately and keep the Wijk family entirely out of
model fitting; the guided lesson is from the 2013 edition.

For all 13 Anand games, round dates, color, opponent, result, and score
length agree with [the contemporary final cross-table](https://theweekinchess.com/html/twic1316.html).
The [Russian Chess Federation's event preview](https://ruchess.ru/en/news/all/tata_steel_chess_tournament_2020_starts_in_wijk_aan_zee/)
confirms the classical time control and lists the entry ratings used for
the matched controls. The organizer's archive was unavailable when checked.
All move scores come from Lichess's [licensed broadcast exports](https://database.lichess.org/#broadcasts);
the January 2020 archive was pinned and checked against its published
SHA-256. Invalid records were excluded.

The separate [Candidates development pool](candidates-v2-candidate.json)
contains 56 classical games with four per round. The eight-player
[FIDE roster](https://www.fide.com/fide-candidates-2020-2/),
[classical time control](https://www.fide.com/FIDE/handbook/Regulations_for_the_FIDE_Candidates_Tournament_2020.pdf)
and [actual 2021 resumption schedule](https://www.fide.com/fide-resumes-the-candidates-tournament/)
identify the scope. The published opening ratings are entry ratings, not
updated round ratings. None of these Candidates games is a test game.

```sh
/tmp/chesslens-anand/bin/python scripts/anand/import-wijk-candidates.py \
  /path/to/verified/{lichess_db_broadcast_2020-01,lichess_db_broadcast_2020-03,lichess_db_broadcast_2021-04}.pgn.zst \
  --checksums /path/to/verified/sha256sums.txt --output-dir /tmp
```

The [prospective split](style-v2-prospective-split.json) now pins separate
score files for both test families and the Candidates comparison training
pool. No v2 fitting or scoring has run. Before scoring, freeze sampling
and remove positional overlap across development, the old v1 test, and
the lesson. Two test families are exploratory, not a basis for shipping.

## V2 comparison on fresh events

The [run lock](style-v2-run-lock.json) pins the code, the dataset,
the previous model and protocol, and the ordered decision samples. This
reuses the v1 features, coefficients for Anand, Stockfish bytes, node budget,
and 15-centipawn and mate protections. The comparison policy uses the same
training procedure and 97 eligible decisions from Candidates games,
with fixed color quotas in hash order. It has no access to either test
event. Training sources differ in event mix and era, so this is a useful
control, not a proof that the policy identifies a particular player.

Both test families stay separate from all training. A decision was excluded
if it shared a position with any original game, the Candidates games, the
Aronian lesson, or a previous test sample. The baseline and both policies
see identical candidate moves. Each game has paired gained/lost match
counts, and each family has a descriptive identification contrast: the
Anand-minus-comparison agreement rate on Anand games, minus the same rate
difference on the matched control games. This is not a rating or match win
estimate. Nothing is connected to Play.

```sh
p=/tmp/chesslens-anand/bin/python
script=scripts/anand/stockfish-identity-v2.py
$p "$script" lock --lock /tmp/style-v2-run-lock.json
$p "$script" fit-control --lock /tmp/style-v2-run-lock.json \
  --control-model /tmp/style-v2-control-model.json
sha=$(sha256sum /tmp/style-v2-control-model.json | cut -d ' ' -f 1)
$p "$script" evaluate --lock /tmp/style-v2-run-lock.json \
  --control-model /tmp/style-v2-control-model.json --control-sha256 "$sha" \
  --output /tmp/style-v2-results.json
```

### V2 result: no Anand-specific lift

[Full paired report](style-v2-results.json), with the [control weights](style-v2-control-model.json):

| Event and player group | Positions | Plain Stockfish | Anand policy | Other-GM policy |
| --- | ---: | ---: | ---: | ---: |
| Bundesliga, Anand | 69 | 43 | 41 | 42 |
| Wijk, Anand | 59 | 35 | 35 | 35 |
| **Anand total** | **128** | **78** | **76** | **77** |
| Bundesliga, matched peers | 142 | 71 | 74 | 73 |
| Wijk, matched peers | 124 | 74 | 75 | 75 |
| **Matched peers total** | **266** | **145** | **149** | **148** |

On Anand's turns the policy made five changes, gained no matches, and lost
two. Its total engine evaluation loss was 2 centipawns over all Anand
positions, about 0.016 per position. On the matched peers it gained five
and lost one, with total evaluation loss of 9 centipawns across 266
positions. Both are small, shallow engine estimates, not playing-strength
measurements. The Anand-versus-comparison identification contrast is
about −2.15 percentage points in Bundesliga and zero at Wijk. With two
families, these are descriptive; don't extrapolate to style or strength.

Reject release. Wijk and Bundesliga results are now consumed, as are
the v1 test results. A materially different future model would need a
fresh test beyond both rounds of evaluation; do not optimize on these
published results. The guided Anand lesson remains available with
ordinary Stockfish for practice.

## V6 catalogue cross-audit (GM09, 29 December 2026)

Question: can the published 10,729-game/399-GM catalogue supply a new
independent classical Anand test, without reusing the failed v1/v2 tests?
The [pinned report](catalogue-v6-audit.json) is an offline inventory, not
a training/holdout split. It verifies the V6 manifest, directory, player
membership and referenced score hashes, then independently replays all 90
Anand scores using FIDE ID 5000017 (47 White, 43 Black; 31 from 2025,
59 from 2026). The source is the existing CC BY-SA catalogue, not any user
games. The script binds the prior score files to the published split hashes
and includes all 179 previous Anand research rows (96 confirmed classical),
112 peer rows, the original calculation lesson, and published coaching
evidence. This compares full UCI mainlines, all prior board positions
(including final positions), legal en passant/castling and color-swapped
rank-reflection keys rather than SAN strings or event names alone.

| Observed time class | V6 Anand games | Fresh classical candidates |
| --- | ---: | ---: |
| Classical, exact confirmed prior Bundesliga score | 3 | 0 |
| Rapid, explicit 15+5 or 15+10 clock | 37 | 0 |
| Blitz, explicit 3+2 clock | 26 | 0 |
| Unclassified, no accepted clock evidence | 24 | 0 |
| Total | 90 | 0 |

All three classical scores are exact mainlines already in the retired
Bundesliga cohort. Three more scores are published coaching sources.
Every Global Chess League row remains unclassified for this audit rather
than guessing from the title. There are 3,874 recorded Anand turns, 578
occurrences of a position already in the prior/lesson exclusion set
(21,667 canonical keys); these are **not** independent or necessarily
unforced decisions. The other non-classical scores may be useful for
separate rapid/blitz coaching studies, but must not be mixed into a
classical benchmark. Whole WCC, Norway Chess, European Club Cup,
Bundesliga, Wijk/Tata Steel Masters and Candidates families are quarantined
for a fresh test (including prior development/comparison families);
Tata Steel India Rapid & Blitz is explicitly a separate non-classical
family. No family or new score is approved by this audit.

From the root, after generating the verified catalogue with the existing
builder or unpacking its verified Pages artifact:

```sh
p=/tmp/chesslens-anand/bin/python
$p scripts/anand/audit-catalogue-v6.py \
  --catalogue public/data/master-packs/versions/ef4be555d40725b1a64dbb9ed4a2dc3bbd2a5c92cbe287ae92704d96d25e58b0 \
  --output /tmp/catalogue-v6-audit.json
cmp /tmp/catalogue-v6-audit.json data/anand/catalogue-v6-audit.json
$p -m unittest discover -s scripts/anand -v
```

**Decision:** do not fit or tune using old test results or advertise an
Anand-style opponent. The 1,000 unforced fresh-test-decision gate remains
unmet (zero confirmed fresh classical target turns in V6). Next inventory
the exact previously identified Figshare historical deposit, with its
version/license/checksum and independently verified tournament families,
plus unused licensed Lichess broadcast events. Aim for hundreds of
representative classical scores from both colors and opponents; the prior
five-move sampling would require *at least* 200 distinct held-out games
before overlap and forcing-search exclusions, and that lower bound is
not a sampling or dataset approval. Establish separate training,
development, frozen test and matched-peer cohorts before evaluating
anything. Reconcile incomplete/prefix scores and event aliases, exclude
all published learning/assessment material and shared positions across
splits, then freeze exact source and engine settings. No runtime assets,
engine settings or personal game storage change. GM09 remains pending,
EN06 remains blocked; coaching remains available with ordinary Stockfish.

## Full broadcast inventory v1 (DATA-01 / GM09)

[Official Lichess broadcast exports](https://database.lichess.org/#broadcasts),
January 2020–November 2026, are explicitly licensed
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
The [pinned list](broadcast-checksums-v1.json) captures the 83 Zstd
archive SHA-256 values from the
[official checksum list](https://database.lichess.org/broadcast/sha256sums.txt)
as of 29 December 2026. The published month counts sum to 1,335,880.
The raw archives stay outside Git and the public bundle.

The [offline inventory](broadcast-inventory-v1/index.json) is partitioned by
**archive year**, not fabricated game date. Each shard retains source URL,
archive month, normal starting-position legal UCI mainline, color, source
identity evidence, actual raw date, round, result, original clock label and
event metadata. It preserves repeated mainlines and source aliases rather
than silently choosing a copy. The summary distinguishes exact mainline
signatures, distinct source IDs, possible prefix matches and conflicting
match metadata; a repeated event/round on a blitz day need not mean the
games really conflict. There is no curated-game or fresh-test certification.
Game plays and metadata come from Lichess broadcasts and event sources;
normalized factual mainlines only, no copied commentary, variations,
analysis, private games or photos. This CC BY-SA adaptation does not
relicense ChessLens source code.

### Actual coverage and safety findings

All 83 archives were downloaded and hash-verified, totaling **789,812,091
compressed bytes**. Exactly 1,335,880 PGN records were screened; **397**
candidate Anand mainlines and source IDs remain (202 White, 195 Black;
145 FIDE-tagged, 252 exact-name fallbacks). All 397 have valid dates;
source copy conflicts and same-event/round metadata are kept separate.

| Archive year | Candidate mainlines |
| --- | ---: |
| 2020 | 57 |
| 2021 | 68 |
| 2022 | 57 |
| 2023 | 70 |
| 2024 | 26 |
| 2025 | 60 |
| 2026 (through Nov) | 59 |
| Total | 397 |

124 match the prior research's exact mainlines, 90 match V6 source IDs,
and three match both. The remaining **186** did not match either of
those checks; this is not proof of complete cross-source uniqueness or
a fresh tournament split. There were no repeated exact source IDs or
mainline signatures in this snapshot, no detected same-day/opponent
prefix pairs, and 23 potential match-metadata pairs requiring review.
63 mainlines have retired-family hints, and all three published V6
instructional source IDs are present. Raw clocks indicate 26 blitz,
47 rapid and 324 unknown; none has an independently approved new
classical classification. There are 20 unfinished/nonstandard-header,
three short, 14 explicit variant-event and five identity-event
quarantines; 1,349 other unverified name hits are not assigned to Anand.

- Identity: use FIDE 5000017 first or a narrowly recognized exact name only
  if the ID is missing. Even a correct-looking FIDE ID is not sufficient:
  five source records from the Carolinas Classic U1300 section were
  quarantined, including one tagged 5000017. The
  [US Chess event schedule](https://new.uschess.org/2024-carolinas-classic)
  documents the restricted section. Do not publish those scores under
  Anand's name without organizer confirmation. No additional player
  identity is inferred or exposed. Other unverified names are counted,
  not attached to Anand.
- Format: a standard PGN header can conceal a non-standard event. Exclude
  the explicit no-castling and NC-Masters labels, Chess960/Fischer random
  and Casablanca Chess. [FIDE confirms](https://www.fide.com/back-to-the-future-with-casablanca-chess/)
  that Casablanca starts from chosen historical positions: those opening
  moves were not selected by Anand. Raw clock hints distinguish common
  minute shorthand from PGN seconds; unclear or missing clocks stay
  unknown. A clock hint is not organizer-verified classification.
- The WR Chess Masters Cup 2024 appears promising: the
  [organizer](https://wr-chess.com/events/wr-chess-masters-cup)
  and [English Chess Federation](https://www.englishchess.org.uk/event/wr-chess-masters-cup/)
  confirm the multi-stage classical time control and separate Armageddon.
  The archive includes four apparent classical Anand scores and a separate
  tiebreak. Next reconcile every round/date/color/result and full score
  against official records and determine matched peers. Do not count
  these as independently locked or unforced decisions yet.
- FIDE IDs, dates, event aliases, repeated/prefix mainlines, retired
  families and prior positions require adjudication before any split.
  Retire the v1/v2 test families; keep unknown-format games and all
  published instructional/assessment sources out of a prospective test.
  No fitting, scoring, rating claim or engine/runtime change.

### Reproduction

Use the existing Python requirements in `scripts/anand/requirements.txt`.
Download the files identified by the pinned manifest, not a moving "latest"
archive. For example, from the repo root, with the scratch directory outside
Git (the archive loader rechecks each SHA-256 before decompressing):

```sh
mkdir -p /tmp/chesslens-broadcasts
python - <<'PY'
import json, pathlib, hashlib, urllib.request
root = pathlib.Path("/tmp/chesslens-broadcasts")
pins = json.load(open("data/anand/broadcast-checksums-v1.json"))["archives"]
for name, expected in sorted(pins.items()):
    path = root / name
    if path.exists():
        with path.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() == expected:
                continue
    temp = path.with_suffix(".partial")
    urllib.request.urlretrieve("https://database.lichess.org/broadcast/" + name, temp)
    with temp.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != expected:
            raise RuntimeError("Checksum differs: " + name)
    temp.replace(path)
PY
/tmp/chesslens-anand/bin/python scripts/anand/inventory-broadcasts.py \
  --archives /tmp/chesslens-broadcasts --output /tmp/broadcast-inventory-v1
diff -r /tmp/broadcast-inventory-v1 data/anand/broadcast-inventory-v1
/tmp/chesslens-anand/bin/python -m unittest discover -s scripts/anand -v
```

The full scan must have all 83 pinned archives and match the published record
count or fail closed. It stores only the normalized, selected annual shards
and compact summary. Existing catalogue versions and historical research
manifests remain unchanged. Keep raw source and model training outside the
application. GM09 remains pending and EN06 blocked: no new pool is approved
for fitting or held-out evaluation, and the 1,000 eligible fresh classical
decision requirement remains unchanged.

### Historical coverage audit (DATA-02 / GM09, 29 December 2026)

**Research only; no historical scores redistributed or used for training.** The
[PGN Mentor downloads page](https://www.pgnmentor.com/files.html) offers a free
[Anand player ZIP](https://www.pgnmentor.com/players/Anand.zip) and displays 4,204
games. The actual downloaded July 2026 snapshot was 869,891 bytes (SHA-256
`9f7227690c26ed05688cf1c118c46585c8d6a69a054764f5ef2649c47aeb292f`).
The parser found 4,311 records, not the advertised count (4,310 Event headers).
Exact identity aliases, duplicate and result checks, normal-start legal replay
and at least four plies left **4,253 distinct candidate mainlines** (2,157 White,
2,096 Black), dating 1984–2026. The 58 excluded records include 55 non-exact
target matches, two short scores and one result mismatch. Exact aliases are
not independent FIDE identity certification. Do not count other people named
Anand, team/computer consultation names or numbered aliases as the target.

| Aggregate coverage (overlaps are not additive) | Count |
| --- | ---: |
| Exact prior Anand research match | 175 |
| Exact expanded broadcast match | 371 |
| Exact V6 catalogue match (subset of broadcasts) | 77 |
| Exact match to either prior research or broadcasts | 426 |
| Internal / known proper-prefix mainlines | 13 / 11 |
| Missing complete date / explicit clock header present | 1,062 / 0 |
| Raw rapid / fast-tiebreak / nonstandard-exhibition hints | 761 / 660 / 232 |
| Unmatched, full-date, unknown-format candidates after family and prefix quarantine | 1,073 |

The final row has at most 41,728 recorded Anand turns, before excluding forced
moves, matching opponents, checking coaching/transposition overlap, or
allocating independent whole-event splits. **Zero** are approved fresh
unforced decisions. Labels such as Linares, Dortmund, Mtel, SuperGM and
Corsica are leads, not proof of format; speed-event aliases and computer-assisted
games must be excluded. No time-control headers exist in this file. Candidate
counts are therefore a coverage opportunity, not proof of data sufficiency.

The [aggregate JSON](historical-coverage-v1.json), [reproducible local-only
parser](../../scripts/anand/inventory-historical.py) and
[synthetic tests](../../scripts/anand/test_inventory_historical.py) do not
include source game scores, annotations, position keys, or personal data.
Run with a locally downloaded matching ZIP and the pinned Python dependencies:
`python scripts/anand/inventory-historical.py /path/to/Anand.zip`.
The download listing grants free access, not verified redistribution or model
training rights. Keep the original archive outside Git and public packs.
The alternative [Figshare v1 deposit](https://doi.org/10.6084/m9.figshare.4276523.v1)
has [DataCite metadata](https://api.datacite.org/dois/10.6084/m9.figshare.4276523.v1)
stating CC BY 4.0; the raw file and API endpoints returned HTTP 403 on 29
December. The [coauthor description](https://juan-ignacio-perotti.github.io/chess-dataset/)
identifies ChessDB as the upstream source; [ChessDB's description](https://chessdb.sourceforge.net/tutorial/download_a_database.php)
also describes TWIC updates. This does not establish independent rights to
every constituent game collection. No bypass, mirror, or raw redistribution
was attempted. Resolve provenance and a permitted training/publication path
before fitting or promoting this data.

**WR Chess Masters Cup 2024 format cross-check.** The
[organizer's players, bracket and regulations](https://wr-chess.com/events/wr-chess-masters-cup)
and the [English Chess Federation event listing](https://www.englishchess.org.uk/event/wr-chess-masters-cup/)
agree the matches had two classical games, timed 60 minutes/30 moves,
30 minutes/20 moves and 30 minutes thereafter; ties used a separate
Armageddon. The [organizer's 2024 recap](https://wr-chess.com/news/arjun-erigaisi-triumphs-in-the-wr-chess-masters-cup-2024)
also distinguishes these formats. From the pinned October 2024 broadcast
inventory (all five target FIDE ID 5000017), the four classical slots are:

| Date | Opponent | Slot | Existing broadcast source ID | Broadcast score outcome |
| --- | --- | --- | --- | --- |
| 2024-10-14 | Shreyas Royal | Round of 16, game 1 | yn9piNGr | draw |
| 2024-10-14 | Shreyas Royal | Round of 16, game 2 | jH5aCqEr | Anand win |
| 2024-10-15 | R. Praggnanandhaa | QF game 1 | hZAsp5YY | draw |
| 2024-10-15 | R. Praggnanandhaa | QF game 2 | k5v8bmSE | draw |

FNJy6Txb is the separate QF tiebreak, not classical. The organizer confirms
Anand advanced against Royal and lost to Praggnanandhaa; its bracket scores
the latter match 1.5–0.5, whereas the feed has two draws and a separate loss.
This verifies the four slots' event format and roster, **not** independent
game-result/position or FIDE rating-report parity. Reconcile the individual
scores and matching peer games before approval. This single event cannot
supply the 200 held-out games minimum implied by five decisions per game,
let alone the 1,000 genuinely fresh unforced decisions after exclusions.
Continue with rights-verified historical event collections and separate
rapid/blitz research; preserve prior tournament-family holdouts. No change to
the published app, game packs, coach or live Stockfish.
