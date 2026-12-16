import importlib.util
import json
from pathlib import Path
import unittest

import chess
import chess.engine

spec = importlib.util.spec_from_file_location(
    "experiment", Path(__file__).with_name("stockfish-style-experiment.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class StyleExperimentTests(unittest.TestCase):
    def setUp(self):
        self.protocol = json.loads(m.PROTOCOL.read_text())

    def test_fit_is_deterministic_and_learns_to_prefer_a_feature(self):
        options = [((0.,) * len(m.FEATURES), 0),
                   ((1.,) + (0.,) * (len(m.FEATURES) - 1), 0)]
        samples = [(options, 1)] * 6
        weights = m.fit(samples, self.protocol)
        self.assertEqual(weights, m.fit(samples, self.protocol))
        self.assertGreater(weights[0], 0.)
        self.assertEqual(m.choose(options, weights, self.protocol), 1)
        self.assertEqual(m.choose(options, [0.] * len(m.FEATURES), self.protocol), 0)

    def test_features_do_not_mutate_game_history(self):
        board = chess.Board()
        board.push_san("e4")
        before = board.fen()
        features = m.features(board, board.parse_san("e5"))
        self.assertEqual(board.fen(), before)
        self.assertEqual(len(board.move_stack), 1)
        self.assertEqual(features[:3], (0., 0., 1.))
        self.assertTrue(all(-1 <= x <= 1 for x in features))

    def test_engine_cap_and_mate_guard(self):
        board = chess.Board()
        data = [("e2e4", chess.engine.Cp(30)), ("d2d4", chess.engine.Cp(15)),
                ("g1f3", chess.engine.Cp(14))]
        def infos():
            return [{"pv": [chess.Move.from_uci(u)], "score": chess.engine.PovScore(s, board.turn)}
                    for u, s in data]
        self.assertEqual([loss for _, loss in m.eligible(board, infos(), 15)], [0, 15])
        data[-1] = ("g1f3", chess.engine.Mate(-4))
        self.assertEqual(m.eligible(board, infos(), 15), [(chess.Move.from_uci("e2e4"), 0)])

    def test_paired_loss_counts_and_cluster_sensitivity(self):
        a, b = chess.Move.from_uci("e2e4"), chess.Move.from_uci("d2d4")
        before = m.paired(a, [(a, 0), (b, 10)], 1)
        after = m.paired(b, [(a, 0), (b, 10)], 1)
        self.assertEqual((before["losses"], after["gains"]), (1, 1))
        result = m.cluster_uncertainty({"a": before, "b": after})
        self.assertEqual(result["pairedTwoSidedSignFlipP"], 1.)
        self.assertEqual(result["leaveOneClusterOutNetRate"], {"a": 1., "b": -1.})


if __name__ == "__main__":
    unittest.main()
