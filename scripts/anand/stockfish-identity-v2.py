#!/usr/bin/env python3
"""Locked Anand identity comparison, offline only."""
import argparse
import collections
import hashlib
import importlib.util
import json
import math
from pathlib import Path

import chess
import chess.engine

HERE = Path(__file__).resolve().parent
module = importlib.util.spec_from_file_location("experiment", HERE / "stockfish-style-experiment.py")
v1 = importlib.util.module_from_spec(module)
module.loader.exec_module(v1)
base = v1.base
DATA = base.DATA
SPLIT = DATA / "style-v2-prospective-split.json"
FAMILIES = ("bundesliga", "wijk")
ANAND_MODEL = "3fea5153292450c884ae2a8880a9f458095c04379719838db5e9d5efc27bbfad"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def replay(row):
    board = chess.Board()
    for uci in row["moves"].split():
        move = board.parse_uci(uci)
        yield board, move
        board.push(move)


def sample(row, color, fullmoves, seen, reasons):
    is_white = color == "white"
    for board, actual in replay(row):
        if color not in ("white", "black"):
            raise ValueError("Bad focal color")
        if board.turn != is_white or board.fullmove_number not in fullmoves:
            continue
        pos = base.key(board)
        if board.legal_moves.count() < 2:
            reasons["forced"] += 1
        elif pos in seen:
            reasons["overlap"] += 1
        else:
            seen.add(pos)
            yield row, board.copy(), actual


def fixture():
    config = read(base.SPLIT)
    policy = read(v1.PROTOCOL)
    split = read(SPLIT)
    if base.sha(DATA / "style-model-v1.json") != ANAND_MODEL:
        raise ValueError("Original Anand model changed")
    if (tuple(policy["features"]) != v1.FEATURES or
            policy["manifestSha256"] != base.sha(base.SPLIT)):
        raise ValueError("Original v1 protocol changed")
    model = read(DATA / "style-model-v1.json")
    if (model["protocolSha256"] != base.sha(v1.PROTOCOL)
            or model["manifestSha256"] != base.sha(base.SPLIT)):
        raise ValueError("Original weights do not match baseline")
    for file, digest in (config["corpusSha256"] | split["sha256"]).items():
        if base.sha(DATA / file) != digest:
            raise ValueError(f"Frozen input changed: {file}")
    cand_games = read(DATA / "candidates-v2-candidate.json")["games"]
    old = [g for file in config["corpusSha256"] for g in read(DATA / file)["games"]]
    if len(cand_games) != 56 or any(g["anandColor"] for g in cand_games):
        raise ValueError("Candidates development scope changed")
    raw = {k: read(DATA / f"{k}-v2-candidate.json") for k in FAMILIES}
    if [len(raw[k]["targets"]) for k in FAMILIES] != [15, 13]:
        raise ValueError("Anand test scope changed")
    # Stronger than v1: exclude every prior score's positions, not just sampled
    # turns. Include the Candidates in test exclusions but not their own pool.
    old_keys = base.lesson_positions()
    for g in old:
        old_keys.update(base.key(b) for b, _ in replay(g))
    dev_keys = old_keys.copy()
    training = []
    reasons = collections.Counter()
    for g in cand_games:
        for color in ("white", "black"):
            training.extend(sample(g, color, config["fullmoves"], dev_keys, reasons))
    sealed = old_keys | {base.key(b) for g in cand_games for b, _ in replay(g)}
    counts = {}
    fresh = []
    used_game_ids = set()
    for role in ("anand", "control"):
        for family in FAMILIES:
            pool = raw[family]
            rows = ([(r, r["anandColor"], r["id"]) for r in pool["targets"]]
                    if role == "anand" else
                    [(r["game"], r["color"], r["anchor"]) for r in pool["controls"]])
            exclusions = collections.Counter()
            count = 0
            for row, color, anchor in rows:
                if row["id"] in used_game_ids:
                    raise ValueError("Test game appears twice")
                used_game_ids.add(row["id"])
                tagged = dict(row, cohort=role, family=family, anchor=anchor)
                for case in sample(tagged, color, config["fullmoves"], sealed, exclusions):
                    fresh.append(case)
                    count += 1
            counts[f"{family}/{role}"] = dict(games=len(rows), positions=count, excluded=exclusions)
    return config, policy, model, training, fresh, counts


def rows_hash(rows):
    labels = [[row["id"], b.ply(), base.key(b), move.uci()] for row, b, move in rows]
    return hashlib.sha256(json.dumps(labels, separators=(",", ":")).encode()).hexdigest()


def lock():
    config, policy, model, training, fresh, counts = fixture()
    protocol = dict(inputsSha256=base.sha(SPLIT), codeSha256=base.sha(Path(__file__)),
                    baseCodeSha256=base.sha(HERE / "stockfish-baseline.py"),
                    policyCodeSha256=base.sha(HERE / "stockfish-style-experiment.py"),
                    originalProtocolSha256=base.sha(v1.PROTOCOL), anandModelSha256=ANAND_MODEL,
                    candidateConfigSha256=base.sha(base.SPLIT),
                    controlFitPositions=model["fitPositions"],
                    developmentRowsSha256=rows_hash(training), testRowsSha256=rows_hash(fresh),
                    testCounts=counts, developmentPositions=len(training),
                    sampling="v1 fullmove indices; dedup full-board key; prioritize Anand first",
                    comparisonFit="same total as Anand, fixed white/black quotas in stable hash order",
                    rollout="disabled; report descriptive matches and cp cost only")
    return protocol, config, policy, model, training, fresh


def open_engine(config):
    assets = (base.ENGINE, base.ENGINE.with_suffix(".wasm"))
    if {p.name: base.sha(p) for p in assets} != config["engineSha256"]:
        raise ValueError("Engine changed")
    engine = chess.engine.SimpleEngine.popen_uci(["node", str(base.ENGINE)], timeout=40)
    if engine.id.get("name") != config["engineName"]:
        engine.close()
        raise ValueError("Engine identity changed")
    engine.configure({"Hash": config["hashMb"], "Threads": 1})
    return engine


def train_control(cfg, policy, training, fit_count):
    # Stable hash avoids taking a contiguous run of rounds or favoring one color.
    order = sorted(training, key=lambda item: hashlib.sha256(
        f'{item[0]["id"]}:{item[1].ply()}'.encode()).hexdigest())
    needed = {"white": (fit_count+1)//2, "black": fit_count//2}
    samples = []
    with open_engine(cfg) as engine:
        for i, (row, actual, candidates, options, _) in enumerate(v1.observations(engine, order, cfg)):
            color = "white" if order[i][1].turn else "black"
            if needed[color] == 0 or len(candidates) < 2:
                continue
            target = next((n for n, (m, _) in enumerate(candidates) if m == actual), None)
            if target is not None:
                samples.append((options, target))
                needed[color] -= 1
                if not any(needed.values()):
                    break
    if len(samples) != fit_count:
        raise ValueError("Comparison needs equal eligible decision count")
    return v1.fit(samples, policy)


def results(config, policy, model, other, fresh):
    events = collections.defaultdict(collections.Counter)
    games = {}
    with open_engine(config) as engine:
        for row, actual, candidates, options, _ in v1.observations(engine, fresh, config):
            a = v1.paired(actual, candidates, v1.choose(options, model["weights"], policy))
            c = v1.paired(actual, candidates, v1.choose(options, other["weights"], policy))
            counters = dict(positions=1, stockfish=a["baselineHits"])
            for name, item in (("anand", a), ("control", c)):
                counters.update({f"{name}_{key}": item[key]
                                 for key in ("modelHits", "gains", "losses", "changed", "lossCpTotal")})
            bucket = f'{row["family"]}/{row["cohort"]}'
            events[bucket].update(counters)
            group = games.setdefault(row["id"], dict(bucket=bucket, anchor=row["anchor"],
                                                     counts=collections.Counter()))
            group["counts"].update(counters)
    specificity = {}
    for family in FAMILIES:
        anand, control = (events[f"{family}/{role}"] for role in ("anand", "control"))
        def gap(group):
            return (group["anand_modelHits"] - group["control_modelHits"]) / group["positions"]
        specificity[family] = gap(anand) - gap(control)
    return dict(byFamilyAndCohort=events, byGame=games, identityGapByFamily=specificity,
                note="Two event families; exploratory paired results, no strength or identity claim.")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("stage", choices=("lock", "fit-control", "evaluate"))
    p.add_argument("--lock", required=True, type=Path)
    p.add_argument("--control-model", type=Path)
    p.add_argument("--control-sha256")
    p.add_argument("--output", type=Path)
    args = p.parse_args()
    plan, config, policy, model, training, fresh = lock()
    if args.stage == "lock":
        v1.write(args.lock, plan)
        print(json.dumps(plan["testCounts"], sort_keys=True))
        return
    if read(args.lock) != plan or not args.control_model:
        raise ValueError("Missing or inconsistent frozen comparison")
    if args.stage == "fit-control":
        weights = train_control(config, policy, training, plan["controlFitPositions"])
        v1.write(args.control_model, dict(weights=weights, fitPositions=plan["controlFitPositions"],
                                         lockSha256=base.sha(args.lock),
                                         source="Candidates development only"))
        print(base.sha(args.control_model))
        return
    if not args.output or not args.control_sha256 or base.sha(args.control_model) != args.control_sha256:
        raise ValueError("Fresh evaluation needs a frozen control model")
    other = read(args.control_model)
    if (other["lockSha256"] != base.sha(args.lock) or other["fitPositions"] != plan["controlFitPositions"]
            or len(other["weights"]) != len(v1.FEATURES) or not all(math.isfinite(w) for w in other["weights"])):
        raise ValueError("Invalid locked control weights")
    report = results(config, policy, model, other, fresh)
    report.update(lockSha256=base.sha(args.lock), controlSha256=base.sha(args.control_model))
    v1.write(args.output, report)
    print(json.dumps(report["byFamilyAndCohort"], sort_keys=True))


if __name__ == "__main__":
    main()

