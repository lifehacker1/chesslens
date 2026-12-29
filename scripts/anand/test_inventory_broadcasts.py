import hashlib
import json
from pathlib import Path
import runpy
import tempfile
import unittest

import zstandard

m = runpy.run_path(str(Path(__file__).with_name("inventory-broadcasts.py")))
GAME = """[Event "Example classical"]
[Date "2024.01.01"]
[Round "1"]
[White "Anand, Viswanathan"]
[Black "Opponent"]
[WhiteFideId "5000017"]
[BlackFideId "12345"]
[Result "1-0"]
[TimeControl "5400+30"]
[GameURL "https://lichess.org/broadcast/example/round-1/abcd1234/xyz45678"]

1. e4 { do not include commentary } e5 2. Nf3 (2. Bc4) Nc6 1-0

"""


class InventoryTests(unittest.TestCase):
    def test_clean_scores_not_commentary(self):
        status, row = m["record"](GAME, "2024-01")
        self.assertEqual(status, "accepted")
        self.assertEqual(row["moves"], "e2e4 e7e5 g1f3 b8c6")
        self.assertEqual(row["sourceId"], "xyz45678")
        self.assertEqual(row["rawClock"], "5400+30")
        self.assertEqual(row["clockHint"], "classical")
        self.assertEqual(row["identity"], "fide")
        self.assertEqual(row["date"], "2024-01-01")
        self.assertNotIn("commentary", json.dumps(row))

    def test_identification_and_source_guard(self):
        self.assertEqual(m["record"](GAME.replace('5000017', '777'), "2024-01")[0],
                         "identityConflict")
        self.assertEqual(m["record"](GAME.replace('[WhiteFideId "5000017"]\n', ""), "2024-01")[1]["identity"],
                         "exactAlias")
        self.assertEqual(m["record"](GAME.replace('lichess.org', 'example.org'), "2024-01")[0],
                         "missingSource")
        self.assertEqual(m["record"](GAME.replace('1-0', '*'), "2024-01")[0],
                         "unfinishedOrVariant")
        self.assertEqual(m["record"](GAME.replace('Nc6', 'Nc5'), "2024-01")[0],
                         "illegalOrNonstandard")

    def test_variant_event_even_if_standard_pgn(self):
        for event in ("No-Castling Masters", "Dortmund | NC-Masters", "Fischer Random", "Casablanca Chess 2024"):
            self.assertEqual(m["record"](GAME.replace("Example classical",event), "2024-01")[0],
                             "variantEvent")
        self.assertEqual(m["record"](GAME.replace('Anand, Viswanathan','V. Anand')
                         .replace('[WhiteFideId "5000017"]\n', ""), "2024-01")[0], "unverifiedName")

    def test_exact_id_in_restricted_low_rating_section_is_quarantined(self):
        low = GAME.replace('[Event "Example classical"]', '[Event "Example"]\n[BroadcastName "Example | U1300"]')
        self.assertEqual(m["record"](low, "2024-01")[0], "identityEventReview")
        low = GAME.replace('[WhiteFideId "5000017"]', '[WhiteFideId "5000017"]\n[WhiteElo "1200"]')
        self.assertEqual(m["record"](low, "2024-01")[0], "identityEventReview")

    def test_time_header_ambiguity_and_retired_families(self):
        for clock, expected in [("3+2", "blitz"), ("15+5", "rapid"), ("15+10", "rapid"),
                                ("300+2", "blitz"), ("900+10", "rapid"), ("5400+30", "classical"),
                                ("40/7200:1800+30", "classical"), ("90+30", "unknown"),
                                ("10+0", "unknown"), (None, "unknown")]:
            self.assertEqual(m["clock_hint"](clock), expected)
        self.assertEqual(m["family_hint"]("Corus Chess", ""), "Wijk aan Zee / Tata Steel Masters")
        self.assertEqual(m["family_hint"]("Bundesliga 2025/26", ""), "German Bundesliga")
        self.assertIsNone(m["family_hint"]("Tata Steel Chess India Rapid & Blitz", ""))
        self.assertIsNone(m["family_hint"]("New tournament", ""))

    def test_unknown_date_never_filled_from_month(self):
        _, row = m["record"](GAME.replace("2024.01.01", "2024.02.31"), "2024-01")
        self.assertIsNone(row["date"])
        self.assertEqual(row["rawDate"], "2024.02.31")
        self.assertEqual(m["valid_day"]("2024-10-14"), "2024-10-14")
        self.assertIsNone(m["valid_day"]("2024-10.14"))

    def test_hash_before_parse_and_source_aliases(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "lichess_db_broadcast_2024-01.pgn.zst"
            data = zstandard.ZstdCompressor().compress((GAME + GAME).encode())
            path.write_bytes(data)
            with self.assertRaisesRegex(ValueError, "checksum"):
                m["scan"](path, "0" * 64)
            stats, rows = m["scan"](path, hashlib.sha256(data).hexdigest())
            self.assertEqual(stats["records"], 2)
            self.assertEqual(len(rows), 2)
            report = m["summarize"]([stats], rows, {rows[0]["key"]}, {"xyz45678"}, set(), "test")
            self.assertEqual(report["distinctMainlines"], 1)
            self.assertEqual(report["repeatedMainlineRecords"], 1)
            self.assertEqual(report["priorResearchMainlines"], 1)
            self.assertEqual(report["v6Mainlines"], 1)
            self.assertEqual(report["freshEligibleDecisions"], 0)

    def test_prefix_and_source_conflict_not_silently_collapsed(self):
        _, one = m["record"](GAME, "2024-01")
        _, two = m["record"](GAME.replace("2. Nf3 (2. Bc4) Nc6 ", ""), "2024-01")
        _, three = m["record"](GAME.replace("Nc6", "Nf6"), "2024-01")
        rows = [one, two, three]
        report = m["summarize"]([dict(records=3, bytes=0, counts={"accepted":3})],
                               rows, set(), set(), set(), "test")
        self.assertEqual(report["distinctMainlines"], 3)
        self.assertEqual(report["sourceConflicts"], ["xyz45678"])
        self.assertEqual(len(report["possiblePrefixPairs"]), 2)
        self.assertEqual(len(report["possibleMatchConflicts"]), 1)

    def test_full_month_pin(self):
        pinned = m["load_pins"](m["DATA"] / "broadcast-checksums-v1.json")
        self.assertEqual(len(pinned["archives"]), 83)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "pins.json"
            pinned["archives"].pop(next(iter(pinned["archives"])))
            path.write_text(json.dumps(pinned))
            with self.assertRaisesRegex(ValueError, "83-month"):
                m["load_pins"](path)


if __name__ == "__main__":
    unittest.main()
