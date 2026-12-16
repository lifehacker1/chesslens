#!/usr/bin/env python3
"""Reproduce the offline Anand Stockfish candidate baseline; no style training."""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import re

import chess
import chess.engine

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "anand"
ENGINE = ROOT / "node_modules" / "stockfish" / "bin" / "stockfish-19-lite-single.js"
JS_CHECKSUM = ROOT / "public" / "engine" / "checksums.json"
SPLIT = DATA / "baseline-split-v1.json"


def sha(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def key(board):
    # Use legal en passant by design; clocks are excluded only from deduplication.
    return " ".join(board.fen(en_passant="legal").split()[:4])


def lesson_positions():
    text = (ROOT / "src" / "masterGames.ts").read_text(encoding="utf-8")
    lesson = text.split('id: "aronian-anand-wijk-2013"', 1)[1]
    score = re.search(r'\bsans: "([^"]+)"\.split\(', lesson)[1]
    board = chess.Board()
    out = {key(board)}
    for move in score.split():
        board.push_san(move)
        out.add(key(board))
    return out


def pool(config):
    games = []
    known = set()
    for file, expected in config["corpusSha256"].items():
        path = DATA / file
        if sha(path) != expected:
            raise ValueError(f"Frozen corpus checksum differs: {file}")
        for row in json.loads(path.read_text(encoding="utf-8"))["games"]:
            if row["id"] in known:
                raise ValueError("Duplicate game ID")
            known.add(row["id"])
            if row["speed"] == "classical":
                games.append(row)
    event_split = {event: name for name, events in config["events"].items() for event in events}
    if len(event_split) != sum(map(len, config["events"].values())) or set(event_split) != {g["event"] for g in games}:
        raise ValueError("Frozen events must partition all classical games")
    out = {"development": [], "holdout": []}
    seen = lesson_positions()
    # Reserve development positions first, including same-position move-order changes.
    for split in out:
        observed = set()
        for row in sorted(games, key=lambda r: (r["event"], r["date"], r["id"])):
            if event_split[row["event"]] != split:
                continue
            board = chess.Board()
            for uci in row["moves"].split():
                move = board.parse_uci(uci)
                pos = key(board)
                observed.add(pos)
                if (board.turn == (row["color"] == "white")
                        and board.fullmove_number in config["fullmoves"]
                        and board.legal_moves.count() > 1 and pos not in seen):
                    out[split].append((row, board.copy(), move))
                    seen.add(pos)
                board.push(move)
        seen.update(observed)
    return out


def position_counts(board, actual, infos, cp_cap):
    scored = {}
    for info in infos:
        move = info["pv"][0]
        if move not in board.legal_moves or move in scored:
            raise ValueError("Illegal or duplicate engine candidate")
        scored[move] = info["score"].pov(board.turn)
    if not scored:
        raise ValueError("No engine candidates")
    first = next(iter(scored))
    best = scored[first]
    matched = actual == first
    mate_guard = any(score.is_mate() for score in scored.values())
    if not mate_guard and any(score.score() > best.score() for score in scored.values()):
        raise ValueError("Engine candidates are not ordered best first")
    eligible = ([first] if mate_guard else
                [move for move, score in scored.items() if best.score() - score.score() <= cp_cap])
    return dict(positions=1, top1=int(matched), shortlist=int(actual in scored),
                budgetEligible=int(actual in eligible), budgetHeadroom=int(actual in eligible and not matched),
                rerankable=int(len(eligible) > 1), mateGuard=int(mate_guard))


def last_complete_iteration(stream, board, width):
    # A node cap can stop in the middle of MultiPV. Python-chess's final
    # aggregate can otherwise mix ranks from two depths.
    by_depth = collections.defaultdict(dict)
    for info in stream:
        if ("depth" in info and "pv" in info and info["pv"] and "score" in info
                and not (info.get("lowerbound") or info.get("upperbound"))):
            by_depth[info["depth"]][info.get("multipv", 1)] = info
    for depth in sorted(by_depth, reverse=True):
        ranks = by_depth[depth]
        if set(ranks) != set(range(1, width + 1)):
            continue
        lines = [ranks[i] for i in range(1, width + 1)]
        scores = [line["score"].pov(board.turn) for line in lines]
        if len({info["pv"][0] for info in lines}) == width and scores == sorted(scores, reverse=True):
            return lines
    raise ValueError("No complete, consistently ranked Stockfish iteration")


def evaluate(engine, positions, config):
    totals = collections.Counter()
    events = collections.defaultdict(collections.Counter)
    games = {}
    for row, board, move in positions:
        width = min(config["multiPv"], board.legal_moves.count())
        with engine.analysis(board, chess.engine.Limit(nodes=config["nodes"]),
                             multipv=width, game=object()) as stream:
            infos = last_complete_iteration(stream, board, width)
        counts = position_counts(board, move, infos, config["maxLossCp"])
        totals.update(counts)
        events[row["event"]].update(counts)
        if row["id"] not in games:
            games[row["id"]] = dict(event=row["event"], round=row["round"], color=row["color"],
                                    counts=collections.Counter())
        games[row["id"]]["counts"].update(counts)
    return dict(total=totals, events=events, games=games)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--split", choices=["development", "holdout", "both"], default="both")
    cli.add_argument("--smoke", action="store_true", help="First three development positions only")
    cli.add_argument("--output", type=Path, required=True)
    args = cli.parse_args()
    config = json.loads(SPLIT.read_text(encoding="utf-8"))
    positions = pool(config)
    hashes = {file.name: sha(file) for file in [ENGINE, ENGINE.with_suffix(".wasm")]}
    if config["engineSha256"] != hashes or any(json.loads(JS_CHECKSUM.read_text()).get(n) != h
                                                for n, h in hashes.items()):
        raise ValueError("Stockfish assets differ from the frozen experiment")
    with chess.engine.SimpleEngine.popen_uci(["node", str(ENGINE)], timeout=40) as engine:
        if engine.id.get("name") != config["engineName"]:
            raise ValueError(f"Unexpected engine: {engine.id}")
        engine.configure({"Hash": config["hashMb"], "Threads": 1})
        subsets = ({"development": positions["development"][:3]} if args.smoke else
                   {k: v for k, v in positions.items() if args.split in (k, "both")})
        result = dict(manifestSha256=sha(SPLIT), engine=engine.id, smoke=args.smoke,
                      splits={k: evaluate(engine, v, config) for k, v in subsets.items()})
    args.output.write_text(json.dumps(result, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps({k: v["total"] for k, v in result["splits"].items()}, sort_keys=True))


if __name__ == "__main__":
    main()

