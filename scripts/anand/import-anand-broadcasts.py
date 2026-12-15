#!/usr/bin/env python3
"""Normalize Anand games from official Lichess broadcast exports (CC BY-SA 4.0)."""
import argparse
import collections
import hashlib
import io
import json
from pathlib import Path
import re

import chess
import chess.pgn
import zstandard

FIDE_ID = "5000017"
NAMES = {"anand v", "anand viswanathan", "viswanathan anand", "vishy anand"}
RESULTS = {"1-0", "0-1", "1/2-1/2"}
LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/"
SOURCE = "https://database.lichess.org/#broadcasts"
FILE_PATTERN = re.compile(r"lichess_db_broadcast_(\d{4}-\d{2})\.pgn\.zst")


def normalized_name(name):
    return " ".join(re.findall(r"[a-z]+", name.lower()))


def candidate_blocks(lines):
    # Split by new header block, not blank lines within movetext or comments.
    block, in_moves = [], False
    for line in lines:
        if line.startswith("[") and in_moves:
            yield "".join(block)
            block, in_moves = [], False
        if line.strip() and not line.startswith("["):
            in_moves = True
        if block or line.strip():
            block.append(line)
    if block:
        yield "".join(block)


def get_color(tags):
    players = []
    for color in ("White", "Black"):
        fide = tags.get(color + "FideId")
        if fide == FIDE_ID or (fide in (None, "", "?", "0")
                               and normalized_name(tags.get(color, "")) in NAMES):
            players.append(color)
    return players[0].lower() if len(players) == 1 else None


def speed(tags):
    base = tags.get("TimeControl", "")
    event = tags.get("BroadcastName", "") + " " + tags.get("Event", "")
    # Use an explicit time-control header first. Only infer from the event when unambiguous.
    if m := re.fullmatch(r"(\d+)(?:\+(\d+))?", base):
        estimated = int(m[1]) + 60 * int(m[2] or 0)
        return "classical" if estimated >= 3600 else "rapid" if estimated > 600 else "blitz"
    if "/" in base and re.fullmatch(r"[\d/+:]+", base):
        first = base.split(":")[0]
        if m := re.fullmatch(r"(\d+)/(\d+)(?:\+\d+)?", first):
            if int(m[2]) >= 3600:
                return "classical"
    tail = event.rsplit("|", 1)[-1] if "|" in event else event
    labels = {s for s in ("classical", "rapid", "blitz") if re.search(r"\b" + s + r"\b", tail, re.I)}
    return next(iter(labels)) if len(labels) == 1 else "unknown"


def source_speed(tags, block):
    label = speed(tags)
    if label != "unknown":
        return label
    # The ECU confirms 90 minutes for 40 moves plus 30 minutes and increment.
    if (tags.get("Event") == "European Chess Club Cup 2023"
        and tags.get("GameURL", "").startswith(
            "https://lichess.org/broadcast/european-chess-club-cup-2023--open/")):
        return "classical"
    # This broadcast mixes classical and Armageddon in the same rounds.
    # Compare the recorded first clocks to the published event format.
    if tags.get("BroadcastName") == "2022 Norway Chess":
        clocks = re.findall(r"\[%clk (\d+):(\d{2}):(\d{2})\]", block)
        if len(clocks) >= 2:
            white, black = (3600 * int(h) + 60 * int(m) + int(s)
                            for h, m, s in clocks[:2])
            if 6900 <= white <= 7200 and 6900 <= black <= 7200:
                return "classical"
            if 540 <= white <= 600 and 360 <= black <= 420:
                return "armageddon"
    return "unknown"


def read_record(block, month):
    tags = dict(re.findall(r'^\[(\w+) "((?:[^"\\]|\\.)*)"\]', block, re.M))
    color = get_color(tags)
    if not color:
        return "other", None
    if tags.get("Result") not in RESULTS or tags.get("Variant", "Standard") != "Standard":
        return "nonstandard_or_unfinished", None
    src = tags.get("GameURL", "")
    if not re.fullmatch(r"https://lichess\.org/broadcast/[^ \t\r\n]+", src):
        return "missing_source", None
    # The source PGN is only parsed after identifying Anand.
    game = chess.pgn.read_game(io.StringIO(block))
    if not game or game.errors or game.board().fen() != chess.STARTING_FEN:
        return "invalid_or_nonstandard_start", None
    moves = " ".join(m.uci() for m in game.mainline_moves())
    if len(moves.split()) < 2:
        return "empty_or_incomplete", None
    event = tags.get("Event") or tags.get("BroadcastName") or "?"
    ident = hashlib.sha256((color + ":" + moves).encode()).hexdigest()[:24]
    day = tags.get("Date", "")
    if not re.fullmatch(r"\d{4}\.\d{2}\.\d{2}", day):
        day = tags.get("UTCDate", "?")
    return "accepted", dict(id=ident, color=color, event=event, date=day,
                            round=tags.get("Round", "?"), result=tags["Result"],
                            opponent=tags.get("Black" if color == "white" else "White", "?"),
                            speed=source_speed(tags, block), timeControl=tags.get("TimeControl", "?"),
                            moves=moves, source=src, month=month)


def scan_archive(path):
    match = FILE_PATTERN.fullmatch(path.name)
    if not match:
        raise ValueError(f"Not a Lichess monthly broadcast export: {path.name}")
    month = match[1]
    with path.open("rb") as raw:
        digest = hashlib.file_digest(raw, "sha256").hexdigest()
    # Process one PGN block at a time, irrespective of the archive size.
    stats, out = collections.Counter(), []
    with path.open("rb") as raw, zstandard.ZstdDecompressor().stream_reader(raw) as zr:
        with io.TextIOWrapper(zr, encoding="utf-8-sig") as text:
            for block in candidate_blocks(text):
                reason, row = read_record(block, month)
                stats[reason] += 1
                if row:
                    out.append(row)
    return dict(month=month, sha256=digest, counts=dict(stats), games=out)


def merged(scans, previous=None):
    stats, games, manifests = collections.Counter(), {}, []
    if previous is not None:
        if previous["license"] != LICENSE or previous["source"] != SOURCE:
            raise ValueError("Only Lichess broadcast snapshots can be extended")
        manifests = list(previous["files"])
        games = {row["id"]: row for row in previous["games"]}
        for manifest in manifests:
            stats.update(manifest["counts"])
    by_month = {row["month"]: row["sha256"] for row in manifests}
    for scan in sorted(scans, key=lambda x: x["month"]):
        month, digest = scan["month"], scan["sha256"]
        if month in by_month:
            if by_month[month] != digest:
                raise ValueError(f"Archive changed for {month}; rebuild from original archives")
            continue
        by_month[month] = digest
        manifests.append({k: v for k, v in scan.items() if k != "games"})
        stats.update(scan["counts"])
        for row in scan["games"]:
            old = games.get(row["id"])
            # Prefer the copy with a known speed; otherwise retain first source.
            if old is None or (old["speed"] == "unknown" and row["speed"] != "unknown"):
                games[row["id"]] = row
    out = sorted(games.values(), key=lambda x: (x["month"], x["date"], x["source"]))
    if duplicate_count := stats["accepted"] - len(out):
        stats["duplicates"] = duplicate_count
    return dict(source=SOURCE, license=LICENSE, files=sorted(manifests, key=lambda x: x["month"]), counts=dict(stats),
                bySpeed=dict(collections.Counter(r["speed"] for r in out)), games=out)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("input", nargs="+", type=Path)
    p.add_argument("--output", required=True, type=Path)
    p.add_argument("--extend", type=Path, help="Extend an earlier Lichess snapshot without redownloading it")
    args = p.parse_args()
    previous = json.loads(args.extend.read_text(encoding="utf-8")) if args.extend else None
    result = merged([scan_archive(path) for path in sorted(set(args.input))], previous)
    args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(json.dumps({k: result[k] for k in ("counts", "bySpeed")}, sort_keys=True))


if __name__ == "__main__":
    main()

