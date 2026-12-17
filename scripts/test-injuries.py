"""Offline contract checks for the game designation importer."""
import unittest
from injuries import build


class Reports(unittest.TestCase):
    row = dict(season="2026", week="15", season_type="REG", game_type="REG",
               gsis_id="00-1234567", team="SF", full_name="Fixture", report_status="Out")

    def collect(self, rows, home="LAC", score=None):
        roster = dict(week=15, players=[dict(id=self.row["gsis_id"], name="Fixture",
                                             last_recorded_team="SF", week=15)])
        game = dict(season="2026", week="15", game_type="REG", gameday="2026-12-17",
                    away_team="SF", home_team=home, away_score="", home_score="")
        board = [["2026-12-17", "SF", "LAC", score, None]]
        return build(2026, roster, [game], board, rows, "2026-12-17T07:01:34Z")["reports"]

    def test_designations(self):
        for status in ("Questionable", "Doubtful", "Out"):
            result, = self.collect([dict(self.row, report_status=status)])
            self.assertEqual(result["status"], status)
            self.assertEqual(result["home"], "LAC")

    def test_exclusions(self):
        for change in [dict(report_status="", practice_status="Did Not Participate"),
                       dict(team="LAC"), dict(week="14"), dict(full_name="Other"),
                       dict(gsis_id="00-7654321"), dict(game_type="POST")]:
            self.assertFalse(self.collect([dict(self.row, **change)]))
        self.assertFalse(self.collect([self.row, self.row]))
        self.assertFalse(self.collect([self.row], home="BUF"))
        self.assertFalse(self.collect([self.row], score=0))


if __name__ == "__main__":
    unittest.main()
