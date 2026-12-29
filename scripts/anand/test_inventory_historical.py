import io
import json
from pathlib import Path
import runpy
import unittest

m = runpy.run_path(str(Path(__file__).with_name("inventory-historical.py")))

GAME = """[Event "Example"]
[Date "2001.03.04"]
[White "Anand,V"]
[Black "Opponent"]
[Result "1-0"]

1. e4 {Private annotation must never reach report.} e5 2. Nf3 (2. Bc4) Nc6 1-0

"""


def candidate(text=GAME):
    return m["candidate"](*next(m["parse"](io.StringIO(text))))


class HistoricalInventoryTests(unittest.TestCase):
    def test_exact_target_and_score_not_published(self):
        status, row = candidate()
        self.assertEqual(status, "accepted")
        summary = m["summarize"]([row], {status: 1}, set(), set(), set())
        self.assertEqual(summary["distinctMainlines"], 1)
        self.assertEqual(summary["counts"]["unmatchedTargetTurnsUpperBound"], 2)
        self.assertEqual(summary["freshEligibleDecisions"], 0)
        for forbidden in ("e2e4", "Opponent", "Private annotation", "2001-03-04"):
            self.assertNotIn(forbidden, json.dumps(summary))

    def test_namesake_dual_identity_and_inconsistent_fide(self):
        for text in (GAME.replace("Anand,V", "Anand,Vignesh"),
                     GAME.replace("Anand,V", "Anand,V2"),
                     GAME.replace("Opponent", "Anand, Viswanathan"),
                     GAME.replace('[White "Anand,V"]', '[White "Anand,V"]\n[WhiteFideId "12"]')):
            self.assertEqual(candidate(text)[0], "notExactTarget")

    def test_illegal_unfinished_mismatched_variant_and_short(self):
        cases = [(GAME.replace("Nc6", "Nc5"), "illegalOrNonstandard"),
                 (GAME.replace("Nc6 1-0", "Nc6 0-1"), "unfinishedOrResultMismatch"),
                 (GAME.replace("Nc6 1-0", "Nc6"), "unfinishedOrResultMismatch"),
                 (GAME.replace('Result "1-0"', 'Result "*"'), "unfinishedOrResultMismatch"),
                 (GAME.replace('[Event "Example"]', '[Event "Example"]\n[Variant "Chess960"]'), "illegalOrNonstandard"),
                 (GAME.replace("2. Nf3 (2. Bc4) Nc6", ""), "shortScore")]
        for text, expected in cases:
            with self.subTest(expected=expected):
                self.assertEqual(candidate(text)[0], expected)

    def test_retired_families_and_raw_hints_not_approval(self):
        for name in ("WCh", "FIDE-Wch k.o.", "Corus A", "Hoogovens", "Candidates",
                     "European Club Cup", "Norway Chess", "Bundesliga"):
            self.assertIsNotNone(m["retired"](name))
        for name in ("Amber Blindfold", "Advanced Chess", "WR Armageddon", "World Blitz", "Rapid Match"):
            self.assertNotEqual(m["format_hint"](name), "unknown")
        self.assertEqual(m["format_hint"]("Linares"), "unknown")

    def test_internal_prefix_duplicate_and_metadata_conflict(self):
        _, a = candidate()
        _, b = candidate(GAME.replace("Nc6 1-0", "Nc6 3. Bb5 a6 1-0"))
        self.assertEqual(m["prefix_keys"]({a["key"], b["key"]}, {a["key"], b["key"]}),
                         {a["key"], b["key"]})
        conflicting = dict(a, event="Different")
        summary = m["summarize"]([a, b, conflicting], {"accepted": 3}, set(), set(), set())
        self.assertEqual(summary["counts"]["metadataConflictMainlines"], 1)
        self.assertEqual(summary["counts"]["duplicateHeaderRows"], 1)
        self.assertEqual(summary["counts"]["unmatchedDatedUnknownFormatCandidates"], 0)

    def test_known_prefix_and_missing_day_excluded(self):
        _, a = candidate()
        _, b = candidate(GAME.replace("Nc6 1-0", "Nc6 3. Bb5 a6 1-0"))
        summary = m["summarize"]([a], {"accepted": 1}, {b["key"]}, set(), set())
        self.assertEqual(summary["knownPrefixMainlines"], 1)
        self.assertEqual(summary["counts"]["unmatchedDatedUnknownFormatCandidates"], 0)
        _, a = candidate(GAME.replace("2001.03.04", "2001.??.??"))
        summary = m["summarize"]([a], {"accepted": 1}, set(), set(), set())
        self.assertEqual(summary["counts"]["missingFullDate"], 1)
        self.assertEqual(summary["counts"]["unmatchedDatedUnknownFormatCandidates"], 0)


if __name__ == "__main__":
    unittest.main()
