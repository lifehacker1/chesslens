import importlib.util
import json
from pathlib import Path
import unittest

import chess
import chess.engine

spec = importlib.util.spec_from_file_location("baseline", Path(__file__).with_name("stockfish-baseline.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def case(move, score, turn=chess.WHITE):
    return {"pv": [chess.Move.from_uci(move)], "score": chess.engine.PovScore(score, turn)}


class BaselineTests(unittest.TestCase):
    def test_in_budget_without_top_match_is_only_headroom(self):
        board = chess.Board()
        infos = [case("e2e4", chess.engine.Cp(33)), case("d2d4", chess.engine.Cp(26)),
                 case("g1f3", chess.engine.Cp(16))]
        q = m.position_counts(board, chess.Move.from_uci("d2d4"), infos, 15)
        self.assertEqual((q["top1"], q["shortlist"], q["budgetHeadroom"], q["rerankable"]), (0, 1, 1, 1))
        q = m.position_counts(board, chess.Move.from_uci("g1f3"), infos, 15)
        self.assertEqual((q["shortlist"], q["budgetEligible"]), (1, 0))

    def test_partial_multipv_iteration_cannot_mix_depths(self):
        lines = [
            dict(case("e2e4", chess.engine.Cp(20)), depth=2, multipv=1),
            dict(case("d2d4", chess.engine.Cp(10)), depth=2, multipv=2),
            dict(case("d2d4", chess.engine.Cp(8)), depth=3, multipv=1),
        ]
        self.assertEqual(m.last_complete_iteration(lines, chess.Board(), 2), lines[:2])

    def test_forcing_mate_locks_engine_first_choice(self):
        board = chess.Board()
        infos = [case("e2e4", chess.engine.Mate(4)), case("d2d4", chess.engine.Cp(25))]
        q = m.position_counts(board, chess.Move.from_uci("d2d4"), infos, 15)
        self.assertEqual((q["mateGuard"], q["shortlist"], q["budgetHeadroom"], q["rerankable"]), (1, 1, 0, 0))

    def test_transposition_key_and_castling_rights(self):
        a, b = chess.Board(), chess.Board()
        for move in ("Nf3", "Nf6", "g3", "g6"):
            a.push_san(move)
        for move in ("g3", "g6", "Nf3", "Nf6"):
            b.push_san(move)
        self.assertNotEqual(a.fen(), b.fen())
        self.assertEqual(m.key(a), m.key(b))
        b.castling_rights = 0
        self.assertNotEqual(m.key(a), m.key(b))

    def test_fixed_events_no_position_leakage(self):
        cfg = json.loads(m.SPLIT.read_text())
        out = m.pool(cfg)
        dev = {m.key(board) for _, board, _ in out["development"]}
        held = {m.key(board) for _, board, _ in out["holdout"]}
        self.assertTrue(dev and held)
        self.assertFalse(dev & held)
        self.assertFalse((dev | held) & m.lesson_positions())
        for split, cases in out.items():
            self.assertEqual(set(cfg["events"][split]), {game["event"] for game, _, _ in cases})
            self.assertEqual(len(cases), len({m.key(board) for _, board, _ in cases}))
            self.assertTrue(all(move in board.legal_moves and board.move_stack for _, board, move in cases))


if __name__ == "__main__":
    unittest.main()
