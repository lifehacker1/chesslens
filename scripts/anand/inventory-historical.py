#!/usr/bin/env python3
"""Local-only factual coverage audit. Never emits PGNs, scores or game identities."""
import argparse
from collections import Counter, defaultdict
import hashlib
import io
import json
from pathlib import Path
import re
import runpy
import zipfile

import chess
import chess.pgn

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data/anand"
BROADCAST = runpy.run_path(str(Path(__file__).with_name("inventory-broadcasts.py")))
IMPORTER = BROADCAST["IMPORTER"]
SHA = "9f7227690c26ed05688cf1c118c46585c8d6a69a054764f5ef2649c47aeb292f"
SOURCE = "https://www.pgnmentor.com/players/Anand.zip"
BROADCAST_INDEX_SHA = "650deb061c20d60a67b31195a1e4e361260b2e5b52b935c1ea6394d07380c9af"
RESULTS = IMPORTER["RESULTS"]


class ScoreBuilder(chess.pgn.GameBuilder):
    def begin_game(self):
        super().begin_game()
        self.results = []
        self.result_headers = []

    def visit_header(self, tagname, tagvalue):
        if tagname == "Result":
            self.result_headers.append(tagvalue)
        super().visit_header(tagname, tagvalue)

    def visit_result(self, result):
        self.results.append(result)
        super().visit_result(result)

    def handle_error(self, error):
        # Do not print source scores, headers or annotations.
        self.game.errors.append(error)

    def result(self):
        return self.game, tuple(self.results), tuple(self.result_headers)


def parse(handle):
    while (entry := chess.pgn.read_game(handle, Visitor=ScoreBuilder)) is not None:
        yield entry


def score_key(color, moves):
    return color, tuple(moves)


def retired(event):
    name = event.casefold()
    name = re.sub(r"[^a-z0-9]+", " ", name)
    # Broad quarantine for prior tournament-family aliases, not a claim
    # that a particular event has independently established identity/format.
    for family, regex in (
        ("World Championship", r"\b(?:wch|world (?:chess )?championship|world chess ch|pca wch|fide wch)\b"),
        ("Norway Chess", r"\bnorway chess\b"),
        ("European Club Cup", r"\b(?:european (?:chess )?club cup|euro (?:chess )?club cup|ecc)\b"),
        ("Bundesliga", r"\bbundesliga\b"),
        ("Wijk/Tata Steel Masters", r"\b(?:wijk(?: aan zee)?|corus|hoogovens|tata steel)\b"),
        ("Candidates", r"\bcandidates?\b"),
    ):
        if re.search(regex, name):
            return family
    return None


def format_hint(event):
    s = event.casefold()
    if re.search(r"\b(?:blindfold|blind|simul|consultation|exhibition|odds|handicap|fischer random|chess960|no.castling|casablanca|computer|freestyle|advanced chess)\b", s):
        return "nonstandardOrExhibitionHint"
    if re.search(r"\b(?:blitz|bullet|lightning|armageddon|tiebreak|tie.break)\b", s):
        return "fastOrTiebreakHint"
    if re.search(r"\b(?:rapid(?:play)?|speed|active chess|quick)\b", s):
        return "rapidHint"
    return "unknown"


def candidate(game, explicit_results, result_headers):
    tags = game.headers
    # Unlike the generic broadcast normalizer, do not strip digits or
    # punctuation beyond normal name separators (e.g. "Anand,V2").
    color = IMPORTER["get_color"](tags)
    if color and not re.fullmatch(r"[A-Za-z ,.-]+", tags.get(color.title(), "")):
        color = None
    if not color:
        return "notExactTarget", None
    if (game.errors or tags.get("Variant", "Standard") != "Standard"
            or game.board().fen() != chess.STARTING_FEN):
        return "illegalOrNonstandard", None
    if len(result_headers) != 1 or result_headers[0] not in RESULTS or explicit_results != result_headers:
        return "unfinishedOrResultMismatch", None
    moves = tuple(move.uci() for move in game.mainline_moves())
    if len(moves) < 4:
        return "shortScore", None
    day = BROADCAST["valid_day"](tags.get("Date"))
    event = tags.get("Event", "?")
    return "accepted", {
        "key": score_key(color, moves),
        "date": day,
        "year": tags.get("Date", "?")[:4],
        "event": event,
        "result": result_headers[0],
        "opponent": tags.get("Black" if color == "white" else "White", ""),
        "family": retired(event),
        "hint": format_hint(event),
        "clock": tags.get("TimeControl") not in (None, "", "?", "-"),
    }


def known_scores():
    keys = set()
    for name, field in (("seed.json", "games"), ("championships.json", "games"),
                        ("bundesliga-v2-candidate.json", "targets"),
                        ("wijk-v2-candidate.json", "targets")):
        # Existing function validates exact prior split input pins.
        for row in json.loads((DATA / name).read_bytes())[field]:
            keys.add(score_key(row.get("color", row.get("anandColor")), row["moves"].split()))
    prior, _, _, _ = BROADCAST["prior_keys"]()
    if {hashlib.sha256((c + ":" + " ".join(m)).encode()).hexdigest() for c, m in keys} != prior:
        raise ValueError("Prior research identity mismatch")
    broadcast, catalogue = set(), set()
    root = DATA / "broadcast-inventory-v1"
    raw_index = (root / "index.json").read_bytes()
    if hashlib.sha256(raw_index).hexdigest() != BROADCAST_INDEX_SHA:
        raise ValueError("Broadcast index is not the pinned snapshot")
    for name, descriptor in sorted(json.loads(raw_index)["shards"].items()):
        raw = (root / name).read_bytes()
        shard = json.loads(raw)
        if (len(raw) != descriptor["bytes"] or len(shard) != descriptor["rows"]
                or hashlib.sha256(raw).hexdigest() != descriptor["sha256"]):
            raise ValueError("Broadcast shard failed integrity check")
        for row in shard:
            key = score_key(row["color"], row["moves"].split())
            broadcast.add(key)
            if row["inV6Catalogue"]:
                catalogue.add(key)
    if len(broadcast) != 397 or len(catalogue) != 90:
        raise ValueError("Broadcast or catalogue coverage mismatch")
    return keys, broadcast, catalogue


def prefix_keys(keys, reference):
    # Lexicographic adjacent prefixes plus explicit prefix lookup. Filter by
    # target color; both shorter and longer versions are suspect.
    refs = set(reference)
    prefixes = {(c, m[:n]) for c, m in refs for n in range(4, len(m))}
    return {k for k in keys if k in prefixes or any((k[0], k[1][:n]) in refs
                                                     for n in range(4, len(k[1])))}


def summarize(rows, counts, prior, broadcasts, catalogue):
    groups = defaultdict(list)
    for row in rows:
        groups[row["key"]].append(row)
    keys = set(groups)
    internal_prefix = prefix_keys(keys, keys)
    known_prefix = prefix_keys(keys, prior | broadcasts)
    exact_known = keys & (prior | broadcasts)
    result = Counter({name: 0 for name in (
        "duplicateHeaderRows", "metadataConflictMainlines", "missingFullDate",
        "withClockHeader", "unmatchedDatedUnknownFormatCandidates",
        "unmatchedTargetTurnsUpperBound")})
    years, families, hints, events = Counter(), Counter(), Counter(), Counter()
    for key, group in groups.items():
        result["duplicateHeaderRows"] += len(group) - 1
        # No arbitrary choice when duplicates disagree about date/event.
        if len({(r["date"], r["event"], r["result"], r["opponent"]) for r in group}) != 1:
            result["metadataConflictMainlines"] += 1
            continue
        row = group[0]
        years[row["year"]] += 1
        hints[row["hint"]] += 1
        if row["family"]:
            families[row["family"]] += 1
        if not row["date"]:
            result["missingFullDate"] += 1
        if row["clock"]:
            result["withClockHeader"] += 1
        if (key not in exact_known and key not in internal_prefix and key not in known_prefix
                and not row["family"] and row["hint"] == "unknown" and row["date"]
                and row["event"] not in ("", "?")):
            result["unmatchedDatedUnknownFormatCandidates"] += 1
            events[row["event"]] += 1
            result["unmatchedTargetTurnsUpperBound"] += (len(key[1]) + (key[0] == "white")) // 2
    return {"recordCounts": dict(counts), "distinctMainlines": len(keys),
            "targetColors": dict(Counter(c for c, _ in keys)), "years": dict(years),
            "retiredFamilyHints": dict(families), "formatHints": dict(hints),
            "exactPriorMainlines": len(keys & prior), "exactBroadcastMainlines": len(keys & broadcasts),
            "exactV6Mainlines": len(keys & catalogue), "exactAnyKnownMainlines": len(exact_known),
            "internalPrefixMainlines": len(internal_prefix), "knownPrefixMainlines": len(known_prefix),
            "counts": dict(result), "topUnknownFormatEventLabels": events.most_common(20),
            "freshEligibleDecisions": 0}


def audit(path):
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != SHA:
            raise ValueError("Source snapshot differs from reviewed pin")
    with zipfile.ZipFile(path) as archive:
        if archive.namelist() != ["Anand.pgn"]:
            raise ValueError("Unexpected archive members")
        counts, rows = Counter(), []
        with archive.open("Anand.pgn") as source, io.TextIOWrapper(source, encoding="latin-1") as text:
            for game, results, headers in parse(text):
                status, row = candidate(game, results, headers)
                counts[status] += 1
                if row:
                    rows.append(row)
    report = summarize(rows, counts, *known_scores())
    report.update(source=SOURCE, sourceSha256=SHA, bytes=path.stat().st_size,
                  status="localCoverageOnlyNoRedistributionOrTraining",
                  publishedRows=0, schemaVersion=1)
    return report


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("local_zip", type=Path)
    args = cli.parse_args()
    print(json.dumps(audit(args.local_zip), sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
