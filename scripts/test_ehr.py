import unittest
from ehr import features, settle, metrics, paired_interval
import numpy as np


class Research(unittest.TestCase):
    def setUp(self):
        self.games = [(f"2025-01-{i:02d}", "X", "Y", "home",
                      {"points": i, "field_goal_attempts": 8}) for i in range(1, 11)]
        self.row = dict(market="points", team="X", opponent="Y", through="2025-01-01",
                        day="2025-01-10", line=9.5)

    def test_chronology(self):
        self.assertIsNone(features(self.games[:9], "2025-01-11", "away", "points"))
        with self.assertRaises(ValueError):
            features(self.games, "2025-01-10", "home", "points")
        self.assertEqual(features(self.games, "2025-01-11", "home", "points")[0], 5.5)
        self.games[2][4]["points"] = None
        self.assertIsNone(features(self.games, "2025-01-11", "home", "points"))

    def test_outcomes(self):
        def check(**changes):
            return settle(dict(self.row, **changes),self.games,"2025-01-02","2025-01-11")
        self.assertEqual(check(), 1)
        self.assertEqual(check(line=10), "push")
        self.assertEqual(check(line=10.5), 0)
        self.assertEqual(check(team="Y"), "unresolved")
        self.assertEqual(check(market="assists"), "unresolved")
        self.assertEqual(check(day="2025-01-11"), "pending")
        with self.assertRaises(ValueError):
            check(through="2025-01-02")

    def test_scores(self):
        y, p = np.array([0,1]), np.array([.25,.75])
        report = metrics(y,p)
        self.assertAlmostEqual(report["brier"],.0625)
        self.assertAlmostEqual(report["ece"],.25)
        self.assertAlmostEqual(report["log_loss"],-np.log(.75))
        self.assertEqual(paired_interval(y,p,p,[1,2]),[0.,0.])
        self.assertIsNone(paired_interval(y,p,p,[1,1]))

if __name__ == "__main__":
    unittest.main()
