import importlib.util
import io
import tempfile
import unittest
from pathlib import Path

import zstandard

spec = importlib.util.spec_from_file_location("importer", Path(__file__).with_name("import-anand-broadcasts.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

GAME = """[Event "Example"]
[Site "Example"]
[Date "2024.01.01"]
[Round "1"]
[White "Some name"]
[Black "Opponent"]
[Result "1-0"]
[WhiteFideId "5000017"]
[TimeControl "5400+30"]
[GameURL "https://lichess.org/broadcast/example/round-1/abcd/xyz"]

1. e4 { ignore our comment } e5 2. Nf3 (2. Bc4) Nc6 1-0

"""


class ImportTests(unittest.TestCase):
    def test_extract_clean_legal_line_and_identity(self):
        status, row = m.read_record(GAME, "2024-01")
        self.assertEqual(status, "accepted")
        self.assertEqual(row["moves"], "e2e4 e7e5 g1f3 b8c6")
        self.assertEqual((row["color"], row["speed"], row["date"]), ("white", "classical", "2024.01.01"))
        self.assertEqual(m.get_color({"Black": "Anand, Viswanathan"}), "black")
        self.assertIsNone(m.get_color({"Black": "Anand, Viswanathan", "BlackFideId": "1"}))
        self.assertIsNone(m.get_color({"White": "Another Anand"}))
        self.assertEqual(m.read_record(GAME.replace("1-0", "*"), "2024-01")[0], "nonstandard_or_unfinished")
        self.assertEqual(m.read_record(GAME.replace("lichess.org", "example.test"), "2024-01")[0], "missing_source")

    def test_speed_classification_and_ambiguity(self):
        for time, label in [("300+2", "blitz"), ("900+10", "rapid"), ("40/7200:1800+30", "classical")]:
            self.assertEqual(m.speed({"TimeControl": time}), label)
        self.assertEqual(m.speed({"BroadcastName": "World Rapid & Blitz | Blitz", "Event": "Example"}), "blitz")
        self.assertEqual(m.speed({"Event": "Rapid & Blitz"}), "unknown")

    def test_norway_mixed_rounds(self):
        tags = {"BroadcastName": "2022 Norway Chess"}
        self.assertEqual(m.source_speed(tags, "[%clk 1:59:57] [%clk 1:59:52]"), "classical")
        self.assertEqual(m.source_speed(tags, "[%clk 0:09:58] [%clk 0:06:52]"), "armageddon")
        self.assertEqual(m.source_speed(tags, "[%clk 0:09:59]"), "unknown")

    def test_european_club_cup_is_classical_only_for_confirmed_broadcast(self):
        tags = {"Event": "European Chess Club Cup 2023",
                "GameURL": "https://lichess.org/broadcast/european-chess-club-cup-2023--open/round-6/aaa/bbb"}
        self.assertEqual(m.source_speed(tags, ""), "classical")
        tags["GameURL"] = "https://lichess.org/broadcast/different/round-6/aaa/bbb"
        self.assertEqual(m.source_speed(tags, ""), "unknown")

    def test_extend_preserves_seed_and_counts_unique_archives(self):
        _, row = m.read_record(GAME, "2024-01")
        first = dict(month="2024-01", sha256="one", counts={"accepted": 1}, games=[row])
        old = m.merged([first])
        again = dict(month="2024-02", sha256="two", counts={"accepted": 1},
                     games=[dict(row, month="2024-02")])
        result = m.merged([first, again], old)
        self.assertEqual(len(result["files"]), 2)
        self.assertEqual(result["games"], [row])
        self.assertEqual(result["counts"], {"accepted": 2, "duplicates": 1})
        self.assertEqual(old["counts"], {"accepted": 1})
        with self.assertRaisesRegex(ValueError, "Archive changed"):
            m.merged([dict(first, sha256="changed")], old)

    def test_compressed_archive_split_and_dedup(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "lichess_db_broadcast_2024-01.pgn.zst"
            path.write_bytes(zstandard.ZstdCompressor().compress((GAME + GAME).encode()))
            scan = m.scan_archive(path)
        self.assertEqual(scan["counts"], {"accepted": 2})
        result = m.merged([scan])
        self.assertEqual(result["counts"]["duplicates"], 1)
        self.assertEqual(result["bySpeed"], {"classical": 1})
        self.assertEqual(len(result["games"]), 1)


if __name__ == "__main__":
    unittest.main()
