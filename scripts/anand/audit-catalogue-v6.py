#!/usr/bin/env python3
"""Inventory Anand's pinned public catalogue; never train, score or mint a split."""
import argparse
from collections import Counter, defaultdict
import hashlib
import io
import json
from pathlib import Path
import runpy

import chess
import chess.pgn

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "anand"
VERSION = "ef4be555d40725b1a64dbb9ed4a2dc3bbd2a5c92cbe287ae92704d96d25e58b0"
MANIFEST_SHA = "51d54ab8e740694fee7cc51849436aa89b937f1de48aafe3d45a7f654f7b4a00"
TARGET = "5000017"
RETIRED_FAMILIES = ("World Chess Championship", "Norway Chess", "European Chess Club Cup",
                    "German Bundesliga", "Wijk aan Zee / Tata Steel Masters",
                    "FIDE Candidates Tournament")
# Deliberately exact labels, not fuzzy aliases or a time-class heuristic.
FAMILIES = {
    "German Bundesliga 2025/26": "German Bundesliga",
    "Global Chess League 2025 | Final": "Global Chess League",
    "Global Chess League 2025 | Round-Robin": "Global Chess League",
    "Tech Mahindra Global Chess League 2026 | Preliminary Stage": "Global Chess League",
    "Jerusalem Masters 2025 | Finals and third-place match": "Jerusalem Masters",
    "Jerusalem Masters 2025 | Round Robin": "Jerusalem Masters",
    "Jerusalem Masters 2025 | Semifinal": "Jerusalem Masters",
    "FIDE World Team Rapid & Blitz Chess Championships 2026 | Blitz | Knockout": "FIDE World Team Rapid & Blitz",
    "FIDE World Team Rapid & Blitz Chess Championships 2026 | Blitz | Pool A": "FIDE World Team Rapid & Blitz",
    "FIDE World Team Rapid & Blitz Chess Championships 2026 | Rapid | Matches 1-10": "FIDE World Team Rapid & Blitz",
    "FIDE World Team Rapid & Blitz Chess Championships 2026 | Rapid | Matches 11+": "FIDE World Team Rapid & Blitz",
    "Tata Steel India Rapid & Blitz 2026 | Blitz Men": "Tata Steel India Rapid & Blitz",
    "Tata Steel India Rapid & Blitz 2026 | Rapid Men": "Tata Steel India Rapid & Blitz",
}
CLOCKS = {"3+2": "blitz", "15+5": "rapid", "15+10": "rapid"}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read_json(path, expected=None):
    raw = path.read_bytes()
    if expected is not None and sha(raw) != expected:
        raise ValueError(f"Checksum changed: {path.name}")
    return json.loads(raw)


def ref(root, descriptor):
    path = root / descriptor["path"]
    raw = path.read_bytes()
    if len(raw) != descriptor["bytes"] or sha(raw) != descriptor["sha256"]:
        raise ValueError(f"Catalogue reference integrity: {descriptor['path']}")
    return json.loads(raw)


def position(board):
    def key(b):
        return " ".join(b.fen(en_passant="legal").split()[:4])
    # Color swap + rank reflection preserves castling and legal en passant.
    return min(key(board), key(board.mirror()))


def replay(moves, include_final=False):
    board = chess.Board()
    roots = []
    for move in moves:
        if move not in board.legal_moves:
            raise ValueError("Illegal recorded move")
        roots.append(position(board))
        board.push(move)
    if include_final:
        roots.append(position(board))
    return tuple(roots)


def uci_moves(text):
    board = chess.Board()
    moves = []
    for uci in text.split():
        move = board.parse_uci(uci)
        moves.append(move)
        board.push(move)
    return tuple(moves)


def coverage_sources():
    old = read_json(DATA / "baseline-split-v1.json")
    v2 = read_json(DATA / "style-v2-prospective-split.json")
    pins = old["corpusSha256"] | v2["sha256"]
    pins["style-v2-prospective-split.json"] = sha((DATA / "style-v2-prospective-split.json").read_bytes())
    rows = []
    for name, field in (("seed.json", "games"), ("championships.json", "games"),
                        ("bundesliga-v2-candidate.json", "targets"),
                        ("wijk-v2-candidate.json", "targets"),
                        ("candidates-v2-candidate.json", "games")):
        source = read_json(DATA / name, pins[name])
        rows.extend((row, field == "targets" or row.get("speed") == "classical",
                     name != "candidates-v2-candidate.json") for row in source[field])
        rows.extend((control["game"], True, False) for control in source.get("controls", []))
    # All prior games, regardless of speed or role, block repeated positions.
    mains = defaultdict(list)
    positions = set()
    count = Counter()
    for row, classical, anand in rows:
        moves = uci_moves(row["moves"])
        positions.update(replay(moves, include_final=True))
        color = row.get("color", row.get("anandColor"))
        if anand:
            if color not in ("white", "black"):
                raise ValueError("Missing target color")
            count["anandRows"] += 1
            count["classicalAnandRows"] += int(classical)
            mains[(color, tuple(m.uci() for m in moves))].append(classical)
        else:
            count["peerRows"] += 1
    # Original published guided calculation lesson.
    baseline = runpy.run_path(str(ROOT / "scripts/anand/stockfish-baseline.py"))
    positions.update(position(chess.Board(fen + " 0 1")) for fen in baseline["lesson_positions"]())
    return mains, positions, dict(count), pins


def evidence():
    sources = set()
    positions = set()
    def visit(value):
        if isinstance(value, dict):
            for key, val in value.items():
                if key in ("gameId", "sourceGameId") and isinstance(val, str):
                    sources.add(val)
                if key == "fen" and isinstance(val, str):
                    board = chess.Board(val)
                    if not board.is_valid():
                        raise ValueError("Invalid published exercise position")
                    positions.add(position(board))
                visit(val)
        elif isinstance(value, list):
            for entry in value:
                visit(entry)
    files = sorted((ROOT / "data/master-coaching").glob("*.json"))
    for file in files:
        visit(read_json(file))
    return sources, positions, {file.name: sha(file.read_bytes()) for file in files}


def catalogue(root):
    manifest = read_json(root / "manifest.json", MANIFEST_SHA)
    if manifest["version"] != VERSION or manifest["gameCount"] != 10729 or manifest["playerCount"] != 399:
        raise ValueError("Unexpected catalogue version or cardinality")
    directory = ref(root, manifest["directory"])
    player, = (p for p in directory["players"] if p["id"] == TARGET)
    roster = ref(root, player["games"])
    entries = roster["entries"]
    if roster["playerId"] != TARGET or len(entries) != roster["gameCount"] or len(entries) != player["gameCount"]:
        raise ValueError("Player membership mismatch")
    shards = {s["id"]: s for s in ref(root, directory["scoreDirectory"])["shards"]}
    cache = {}
    ids = set()
    for entry in entries:
        id_, shard = entry["id"], entry["scoreShard"]
        if id_ in ids:
            raise ValueError("Duplicate game identity")
        ids.add(id_)
        if shard not in cache:
            cache[shard] = ref(root, shards[shard]["score"])
        raw = cache[shard][id_]
        game = chess.pgn.read_game(io.StringIO(raw))
        if game is None or game.errors or game.board().fen() != chess.STARTING_FEN:
            raise ValueError(f"Nonstandard or illegal game: {id_}")
        tags = game.headers
        if tags.get("Result") not in ("1-0", "0-1", "1/2-1/2") or tags.get("Date", "").replace(".", "-") != entry["date"]:
            raise ValueError(f"Invalid result/date: {id_}")
        white, black = tags.get("WhiteFideId") == TARGET, tags.get("BlackFideId") == TARGET
        if white == black:
            raise ValueError(f"FIDE target mismatch: {id_}")
        moves = tuple(game.mainline_moves())
        if not moves:
            raise ValueError("Missing mainline")
        yield id_, "white" if white else "black", tags, moves


def audit(root):
    known, prior, prior_counts, pins = coverage_sources()
    exercises, exercise_positions, source_pins = evidence()
    prior.update(exercise_positions)
    coverage = Counter()
    events = defaultdict(Counter)
    rows = []
    exact = set()
    for id_, color, tags, moves in catalogue(root):
        label = tags.get("BroadcastName", "")
        family = FAMILIES.get(label, "unmapped")
        clock = tags.get("TimeControl")
        speed = CLOCKS.get(clock, "unknown")
        score = (color, tuple(m.uci() for m in moves))
        if score in exact:
            raise ValueError("Duplicate target mainline in catalogue")
        exact.add(score)
        duplicate = score in known
        if duplicate and any(known[score]):
            if speed != "unknown":
                raise ValueError("Prior time classification conflicts")
            speed = "classical"
        # Opening transpositions are normal: report counts, not fresh eligibility.
        roots = replay(moves)
        target_roots = [r for i, r in enumerate(roots) if (i % 2 == 0) == (color == "white")]
        overlaps = sum(r in prior for r in target_roots)
        # Audit only: this version never certifies an independent event or game.
        if family in RETIRED_FAMILIES:
            reason = "priorEventFamily"
        elif id_ in exercises:
            reason = "publishedInstruction"
        elif duplicate:
            reason = "priorMainline"
        elif speed != "classical":
            reason = "unverifiedTimeClass" if speed == "unknown" else "nonClassical"
        else:
            reason = "requiresProspectiveReview"
        coverage[speed] += 1
        events[(family, label)][speed] += 1
        rows.append(dict(id=id_, year=tags["Date"][:4], family=family, event=label,
                         color=color, clock=clock, speed=speed, priorMainline=duplicate,
                         instructionSource=id_ in exercises, targetPositions=len(target_roots),
                         priorPositionOccurrences=overlaps, exclusion=reason))
    counts = Counter(row["exclusion"] for row in rows)
    return dict(schemaVersion=1, catalogueVersion=VERSION, manifestSha256=MANIFEST_SHA,
                priorInputSha256=pins, coachingInputSha256=source_pins,
                publishedLessonSourceSha256=sha((ROOT / "src/masterGames.ts").read_bytes()),
                prior=prior_counts, priorPositionKeys=len(prior), retiredFamilies=RETIRED_FAMILIES,
                games=len(rows), timeClasses=dict(coverage), colors=dict(Counter(r["color"] for r in rows)),
                years=dict(Counter(r["year"] for r in rows)),
                exactPriorMainlines=sum(r["priorMainline"] for r in rows),
                knownInstructionSources=sum(r["instructionSource"] for r in rows),
                exclusions=dict(counts),
                eventCoverage=[dict(family=f, event=e, counts=dict(c)) for (f,e),c in sorted(events.items())],
                upperBoundNewClassicalTargetTurns=sum(r["targetPositions"] for r in rows if r["exclusion"]=="requiresProspectiveReview"),
                freshEligibleDecisions=0, minimumUnforcedHeldOutDecisions=1000,
                status="inventory-only; no split, model, evaluation or eligibility approval",
                rows=sorted(rows,key=lambda r:r["id"]))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--catalogue",type=Path,required=True)
    cli.add_argument("--output",type=Path,required=True)
    args=cli.parse_args()
    args.output.write_text(json.dumps(audit(args.catalogue),sort_keys=True,indent=2)+"\n",encoding="utf-8")


if __name__ == "__main__":
    main()
