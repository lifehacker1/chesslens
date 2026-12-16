#!/usr/bin/env python3
"""Import verified Tata Steel holdout and separate Candidates control-training games."""
import argparse
import collections
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import re

import chess
import chess.pgn
import zstandard

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1] / "data" / "anand"
spec = importlib.util.spec_from_file_location("league", HERE / "import-bundesliga-pilot.py")
league = importlib.util.module_from_spec(spec)
spec.loader.exec_module(league)
base = league.base


def extract(block, month, config):
    tags = dict(re.findall(r'^\[(\w+) "((?:[^"\\]|\\.)*)"\]', block, re.M))
    source = tags.get("GameURL", "")
    url = re.fullmatch(r"https://lichess\.org/broadcast/"
                       r"(tata-steel-masters-2020|the-candidates-tournament-2020)-round-(\d+)/-/"
                       r"([A-Za-z0-9]+)/[A-Za-z0-9]+", source)
    if not url or tags.get("Variant", "Standard") != "Standard" or tags.get("Result") not in league.RESULTS:
        return None
    family = "wijk" if url[1] == "tata-steel-masters-2020" else "candidates"
    n = int(url[2])
    event = config[family]
    if not 1 <= n <= len(event["roundDates"]) or month != event["roundDates"][n-1][:7].replace(".", "-"):
        return None
    date = tags.get("Date", "")
    if date != event["roundDates"][n-1] or tags.get("Round", "").split(".")[0] != str(n):
        return None
    if family == "wijk" and tags.get("Event") != "Tata Steel Chess Masters":
        return None
    players = {}
    for side in ("white", "black"):
        name = tags.get(side.title(), "")
        rating = event["ratings"].get(name)
        if not rating:
            return None
        players[side] = dict(name=name, entryElo=rating)
    if players["white"] == players["black"]:
        return None
    game = chess.pgn.read_game(io.StringIO(block))
    if not game or game.errors or game.board().fen() != chess.STARTING_FEN:
        return None
    moves = [m.uci() for m in game.mainline_moves()]
    if len(moves) < 24:
        return None
    color = base.get_color(tags)
    if family == "wijk" and color:
        expected = event["anandRounds"][n-1]
        if (players[league.other(color)]["name"], color, tags["Result"], (len(moves)+1)//2) != tuple(expected):
            return None
    if family == "candidates" and color:
        return None
    line = " ".join(moves)
    return family, dict(id=hashlib.sha256(line.encode()).hexdigest()[:24],
                        moves=line, eventFamily=event["eventFamily"], season=event["season"],
                        round=n, broadcastRound=url[3], date=date, result=tags["Result"],
                        source=source, anandColor=color, players=players)


def write(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("inputs", nargs=3, type=Path)
    cli.add_argument("--checksums", required=True, type=Path)
    cli.add_argument("--output-dir", required=True, type=Path)
    args = cli.parse_args()
    config = json.loads((DATA / "wijk-candidates-v2-sources.json").read_text())
    checksums = dict((name, digest) for digest, name in
                     (line.split() for line in args.checksums.read_text().splitlines() if line.strip()))
    files, by_event = {}, collections.defaultdict(dict)
    for path in sorted(set(args.inputs)):
        match = base.FILE_PATTERN.fullmatch(path.name)
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if (not match or digest != checksums.get(path.name)
                or digest != config["archives"].get(path.name)):
            raise ValueError(f"Unverified archive: {path.name}")
        files[path.name] = digest
        with path.open("rb") as raw, zstandard.ZstdDecompressor().stream_reader(raw) as reader:
            with io.TextIOWrapper(reader, encoding="utf-8-sig") as text:
                for block in base.candidate_blocks(text):
                    if not ("tata-steel-masters-2020" in block or "the-candidates-tournament-2020" in block):
                        continue
                    item = extract(block, match[1], config)
                    if item:
                        family, row = item
                        key = (row["round"], row["players"]["white"]["name"], row["players"]["black"]["name"])
                        prior = by_event[family].get(key)
                        if prior and (prior["id"], prior["result"]) != (row["id"], row["result"]):
                            raise ValueError("Conflicting attributed score")
                        by_event[family].setdefault(key, row)
    if files != config["archives"]:
        raise ValueError("Expected all three frozen archives")
    counts = {}
    for event, bucket in sorted(by_event.items()):
        rows = sorted(bucket.values(), key=lambda g: (g["round"], g["source"]))
        if event == "wijk":
            targets = [g for g in rows if g["anandColor"]]
            if [g["round"] for g in targets] != list(range(1, 14)):
                raise ValueError("Incomplete cross-checked Wijk rounds")
            # Reuse the league control matching, substituting federation entry ratings.
            for g in rows:
                for p in g["players"].values():
                    p.update(elo=p["entryElo"], fideId="")
            controls = league.select_controls(rows, targets, config["controlMatch"])
            extra = dict(status="holdout only", targets=targets, controls=controls)
            counts[event] = [len(targets), len(controls)]
        else:
            extra = dict(status="control development only", games=rows)
            counts[event] = len(rows)
        write(args.output_dir / f"{event}-v2-candidate.json",
              dict(license=base.LICENSE, source=base.SOURCE, files=files, timeClass="classical", **extra))
    print(json.dumps(counts))


if __name__ == "__main__":
    main()

