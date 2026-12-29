import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import chess

spec = importlib.util.spec_from_file_location(
    "audit", Path(__file__).with_name("audit-catalogue-v6.py"))
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class CatalogueAuditTests(unittest.TestCase):
    def test_hash_mismatch_fails_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "manifest.json").write_text("{}")
            with self.assertRaisesRegex(ValueError, "Checksum changed"):
                list(audit.catalogue(root))
            data = b'{"entries":[]}'
            (root / "player.json").write_bytes(data)
            with self.assertRaisesRegex(ValueError, "reference integrity"):
                audit.ref(root, dict(path="player.json", bytes=len(data), sha256="0" * 64))

    def test_position_key_transposition_and_color_mirror(self):
        a, b = chess.Board(), chess.Board()
        for move in ("g1f3", "g8f6", "d2d4", "d7d5"):
            a.push_uci(move)
        for move in ("d2d4", "d7d5", "g1f3", "g8f6"):
            b.push_uci(move)
        self.assertEqual(audit.position(a), audit.position(b))
        self.assertEqual(audit.position(a), audit.position(a.mirror()))
        b.castling_rights = 0
        self.assertNotEqual(audit.position(a), audit.position(b))

    def test_legal_en_passant_not_erased(self):
        board = chess.Board("8/8/8/3pP3/8/8/8/K6k w - d6 0 1")
        without = board.copy()
        without.ep_square = None
        self.assertNotEqual(audit.position(board), audit.position(without))
        self.assertEqual(audit.position(board), audit.position(board.mirror()))

    def test_illegal_score_rejected(self):
        with self.assertRaises(ValueError):
            audit.replay([chess.Move.from_uci("e2e5")])

    def test_duplicate_classical_quarantined_and_instruction_excluded(self):
        score = audit.uci_moves("e2e4 e7e5 g1f3")
        diff = audit.uci_moves("d2d4 d7d5 c1f4")
        rapid = audit.uci_moves("c2c4 e7e5 b1c3")
        unfamiliar = audit.uci_moves("b1c3 e7e5 e2e4")
        def tags(label, clock=None):
            return dict(BroadcastName=label, TimeControl=clock, Date="2026.01.01")
        rows = [
            ("previous", "white", tags("German Bundesliga 2025/26"), score),
            ("lesson", "white", tags("Jerusalem Masters 2025 | Round Robin", "15+5"), diff),
            ("rapid", "white", tags("Jerusalem Masters 2025 | Round Robin", "15+5"), rapid),
            ("new", "white", tags("Some unfamiliar standard tournament", "90+30"), unfamiliar),
        ]
        with patch.object(audit, "catalogue", return_value=iter(rows)), \
                patch.object(audit, "coverage_sources", return_value=(
                    {("white", tuple(m.uci() for m in score)): [True]}, set(audit.replay(score)), {}, {})), \
                patch.object(audit, "evidence", return_value=({"lesson"}, set(), {})):
            result = audit.audit(Path("."))
        self.assertEqual(result["timeClasses"], {"classical": 1, "rapid": 2, "unknown": 1})
        self.assertEqual(result["exclusions"], {"priorEventFamily": 1, "publishedInstruction": 1,
                                               "nonClassical": 1, "unverifiedTimeClass": 1})
        self.assertEqual(result["freshEligibleDecisions"], 0)
        self.assertEqual(result["upperBoundNewClassicalTargetTurns"], 0)

    def test_pinned_prior_identity_counts(self):
        known, positions, counts, _ = audit.coverage_sources()
        self.assertEqual(counts, {"anandRows": 179, "classicalAnandRows": 96, "peerRows": 112})
        self.assertGreater(len(positions), 20000)
        self.assertTrue(known)


if __name__ == "__main__":
    unittest.main()
