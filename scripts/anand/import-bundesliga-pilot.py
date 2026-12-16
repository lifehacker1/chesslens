#!/usr/bin/env python3
"""Build a small licensed Bundesliga research pool from pinned broadcast archives."""
import argparse
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import urlparse

import chess
import chess.pgn
import zstandard

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1] / "data" / "anand"
spec = importlib.util.spec_from_file_location("broadcasts", HERE / "import-anand-broadcasts.py")
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
RESULTS = {"1-0", "0-1", "1/2-1/2"}


def namekey(name):
    return "".join(c for c in unicodedata.normalize("NFKD", name.casefold()) if c.isascii() and c.isalnum())


def number(value):
    return int(value) if value.isdigit() else 0


def parse(block, league_config):
    tags = dict(re.findall(r'^\[(\w+) "((?:[^"\\]|\\.)*)"\]', block, re.M))
    source = tags.get("GameURL", "")
    url = urlparse(source)
    path = url.path.split("/")
    if (url.scheme != "https" or url.netloc != "lichess.org" or len(path) != 6
            or path[1] != "broadcast" or path[2] not in league_config["seasons"]
            or not re.fullmatch(r"round-\d+", path[3])):
        return None
    if (tags.get("Variant", "Standard") != "Standard"
            or tags.get("Result") not in RESULTS):
        return None
    date = tags.get("Date", "")
    if not re.fullmatch(r"\d{4}\.\d{2}\.\d{2}", date):
        return None
    round_number = int(path[3].split("-")[-1])
    if not tags.get("Round", "").split(".")[0] == str(round_number):
        return None
    season = league_config["seasons"][path[2]]
    if (season, round_number, date) not in {
        (row["season"], row["round"], row["date"]) for row in league_config["expected"]
    }:
        return None
    game = chess.pgn.read_game(io.StringIO(block))
    if not game or game.errors or game.board().fen() != chess.STARTING_FEN:
        return None
    moves = " ".join(m.uci() for m in game.mainline_moves())
    if len(moves.split()) < 24:
        return None
    players = {side.lower(): dict(name=tags.get(side, ""),
                                   fideId=tags.get(side + "FideId", ""),
                                   elo=number(tags.get(side + "Elo", "")))
               for side in ("White", "Black")}
    if any(not p["name"] or not p["elo"] for p in players.values()):
        return None
    return dict(id=hashlib.sha256(moves.encode()).hexdigest()[:24], moves=moves,
                eventFamily="German Bundesliga", season=season, round=round_number,
                broadcastRound=path[4], date=date, result=tags["Result"], source=source,
                anandColor=base.get_color(tags), players=players)


def other(color):
    return "black" if color == "white" else "white"


def match_targets(rows, cfg):
    targets, missing = [], []
    used = set()
    for ref in cfg["expected"]:
        matches = []
        for row in rows:
            color = row["anandColor"]
            if (color != ref["color"] or row["season"] != ref["season"]
                or row["round"] != ref["round"] or row["date"] != ref["date"]
                or row["result"] != ref["result"]):
                continue
            opponent = row["players"][other(color)]
            if (opponent["fideId"] not in ("", "?", "0", ref["oppId"])
                    or namekey(opponent["name"]) not in {namekey(n) for n in ref["names"]}):
                continue
            matches.append(row)
        if not matches:
            missing.append(ref)
            continue
        unique = {r["id"]: r for r in matches}
        if len(unique) != 1 or next(iter(unique)) in used:
            raise ValueError("Ambiguous or duplicate organizer-verified score")
        row = next(iter(unique.values()))
        used.add(row["id"])
        targets.append(row)
    return targets, missing


def select_controls(rows, targets, cfg):
    used = {r["id"] for r in targets}
    matches = []
    for target in targets:
        color = target["anandColor"]
        scores = []
        for row in rows:
            if (row["anandColor"] or row["id"] in used or row["date"] != target["date"]
                    or row["broadcastRound"] != target["broadcastRound"]
                    or row["season"] != target["season"]):
                continue
            ratings = row["players"]
            deltas = tuple(abs(target["players"][c]["elo"] - ratings[c]["elo"])
                           for c in (color, other(color)))
            if max(deltas) > cfg["maxRatingDifference"]:
                continue
            if any(p["fideId"] == base.FIDE_ID or base.normalized_name(p["name"]) in base.NAMES
                   for p in ratings.values()):
                continue
            if ratings[color]["elo"] < cfg["minimumControlRating"]:
                continue
            scores.append((sum(deltas), abs(deltas[0]), row["source"], row))
        picked = 0
        for _, _, _, row in sorted(scores, key=lambda x: x[:3]):
            if row["id"] in used:
                continue
            matches.append(dict(anchor=target["id"], color=color, game=row))
            used.add(row["id"])
            picked += 1
            if picked == cfg["controlsPerAnchor"]:
                break
    return matches


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("inputs", nargs="+", type=Path)
    cli.add_argument("--checksums", required=True, type=Path)
    cli.add_argument("--output", required=True, type=Path)
    args = cli.parse_args()
    cfg = json.loads((DATA / "bundesliga-v2-sources.json").read_text(encoding="utf-8"))
    checksums = {filename: digest for digest, filename in
                 (line.split() for line in args.checksums.read_text().splitlines() if line.strip())}
    rows, files = [], {}
    for path in sorted(set(args.inputs)):
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if not base.FILE_PATTERN.fullmatch(path.name) or digest != checksums.get(path.name):
            raise ValueError(f"Unverified official monthly export: {path.name}")
        files[path.name] = digest
        with path.open("rb") as raw, zstandard.ZstdDecompressor().stream_reader(raw) as reader:
            with io.TextIOWrapper(reader, encoding="utf-8-sig") as text:
                for block in base.candidate_blocks(text):
                    if "Bundesliga" not in block or "[GameURL " not in block:
                        continue
                    if row := parse(block, cfg):
                        rows.append(row)
    targets, missing = match_targets(rows, cfg)
    controls = select_controls(rows, targets, cfg)
    out = dict(license=base.LICENSE, source=base.SOURCE, files=files,
               status="candidate holdout only; Bundesliga family not modelled",
               timeClass="classical", targets=targets, controls=controls, missing=missing)
    args.output.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n",
                           encoding="utf-8")
    print(f"{len(targets)} prelisted Anand games; {len(controls)} controls; {len(missing)} unmatched organizer records")


if __name__ == "__main__":
    main()

