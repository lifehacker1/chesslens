#!/usr/bin/env python3
"""Pinned broadcast inventory, not a training set or a source of fresh test approval."""
import argparse
from collections import Counter, defaultdict
import datetime
import hashlib
import io
import json
from pathlib import Path
import re
import runpy

import chess
import chess.pgn
import zstandard

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data/anand"
IMPORTER = runpy.run_path(str(Path(__file__).with_name("import-anand-broadcasts.py")))
TARGET = IMPORTER["FIDE_ID"]
NAME = IMPORTER["normalized_name"]
ALIASES = IMPORTER["NAMES"]
SOURCE = IMPORTER["SOURCE"]
LICENSE = IMPORTER["LICENSE"]
GAME_URL = re.compile(r"https://lichess\.org/broadcast/[^/\s]+/[^/\s]+/[A-Za-z0-9]{8}/([A-Za-z0-9]{8})")
HEADER = re.compile(r'^\[(\w+) "((?:[^"\\]|\\.)*)"\]\s*$', re.M)
MONTH = re.compile(r"lichess_db_broadcast_(\d{4}-\d{2})\.pgn\.zst")


def canonical_json(value):
    return (json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def sha_file(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def load_pins(path):
    manifest = json.loads(path.read_bytes())
    if manifest["source"] != SOURCE or manifest["license"] != LICENSE:
        raise ValueError("Unexpected broadcast source or licence")
    pins = manifest["archives"]
    expected = [f"lichess_db_broadcast_{y}-{m:02d}.pgn.zst"
                for y in range(2020, 2027) for m in range(1, 13)
                if (y, m) <= (2026, 11)]
    if (sorted(pins) != expected or manifest.get("expectedRecords") != 1335880
            or any(not re.fullmatch(r"[a-f0-9]{64}", h) for h in pins.values())):
        raise ValueError("The pinned 83-month window is incomplete or invalid")
    return manifest


def valid_day(value):
    try:
        if re.fullmatch(r"\d{4}([.-])\d{2}\1\d{2}", value or ""):
            return datetime.date.fromisoformat(value.replace(".", "-")).isoformat()
    except ValueError:
        pass
    return None


def clock_hint(raw):
    # Broadcasts have used both short minute controls and PGN seconds. Exact
    # familiar shorthand only; do not apply one numeric heuristic to both.
    short = {"1+0": "bullet", "1+1": "bullet", "2+1": "blitz", "3+0": "blitz",
             "3+2": "blitz", "5+0": "blitz", "5+3": "blitz",
             "10+5": "rapid", "15+5": "rapid", "15+10": "rapid", "25+10": "rapid"}
    if raw in short:
        return short[raw]
    if m := re.fullmatch(r"(\d{3,})(?:\+(\d+))?", raw or ""):
        seconds = int(m[1]) + 60 * int(m[2] or 0)
        # A conventional seconds header, not independently verified format.
        return "classical" if seconds >= 3600 else "rapid" if seconds > 600 else "blitz"
    if re.fullmatch(r"\d+/\d{4,}(?:\+\d+)?(?::\d+(?:\+\d+)?)*", raw or ""):
        seconds = int(raw.split("/")[1].split(":")[0].split("+")[0])
        if seconds >= 3600:
            return "classical"
    return "unknown"


def family_hint(event, broadcast):
    # Quarantine prior families conservatively across seasons/aliases.
    name = (event + " " + broadcast).casefold()
    if "tata steel" in name and "india" in name:
        return None
    retired = (
        ("World Chess Championship", r"world chess championship|world championship match"),
        ("Norway Chess", r"norway chess"),
        ("European Chess Club Cup", r"european (?:chess )?club cup"),
        ("German Bundesliga", r"bundesliga"),
        ("Wijk aan Zee / Tata Steel Masters", r"wijk aan zee|tata steel masters|tata steel chess|corus chess"),
        ("FIDE Candidates Tournament", r"candidates tournament|fide candidates"),
    )
    for family, pattern in retired:
        if re.search(pattern, name):
            return family
    return None


def record(block, month):
    # Cheap prefilter on the public PGN header, not annotations. The strict
    # identity check below still decides; an unrelated name is never accepted.
    headers = block.split("\n\n", 1)[0]
    if "5000017" not in headers and "anand" not in headers.casefold():
        return "other", None
    tags = dict(HEADER.findall(headers))
    color = IMPORTER["get_color"](tags)
    if color is None:
        if any(tags.get(c + "FideId") == TARGET or NAME(tags.get(c, "")) in ALIASES
               for c in ("White", "Black")):
            return "identityConflict", None
        if any("anand" in NAME(tags.get(c, "")) and tags.get(c + "FideId") in (None, "", "?", "0")
               for c in ("White", "Black")):
            return "unverifiedName", None
        return "other", None
    target = color.title()
    other = "Black" if target == "White" else "White"
    if tags.get("Result") not in IMPORTER["RESULTS"] or tags.get("Variant", "Standard") != "Standard":
        return "unfinishedOrVariant", None
    event, broadcast = tags.get("Event", ""), tags.get("BroadcastName", "")
    elo = tags.get(target + "Elo", "")
    section_limits = re.findall(r"\b(?:u|under)[ -]*(\d{3,4})\b", broadcast, re.I)
    # Even an exact FIDE ID can be attached to a namesake by a feed. A
    # modern Anand in a restricted low-rating section needs organizer proof.
    # Quarantine rather than publish that unrelated player's score.
    if any(int(limit) < 2000 for limit in section_limits) or (elo.isdigit() and 0 < int(elo) < 2000):
        return "identityEventReview", None
    # Some variant events use normal PGN tags/starting positions. Never
    # mistake no-castling masters or Chess960 for standard classical chess.
    if re.search(r"no[- ]castling|\bnc[- ]masters\b|chess\s*960|fischer random|freestyle chess|casablanca chess",
                 event + " " + broadcast, re.I):
        return "variantEvent", None
    src = tags.get("GameURL", "")
    match = GAME_URL.fullmatch(src)
    if match is None:
        return "missingSource", None
    game = chess.pgn.read_game(io.StringIO(block))
    if game is None or game.errors or game.board().fen() != chess.STARTING_FEN:
        return "illegalOrNonstandard", None
    moves = tuple(m.uci() for m in game.mainline_moves())
    if len(moves) < 2:
        return "emptyOrIncomplete", None
    # Record the date as supplied, never substitute the archive month.
    raw_day, utc_day = tags.get("Date"), tags.get("UTCDate")
    day = valid_day(raw_day) or valid_day(utc_day)
    clock = tags.get("TimeControl")
    return "accepted", dict(
        key=sha((color + ":" + " ".join(moves)).encode()), sourceId=match[1],
        source=src, archiveMonth=month, color=color,
        identity="fide" if tags.get(target + "FideId") == TARGET else "exactAlias",
        targetName=tags.get(target), targetFideId=tags.get(target + "FideId"),
        opponent=tags.get(other), opponentFideId=tags.get(other + "FideId"),
        targetElo=tags.get(target + "Elo"), opponentElo=tags.get(other + "Elo"),
        date=day, rawDate=raw_day, utcDate=utc_day, round=tags.get("Round"),
        result=tags["Result"], event=event, broadcast=broadcast, rawClock=clock,
        clockHint=clock_hint(clock), retiredFamilyHint=family_hint(event, broadcast),
        moves=" ".join(moves))


def scan(path, expected):
    match = MONTH.fullmatch(path.name)
    if match is None or sha_file(path) != expected:
        raise ValueError(f"Broadcast checksum or filename differs: {path.name}")
    month = match[1]
    rows, counts = [], Counter()
    with path.open("rb") as raw, zstandard.ZstdDecompressor().stream_reader(raw) as stream:
        with io.TextIOWrapper(stream, encoding="utf-8-sig") as text:
            for block in IMPORTER["candidate_blocks"](text):
                reason, row = record(block, month)
                counts[reason] += 1
                if row:
                    rows.append(row)
    return dict(month=month, sha256=expected, bytes=path.stat().st_size,
                counts=dict(counts), records=sum(counts.values())), rows


def prior_keys():
    """Frozen source rows; no development or evaluation scores are modified."""
    a = json.loads((DATA / "baseline-split-v1.json").read_bytes())
    b = json.loads((DATA / "style-v2-prospective-split.json").read_bytes())
    pins = a["corpusSha256"] | b["sha256"]
    keys = set()
    for name, field in (("seed.json", "games"), ("championships.json", "games"),
                        ("bundesliga-v2-candidate.json", "targets"),
                        ("wijk-v2-candidate.json", "targets")):
        path = DATA / name
        if sha_file(path) != pins[name]:
            raise ValueError(f"Prior scores changed: {name}")
        for row in json.loads(path.read_bytes())[field]:
            color = row.get("color", row.get("anandColor"))
            keys.add(sha((color + ":" + row["moves"]).encode()))
    audit = DATA / "catalogue-v6-audit.json"
    prior = json.loads(audit.read_bytes())
    return keys, {row["id"] for row in prior["rows"]}, {row["id"] for row in prior["rows"] if row["instructionSource"]}, sha_file(audit)


def summarize(scans, rows, prior, v6_ids, coach_ids, prior_sha):
    # Do not collapse a conflicting source, game prefix or same-line replay into
    # a supposedly unique verified match. Each accepted record remains traceable.
    by_key, by_source, match_identity = defaultdict(list), defaultdict(list), defaultdict(list)
    for row in rows:
        row.update(priorResearchMainline=row["key"] in prior,
                   inV6Catalogue=row["sourceId"] in v6_ids,
                   publishedInstruction=row["sourceId"] in coach_ids)
        by_key[row["key"]].append(row)
        by_source[row["sourceId"]].append(row)
        opponent = row["opponentFideId"] or NAME(row["opponent"] or "")
        if row["date"] and opponent:
            match_identity[(row["date"], row["color"], opponent)].append(row)
    source_conflicts = sorted(k for k, rr in by_source.items()
                              if len({(r["key"], r["result"], r["date"], r["round"]) for r in rr}) > 1)
    prefixes, same_match_conflicts = set(), set()
    for rr in match_identity.values():
        for i, a in enumerate(rr):
            for b in rr[i+1:]:
                if a["key"] == b["key"]:
                    continue
                pair = tuple(sorted((a["key"], b["key"])))
                am, bm = a["moves"].split(), b["moves"].split()
                if am[:len(bm)] == bm or bm[:len(am)] == am:
                    prefixes.add(pair)
                elif a["event"] == b["event"] and a["round"] and a["round"] == b["round"]:
                    same_match_conflicts.add(pair)
    counts = Counter()
    for scan in scans:
        counts.update(scan["counts"])
    # Count mutually conflicting clock hints without choosing a preferred copy.
    clocks, events = Counter(), defaultdict(Counter)
    for key, rr in by_key.items():
        hints = {r["clockHint"] for r in rr} - {"unknown"}
        hint = next(iter(hints)) if len(hints) == 1 else "unknown" if not hints else "conflicting"
        clocks[hint] += 1
        for label in {r["broadcast"] or r["event"] or "(unlabelled)" for r in rr}:
            events[label][hint] += 1
    result = dict(schemaVersion=1, source=SOURCE, license=LICENSE, targetFideId=TARGET,
                  priorAuditSha256=prior_sha, months=len(scans), records=sum(c["records"] for c in scans),
                  archiveBytes=sum(c["bytes"] for c in scans), counts=dict(counts), archives=scans,
                  acceptedRecords=len(rows), distinctMainlines=len(by_key), distinctSourceIds=len(by_source),
                  repeatedMainlineRecords=len(rows)-len(by_key), duplicateSourceRecords=len(rows)-len(by_source),
                  sourceConflicts=source_conflicts, possiblePrefixPairs=sorted(prefixes),
                  possibleMatchConflicts=sorted(same_match_conflicts),
                  colors=dict(Counter(rr[0]["color"] for rr in by_key.values())),
                  rawClockHints=dict(clocks), rawEventHints={k: dict(v) for k,v in sorted(events.items())},
                  priorResearchMainlines=sum(any(r["priorResearchMainline"] for r in rr) for rr in by_key.values()),
                  v6Mainlines=sum(any(r["inV6Catalogue"] for r in rr) for rr in by_key.values()),
                  instructionMainlines=sum(any(r["publishedInstruction"] for r in rr) for rr in by_key.values()),
                  retiredFamilyHintMainlines=sum(any(r["retiredFamilyHint"] for r in rr) for rr in by_key.values()),
                  undocumentedDateMainlines=sum(not any(r["date"] for r in rr) for rr in by_key.values()),
                  # Inventory hints are not verified event format or independent eligibility.
                  classicalClockHintNotPreviouslyUsed=sum(
                      {r["clockHint"] for r in rr} - {"unknown"} == {"classical"}
                      and not any(r["priorResearchMainline"] or r["publishedInstruction"] or r["retiredFamilyHint"]
                                  for r in rr) for rr in by_key.values()),
                  freshEligibleDecisions=0, status="inventory only; no training, split or evaluation")
    return result


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--archives", type=Path, required=True)
    cli.add_argument("--pins", type=Path, default=DATA / "broadcast-checksums-v1.json")
    cli.add_argument("--output", type=Path, required=True)
    args = cli.parse_args()
    manifest = load_pins(args.pins)
    scans, rows = [], []
    for name, digest in sorted(manifest["archives"].items()):
        stats, batch = scan(args.archives / name, digest)
        scans.append(stats)
        rows.extend(batch)
        print(stats["month"], stats["records"], len(batch), flush=True)
    if sum(s["records"] for s in scans) != manifest["expectedRecords"]:
        raise ValueError("Decoded record count differs from the published 83-month snapshot")
    result = summarize(scans, rows, *prior_keys())
    result["pinsSha256"] = sha_file(args.pins)
    args.output.mkdir(parents=True, exist_ok=True)
    shards = {}
    for year in range(2020, 2027):
        batch = sorted((r for r in rows if r["archiveMonth"].startswith(str(year))),
                       key=lambda r: (r["archiveMonth"], r["sourceId"], r["key"], canonical_json(r)))
        raw = canonical_json(batch)
        path = f"{year}.json"
        (args.output / path).write_bytes(raw)
        shards[path] = dict(rows=len(batch), bytes=len(raw), sha256=sha(raw))
    result["shards"] = shards
    (args.output / "index.json").write_bytes(canonical_json(result))


if __name__ == "__main__":
    main()
