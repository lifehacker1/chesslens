import collections
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location(
    "identity", Path(__file__).with_name("stockfish-identity-v2.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class IdentityV2Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.plan, cls.cfg, _, _, cls.training, cls.fresh = m.lock()

    def test_protocol_and_sample_are_frozen(self):
        self.assertEqual(m.read(m.DATA / "style-v2-run-lock.json"), self.plan)
        self.assertEqual(self.plan["controlFitPositions"], 97)
        self.assertEqual({k: v["positions"] for k, v in self.plan["testCounts"].items()},
                         {"bundesliga/anand": 69, "bundesliga/control": 142,
                          "wijk/anand": 59, "wijk/control": 124})
        self.assertEqual(sum(self.plan["testCounts"][k]["games"]
                             for k in self.plan["testCounts"]), 84)

    def test_entire_game_histories_and_roles_are_disjoint(self):
        old = m.base.lesson_positions()
        for path in [*self.cfg["corpusSha256"], "candidates-v2-candidate.json"]:
            for game in m.read(m.DATA / path)["games"]:
                old.update(m.base.key(b) for b, _ in m.replay(game))
        actual = [m.base.key(b) for _, b, _ in self.fresh]
        self.assertFalse(set(actual) & old)
        self.assertEqual(len(actual), len(set(actual)))
        for _, board, move in self.fresh:
            self.assertTrue(board.move_stack)
            self.assertIn(move, board.legal_moves)
        roles = collections.defaultdict(set)
        for row, _, _ in self.fresh:
            roles[row["id"]].add(row["cohort"])
        self.assertTrue(all(len(s) == 1 for s in roles.values()))


if __name__ == "__main__":
    unittest.main()
