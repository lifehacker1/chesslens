import collections
import hashlib
import importlib.util
import json
from pathlib import Path
import unittest

import chess

spec = importlib.util.spec_from_file_location(
    "championships", Path(__file__).with_name("import-anand-championships.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
ROOT = Path(__file__).resolve().parents[2]
SCORE = ("1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.0-0 Nf6 5.d3 d6 "
         "6.Nc3 0-0 7.Bg5 h6 8.Bh4 a6 9.a4 Be6 10.Bxe6 fxe6 ½–½")


class ChampionshipTests(unittest.TestCase):
    def test_full_legal_line_keeps_castling(self):
        score = m.SCORE.search(SCORE)[0]
        result, moves = m.parse_score(score)
        self.assertEqual(result, "1/2-1/2")
        self.assertEqual(moves.split()[6], "e1g1")
        self.assertEqual(moves.split()[11], "e8g8")
        self.assertEqual(len(moves.split()), 20)

    def test_rejects_invalid_or_incomplete_scores(self):
        for text in (SCORE.replace("6.Nc3", "7.Nc3"), SCORE.replace("d3", "Qh8"),
                     SCORE.replace("d3", "--"), SCORE.rsplit(" ", 1)[0]):
            with self.assertRaises(ValueError):
                m.parse_score(text)

    def test_snapshot_rounds_source_and_exact_dedup(self):
        path = ROOT / "data" / "anand"
        d = json.loads((path / "championships.json").read_text())
        seed = json.loads((path / "seed.json").read_text())
        events = collections.defaultdict(set)
        seen = {row["id"] for row in seed["games"]}
        manifest = {r["year"]: r for r in d["matches"]}
        for row in d["games"]:
            self.assertEqual(row["speed"], "classical")
            self.assertIn(row["result"], m.RESULTS)
            self.assertIn(row["color"], {"white", "black"})
            year = int(row["event"].split()[-1])
            self.assertTrue(row["source"].startswith(manifest[year]["source"] + "#"))
            self.assertNotIn(row["round"], events[year])
            events[year].add(row["round"])
            uid = hashlib.sha256((row["color"] + ":" + row["moves"]).encode()).hexdigest()[:24]
            self.assertEqual(row["id"], uid)
            self.assertNotIn(uid, seen)
            seen.add(uid)
            board = chess.Board()
            for uci in row["moves"].split():
                board.push_uci(uci)
        for year, (_, total) in m.MATCHES.items():
            self.assertEqual(events[year], set(range(1, total + 1)) - ({1} if year == 2012 else set()))
        self.assertEqual(len(d["games"]), 55)


if __name__ == "__main__":
    unittest.main()
