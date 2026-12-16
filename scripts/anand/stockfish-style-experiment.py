#!/usr/bin/env python3
"""Fit and evaluate the frozen offline Anand v1 choice experiment."""
import argparse
import collections
import hashlib
import importlib.util
import itertools
import json
import math
from pathlib import Path

import chess
import chess.engine

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("baseline", HERE / "stockfish-baseline.py")
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
PROTOCOL = base.DATA / "style-experiment-v1.json"
FEATURES = ("capture", "check", "pawnAdvance", "centralizationChange",
            "mobilityChange", "enemyKingRingAttackChange", "passedPawnAdvance")


def centrality(square):
    return (7 - abs(3.5 - chess.square_rank(square)) - abs(3.5 - chess.square_file(square))) / 6


def passed(board, square, color):
    file, rank = chess.square_file(square), chess.square_rank(square)
    return not any(abs(chess.square_file(sq) - file) <= 1 and
                   ((chess.square_rank(sq) > rank) if color else (chess.square_rank(sq) < rank))
                   for sq in board.pieces(chess.PAWN, not color))


def features(board, move):
    side = board.turn
    src, dst = move.from_square, move.to_square
    enemy_king = board.king(not side)
    ring = chess.SquareSet(chess.BB_KING_ATTACKS[enemy_king] | chess.BB_SQUARES[enemy_king])
    before = board.attacks(src)
    pawn = board.piece_type_at(src) == chess.PAWN
    capture, check = board.is_capture(move), board.gives_check(move)
    after_board = board.copy(stack=False)
    after_board.push(move)
    after = after_board.attacks(dst)
    return (float(capture), float(check), float(pawn),
            centrality(dst) - centrality(src),
            (len(after - chess.SquareSet(after_board.occupied_co[side]))
             - len(before - chess.SquareSet(board.occupied_co[side]))) / 27,
            (len(after & ring) - len(before & ring)) / 9,
            float(pawn and not move.promotion and passed(after_board, dst, side)))


def eligible(board, infos, cap):
    first = infos[0]
    best = first["score"].pov(board.turn)
    forced = any(t["score"].pov(board.turn).is_mate() for t in infos)
    if forced:
        return [(first["pv"][0], 0)]
    return [(line["pv"][0], best.score() - line["score"].pov(board.turn).score())
            for line in infos if best.score() - line["score"].pov(board.turn).score() <= cap]


def logits(options, weights, protocol):
    return [sum(w * x for w, x in zip(weights, fs)) - loss / protocol["engineLossScaleCp"]
            for fs, loss in options]


def fit(samples, protocol):
    if not samples:
        raise ValueError("No trainable examples")
    weights = [0.] * len(FEATURES)
    for _ in range(protocol["iterations"]):
        grad = [0.] * len(FEATURES)
        for options, target in samples:
            values = logits(options, weights, protocol)
            peak = max(values)
            exp = [math.exp(z - peak) for z in values]
            normalizer = sum(exp)
            for i, (fs, _) in enumerate(options):
                error = exp[i] / normalizer - (i == target)
                for k, val in enumerate(fs):
                    grad[k] += error * val
        weights = [w - protocol["learningRate"] * (g / len(samples) + protocol["l2"] * w)
                   for w, g in zip(weights, grad)]
    # Freeze a portable artifact before asking the engine to visit a test position.
    return [round(w, 12) for w in weights]


def choose(options, weights, protocol):
    values = logits(options, weights, protocol)
    best = 0
    for i, val in enumerate(values[1:], 1):
        if val > values[best] + protocol["tieEpsilon"]:
            best = i
    return best


def observations(engine, positions, config):
    for row, board, actual in positions:
        width = min(config["multiPv"], board.legal_moves.count())
        with engine.analysis(board, chess.engine.Limit(nodes=config["nodes"]),
                             multipv=width, game=object()) as stream:
            infos = base.last_complete_iteration(stream, board, width)
        counts = base.position_counts(board, actual, infos, config["maxLossCp"])
        candidates = eligible(board, infos, config["maxLossCp"])
        if int(len(candidates) > 1) != counts["rerankable"]:
            raise ValueError("Style eligibility disagrees with the neutral baseline")
        options = [(features(board, move), loss) for move, loss in candidates]
        yield row, actual, candidates, options, counts


def paired(actual, candidates, rank):
    baseline, chosen = candidates[0][0], candidates[rank][0]
    before, after = baseline == actual, chosen == actual
    return collections.Counter(positions=1, baselineHits=int(before), modelHits=int(after),
                               gains=int(after and not before), losses=int(before and not after),
                               changed=int(rank != 0), lossCpTotal=candidates[rank][1])


def cluster_uncertainty(groups):
    # Collapse both Carlsen matches into one cluster; the Club Cup is one event.
    values = [g["gains"] - g["losses"] for g in groups.values()]
    observed = abs(sum(values))
    signs = list(itertools.product((-1, 1), repeat=len(values)))
    p_value = sum(abs(sum(a * b for a, b in zip(sign, values))) >= observed
                  for sign in signs) / len(signs)
    leave_one_out = {k: ((sum(values) - d["gains"] + d["losses"]) /
                         sum(g["positions"] for name, g in groups.items() if name != k))
                     for k, d in groups.items()} if len(groups) > 1 else {}
    return dict(clusters=len(groups), pairedTwoSidedSignFlipP=p_value,
                leaveOneClusterOutNetRate=leave_one_out,
                note="Descriptive sign-flip sensitivity; two clusters are inadequate for inference.")


def write(path, obj):
    path.write_text(json.dumps(obj, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("stage", choices=("train", "evaluate"))
    cli.add_argument("--model", type=Path, required=True)
    cli.add_argument("--model-sha256", help="Required frozen model checksum for evaluate")
    cli.add_argument("--output", type=Path, help="Held-out report path")
    args = cli.parse_args()
    protocol = json.loads(PROTOCOL.read_text())
    config = json.loads(base.SPLIT.read_text())
    if tuple(protocol["features"]) != FEATURES or protocol["manifestSha256"] != base.sha(base.SPLIT):
        raise ValueError("Frozen feature list or baseline manifest differs")
    run_meta = dict(protocolSha256=base.sha(PROTOCOL), manifestSha256=base.sha(base.SPLIT))
    if args.stage == "evaluate":
        if not args.output or not args.model_sha256 or base.sha(args.model) != args.model_sha256:
            raise ValueError("Evaluation requires a locked model checksum and an output path")
        model = json.loads(args.model.read_text())
        if any(model[k] != v for k, v in run_meta.items()):
            raise ValueError("Model was fitted under a different protocol")
        weights = model["weights"]
        if len(weights) != len(FEATURES) or not all(math.isfinite(w) for w in weights):
            raise ValueError("Invalid model weights")
    data = base.pool(config)
    hashes = {p.name: base.sha(p) for p in (base.ENGINE, base.ENGINE.with_suffix(".wasm"))}
    if hashes != config["engineSha256"]:
        raise ValueError("Engine assets differ from the frozen baseline")
    split = "development" if args.stage == "train" else "holdout"
    prior = json.loads((base.DATA / "baseline-v1-results.json").read_text())["splits"][split]
    total, by_event, clusters = collections.Counter(), collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter)
    observed_counts = collections.defaultdict(collections.Counter)
    samples = []
    with chess.engine.SimpleEngine.popen_uci(["node", str(base.ENGINE)], timeout=40) as engine:
        if engine.id.get("name") != config["engineName"]:
            raise ValueError(f"Unexpected engine: {engine.id}")
        engine.configure({"Hash": config["hashMb"], "Threads": 1})
        for row, actual, candidates, options, counts in observations(engine, data[split], config):
            observed_counts[row["id"]].update(counts)
            if args.stage == "train":
                if len(candidates) > 1:
                    for i, (move, _) in enumerate(candidates):
                        if move == actual:
                            samples.append((options, i))
                            break
                continue
            rank = choose(options, weights, protocol)
            stat = paired(actual, candidates, rank)
            total.update(stat)
            by_event[row["event"]].update(stat)
            cluster = ("Carlsen title matches" if row["opponent"] == "Carlsen"
                       and row["event"].startswith("World Chess Championship") else row["event"])
            clusters[cluster].update(stat)
    if dict(observed_counts) != {k: v["counts"] for k,v in prior["games"].items()}:
        raise ValueError("Candidate counts do not reproduce the frozen per-game baseline")
    if args.stage == "train":
        write(args.model, dict(**run_meta, weights=fit(samples, protocol), fitPositions=len(samples),
                               source="development only; never used by ChessLens Play"))
        print(f"Frozen model SHA256: {base.sha(args.model)}")
    else:
        result = dict(**run_meta, modelSha256=base.sha(args.model), total=total, byEvent=by_event,
                      byCluster=clusters, uncertainty=cluster_uncertainty(clusters),
                      meanLossCp=total["lossCpTotal"] / total["positions"])
        write(args.output, result)
        print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()

