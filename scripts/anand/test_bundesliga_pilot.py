import hashlib
import importlib.util
import json
from pathlib import Path
import unittest

import chess

spec = importlib.util.spec_from_file_location(
    "bundesliga", Path(__file__).with_name("import-bundesliga-pilot.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "anand"


class BundesligaTests(unittest.TestCase):
    def test_select_uses_round_color_and_rating_not_outcome(self):
        cfg = {"maxRatingDifference": 125, "minimumControlRating": 2650,
               "controlsPerAnchor": 2}
        target = {"id": "anand", "anandColor": "white", "season": "2024/25",
                  "date": "2025.02.01", "broadcastRound": "r",
                  "players": {"white": {"elo": 2750}, "black": {"elo": 2600}}}
        def row(uid, wr, br, round_id="r", name="Control"):
            return dict(target, id=uid, source=uid, anandColor=None,
                        broadcastRound=round_id,
                        players={"white": {"elo": wr, "name": name, "fideId": ""},
                                 "black": {"elo": br, "name": "Other", "fideId": ""}})
        rows = [row("invalid_name", 2750, 2600, name="Anand, Viswanathan"),
                row("wrong_round", 2750, 2600, "q"),
                row("too_low", 2630, 2600), row("too_far", 2750, 2750),
                row("ok2", 2700, 2620), row("ok1", 2750, 2600)]
        selected = m.select_controls(rows, [target], cfg)
        self.assertEqual([r["game"]["id"] for r in selected], ["ok1", "ok2"])

    def test_snapshot_integrity_and_event_isolation(self):
        sample = json.loads((DATA / "bundesliga-v2-candidate.json").read_text())
        cfg = json.loads((DATA / "bundesliga-v2-sources.json").read_text())
        holdout = json.loads((DATA / "baseline-split-v1.json").read_text())
        for events in holdout["events"].values():
            self.assertFalse(any("bundesliga" in name.lower() for name in events))
        old_games = set()
        for file in holdout["corpusSha256"]:
            old_games.update(r["moves"] for r in json.loads((DATA / file).read_text())["games"])
        prospect = json.loads((DATA / "style-v2-prospective-split.json").read_text())
        for file, digest in prospect["sha256"].items():
            self.assertEqual(hashlib.sha256((DATA / file).read_bytes()).hexdigest(), digest)
        self.assertFalse(prospect["sealedCandidate"]["trainingUse"])
        targets = {g["id"]: g for g in sample["targets"]}
        self.assertEqual(len(targets), 15)
        self.assertEqual(len(sample["controls"]), 30)
        self.assertEqual([ref["round"] for ref in sample["missing"]], [14])
        for g in list(targets.values()) + [r["game"] for r in sample["controls"]]:
            self.assertNotIn(g["moves"], old_games)
            old_games.add(g["moves"])
            self.assertEqual(g["eventFamily"], "German Bundesliga")
            board = chess.Board()
            for move in g["moves"].split():
                board.push_uci(move)
        for control in sample["controls"]:
            anchor = targets[control["anchor"]]
            game = control["game"]
            self.assertEqual(control["color"], anchor["anandColor"])
            self.assertIsNone(game["anandColor"])
            for field in ("date", "broadcastRound", "season"):
                self.assertEqual(game[field], anchor[field])
            self.assertGreaterEqual(game["players"][control["color"]]["elo"], cfg["minimumControlRating"])
            for color in ("white", "black"):
                self.assertLessEqual(abs(game["players"][color]["elo"] - anchor["players"][color]["elo"]),
                                     cfg["maxRatingDifference"])


if __name__ == "__main__":
    unittest.main()
