"""Exercise the publication gate without touching the real archives."""
import json
import runpy
import unittest
from pathlib import Path
from unittest.mock import patch

audit = runpy.run_path(str(Path(__file__).with_name("audit-history.py")))["audit"]


class PublicationGate(unittest.TestCase):
    def setUp(self):
        self.files = {
            "index.json": {"players": [{"id": "p", "records": 1}, {"id": "q", "records": 1}],
                           "season": 2026, "asof": "2026-12-01",
                           "keys": ["points", "field_goals", "threes", "free_throws",
                                    "rebounds", "offensive_rebounds", "defensive_rebounds"]},
            "board.json": [["2026-12-01", "A", "B", 5, 2]],
            "p.json": [["2026-12-01", "A", "B", "away", 5, 2, 1, 0, 2, 1, 1]],
            "q.json": [["2026-12-01", "B", "A", "home", 2, 1, 0, 0, 2, 1, 1]],
        }

    def check(self):
        with patch.object(Path, "read_text", lambda path: json.dumps(self.files[path.name])):
            audit("nba")

    def test_nfl_yards(self):
        index = self.files["index.json"]
        index["retrieved_at"] = "test"
        for player in index["players"]:
            pid = player["id"]
            day, team, opponent = self.files[pid + ".json"][0][:3]
            self.files[pid + ".json"] = {
                "id": pid, "season": index["season"], "retrieved_at": "test",
                "games": [{"season_type": "REG", "date": day, "team": team,
                           "opponent": opponent,
                           "stats": {"passing_yards": 20, "receiving_yards": 20,
                                     "attempts": 1, "completions": 1, "targets": 1,
                                     "receptions": 1, "passing_tds": 0, "receiving_tds": 0}}],
            }
        with patch.object(Path, "read_text", lambda path: json.dumps(self.files[path.name])):
            audit("nfl")
            self.files["p.json"]["games"][0]["stats"]["receiving_yards"] += 1
            with self.assertRaisesRegex(ValueError, "passing_yards"):
                audit("nfl")

    def test_score_mismatch(self):
        self.check()
        self.files["board.json"][0][3] += 1
        with self.assertRaisesRegex(ValueError, "final score"):
            self.check()

    def test_duplicate(self):
        self.files["p.json"] *= 2
        self.files["index.json"]["players"][0]["records"] = 2
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            self.check()

    def test_missing_team(self):
        self.files["index.json"]["players"].pop()
        with self.assertRaisesRegex(ValueError, "Unmatched"):
            self.check()


if __name__ == "__main__":
    unittest.main()
