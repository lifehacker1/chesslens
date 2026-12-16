import collections
import hashlib
import json
from pathlib import Path
import unittest

import chess

DATA = Path(__file__).resolve().parents[2] / "data" / "anand"


class WijkCandidatesTests(unittest.TestCase):
    def test_frozen_files_and_legal_unshared_scores(self):
        split = json.loads((DATA / "style-v2-prospective-split.json").read_text())
        cfg = json.loads((DATA / "wijk-candidates-v2-sources.json").read_text())
        for name in ("wijk-v2-candidate.json", "candidates-v2-candidate.json", "wijk-candidates-v2-sources.json"):
            self.assertEqual(hashlib.sha256((DATA / name).read_bytes()).hexdigest(), split["sha256"][name])
        wijk = json.loads((DATA / "wijk-v2-candidate.json").read_text())
        candidates = json.loads((DATA / "candidates-v2-candidate.json").read_text())
        self.assertEqual(wijk["files"], cfg["archives"])
        self.assertEqual(candidates["files"], cfg["archives"])
        self.assertEqual([g["round"] for g in wijk["targets"]], list(range(1, 14)))
        self.assertEqual(collections.Counter(g["round"] for g in candidates["games"]),
                         {n: 4 for n in range(1, 15)})
        self.assertFalse(split["secondSealedCandidate"]["trainingUse"])
        self.assertFalse(split["comparisonDevelopment"]["evaluationUse"])
        self.assertEqual(len(wijk["controls"]), 26)
        league = json.loads((DATA / "bundesliga-v2-candidate.json").read_text())
        old = league["targets"] + [r["game"] for r in league["controls"]]
        for name in ("seed.json", "championships.json"):
            old += json.loads((DATA / name).read_text())["games"]
        seen = {hashlib.sha256(g["moves"].encode()).hexdigest()[:24] for g in old}
        for g in wijk["targets"] + [r["game"] for r in wijk["controls"]] + candidates["games"]:
            self.assertNotIn(g["id"], seen)
            seen.add(g["id"])
            self.assertEqual(g["id"], hashlib.sha256(g["moves"].encode()).hexdigest()[:24])
            board = chess.Board()
            for move in g["moves"].split():
                board.push_uci(move)

    def test_matched_controls_and_heldout_anand_identity(self):
        wijk = json.loads((DATA / "wijk-v2-candidate.json").read_text())
        targets = {g["id"]: g for g in wijk["targets"]}
        for g in targets.values():
            self.assertEqual(g["players"][g["anandColor"]]["name"], "Anand, Viswanathan")
        for r in wijk["controls"]:
            g, a = r["game"], targets[r["anchor"]]
            self.assertIsNone(g["anandColor"])
            self.assertEqual(g["broadcastRound"], a["broadcastRound"])
            self.assertEqual(r["color"], a["anandColor"])
            self.assertGreaterEqual(g["players"][r["color"]]["entryElo"], 2650)
            for color in ("white", "black"):
                self.assertLessEqual(abs(g["players"][color]["entryElo"] - a["players"][color]["entryElo"]), 125)


if __name__ == "__main__":
    unittest.main()
